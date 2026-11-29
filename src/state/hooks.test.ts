// App-wide stores (hooks.ts): created once from the loaded data, connected to the autosave, and the
// level use cases that save at once. Every test loads a fresh copy of the module, because the stores
// live as long as the app.
import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BUILTIN_LEVELS } from '../content/levels'
import { createLevel } from '../core/level-commands'
import { createWorld } from '../core/world-commands'
import { openRepository, type LoadedData } from '../persistence/database'
import { writeActiveProfileId, writeProfiles } from '../platform/profiles'
import { META_KEYS } from './persistence-sync'
import { currentAutomaton } from './program-editor'
import { emptyProgram, projectDocument } from './projects'
import { currentWorld } from './world-editor'

const L01 = BUILTIN_LEVELS[0]!
const NOW = '2026-11-29T10:00:00.000Z'

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory()
  localStorage.clear()
  window.location.hash = ''
})
afterEach(() => {
  localStorage.clear()
  window.location.hash = ''
})

async function fresh() {
  vi.resetModules()
  return import('./hooks')
}

/** A fresh app on an empty, writable profile database. */
async function writableApp(options: { requestPersistence?: () => Promise<boolean | undefined> } = {}) {
  const hooks = await fresh()
  const opened = await openRepository()
  if (opened.mode !== 'writable') throw new Error(opened.mode)
  hooks.initializeAppState({ mode: 'writable', data: opened.data, repository: opened.repository, ...options })
  return { hooks, repository: opened.repository }
}

const emptyData: LoadedData = {
  projects: [],
  levels: [],
  references: [],
  progress: [],
  meta: {},
  quarantine: [],
}

describe('initializeAppState', () => {
  it('creates the stores only once', async () => {
    const hooks = await fresh()
    hooks.initializeAppState({ mode: 'memory' })
    expect(() => {
      hooks.initializeAppState({ mode: 'memory' })
    }).toThrow('app state already exists')
  })

  it('refuses to initialise after a store was used without data (tests, render lab)', async () => {
    const hooks = await fresh()
    expect(hooks.storageController().store.getState().mode).toBe('memory')
    expect(hooks.repository()).toBeUndefined()
    expect(() => {
      hooks.initializeAppState({ mode: 'writable', data: emptyData })
    }).toThrow('app state already exists')
  })

  it('builds every store from the loaded data of a newer database (read-only)', async () => {
    const hooks = await fresh()
    const custom = createLevel('custom-1', 'Mein Level', 'Hauptgarten', createWorld(4, 4))
    const sandboxWorld = createWorld(3, 5)
    const quarantined = { id: 1, store: 'levels', value: {}, diagnostics: [], quarantinedAt: NOW }
    hooks.initializeAppState({
      mode: 'readOnly',
      databaseVersion: 2,
      persisted: true,
      data: {
        ...emptyData,
        levels: [custom],
        references: [{ levelId: 'custom-1', automaton: emptyProgram().automaton }],
        progress: [
          { levelId: L01.id, levelRevision: 1, status: 'completed', updatedAt: NOW, completedAt: NOW },
          { levelId: 'L02-x', levelRevision: 1, status: 'notStarted' },
        ],
        projects: [
          projectDocument({ id: 'project-a', title: 'Garten', program: emptyProgram(), world: sandboxWorld }),
        ],
        meta: {
          [META_KEYS.activeSandboxId]: 'project-a',
          [META_KEYS.lastBackupAt]: NOW,
          [META_KEYS.dataNoticeDismissed]: true,
        },
        quarantine: [quarantined],
      },
    })
    // "notStarted" is no entry: it is what a missing record means.
    expect(Object.keys(hooks.progress().getState().entries)).toEqual([`${L01.id}@1`])
    expect(hooks.levelLibrary().getState().custom).toEqual([custom])
    expect(hooks.levelLibrary().getState().references['custom-1']).toEqual(emptyProgram().automaton)
    // The sandbox opens the project that was active before.
    expect(hooks.projectLibrary().getState().activeSandboxId).toBe('project-a')
    expect(hooks.workspace().sandbox.getState().projectId).toBe('project-a')
    expect(currentWorld(hooks.sandbox().world.getState())).toEqual(sandboxWorld)
    expect(hooks.storageController().store.getState()).toMatchObject({
      mode: 'readOnly',
      databaseVersion: 2,
      persisted: true,
      lastBackupAt: NOW,
      dataNoticeDismissed: true,
      quarantine: [quarantined],
    })
  })

  it('saves every change to a writable database (autosave)', async () => {
    const { hooks, repository } = await writableApp()
    hooks.progress().getState().markCompleted(L01.id, L01.revision)
    expect(hooks.storageController().store.getState().status).toBe('pending')
    await hooks.storageController().flush()
    expect((await repository.load()).progress.map((p) => p.levelId)).toEqual([L01.id])
    repository.close()
  })

  it('asks for persistent storage after the first save and notes that it asked (ADR-026)', async () => {
    const request = vi.fn(() => Promise.resolve(true))
    const first = await writableApp({ requestPersistence: request })
    first.hooks.progress().getState().markStarted(L01.id, L01.revision)
    await first.hooks.storageController().flush()
    expect(request).toHaveBeenCalledTimes(1)
    await vi.waitFor(async () => {
      expect(typeof (await first.repository.load()).meta[META_KEYS.persistenceRequestedAt]).toBe('string')
    })
    expect(first.hooks.storageController().store.getState().persisted).toBe(true)
    first.repository.close()

    // The next start does not ask again.
    const again = await writableApp({ requestPersistence: request })
    again.hooks.progress().getState().markCompleted(L01.id, L01.revision)
    await again.hooks.storageController().flush()
    expect(request).toHaveBeenCalledTimes(1)
    again.repository.close()
  })
})

describe('navigation', () => {
  it('starts at the route of the URL and follows back and forward', async () => {
    window.location.hash = '#/projects'
    const hooks = await fresh()
    const navigation = hooks.navigationStore()
    expect(navigation.getState().route).toEqual({ area: 'projects' })
    expect(hooks.navigationStore()).toBe(navigation)
    window.location.hash = '#/settings'
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    expect(navigation.getState().route).toEqual({ area: 'settings' })
  })
})

describe('level sessions and test world editors', () => {
  it('keeps one session per level until the level is dropped', async () => {
    const hooks = await fresh()
    const session = hooks.levelSession(L01.id)
    expect(hooks.levelSession(L01.id)).toBe(session)
    hooks.dropLevelSession(L01.id)
    expect(hooks.levelSession(L01.id)).not.toBe(session)
  })

  it('keeps the editor of a test world for undo and rebuilds it when the level holds another world', async () => {
    const hooks = await fresh()
    const library = () => hooks.levelLibrary().getState()
    const id = library().createCustom()
    const testCaseId = library().custom[0]?.testCases[0]?.id ?? ''
    const editor = hooks.testWorldEditor(id, testCaseId)
    editor.getState().applyTool({ x: 1, y: 1 })
    // The editor wrote this world itself: it stays, with its undo history.
    expect(hooks.testWorldEditor(id, testCaseId)).toBe(editor)
    expect(library().custom[0]?.testCases[0]?.world.rocks).toEqual([{ x: 1, y: 1 }])

    // "Frühere Version wiederherstellen" or an import replaced the world.
    const level = library().custom[0]
    if (level === undefined) throw new Error('level missing')
    const replaced = createWorld(5, 5)
    library().putCustom({ ...level, testCases: level.testCases.map((tc) => ({ ...tc, world: replaced })) })
    const rebuilt = hooks.testWorldEditor(id, testCaseId)
    expect(rebuilt).not.toBe(editor)
    expect(currentWorld(rebuilt.getState())).toBe(replaced)

    // A deleted level forgets its editors; another level keeps its own.
    const other = library().createCustom()
    const otherEditor = hooks.testWorldEditor(other, library().custom[1]?.testCases[0]?.id ?? '')
    hooks.dropLevelSession(id)
    expect(hooks.testWorldEditor(id, testCaseId)).not.toBe(rebuilt)
    expect(hooks.testWorldEditor(other, library().custom[1]?.testCases[0]?.id ?? '')).toBe(otherEditor)
  })
})

describe('level use cases that save at once', () => {
  it('„Nochmal allein versuchen“ empties the program, keeps the level completed and saves (ADR-048)', async () => {
    const { hooks, repository } = await writableApp()
    hooks.levelSession(L01.id).program.getState().addState()
    hooks.progress().getState().markCompleted(L01.id, L01.revision)
    await hooks.retryLevelAlone(L01.id)
    expect(hooks.storageController().store.getState().status).toBe('saved')
    expect(currentAutomaton(hooks.levelSession(L01.id).program.getState()).states).toHaveLength(1)
    const stored = await repository.load()
    expect(stored.projects.filter((p) => p.level?.id === L01.id)).toEqual([])
    expect(stored.progress.map((p) => p.status)).toEqual(['completed'])
    repository.close()
  })

  it('„Level neu beginnen“ forgets program and progress, saves, and shows the introduction first (ADR-043, ADR-046)', async () => {
    const { hooks, repository } = await writableApp()
    const lessons = await import('./lessons')
    const levelId = lessons.levelsWithLesson()[0]
    if (levelId === undefined) throw new Error('no level with an introduction')
    const level = hooks
      .levelLibrary()
      .getState()
      .builtIn.find((l) => l.id === levelId)
    if (level === undefined) throw new Error('level missing')
    lessons.markLessonSeen(levelId)
    hooks.levelSession(levelId).program.getState().addState()
    hooks.progress().getState().markCompleted(levelId, level.revision)
    const { result } = renderHook(() => hooks.useLevelEntryHref())
    expect(result.current(level)).toBe(`#/learn/${levelId}/task`)

    await act(() => hooks.resetLevel(levelId))
    expect(result.current(level)).toBe(`#/learn/${levelId}/intro`)
    const stored = await repository.load()
    expect(stored.progress).toEqual([])
    expect(stored.projects).toEqual([])
    repository.close()
  })

  it('„Mit dem Beispielprogramm neu beginnen“ starts a „Baue weiter“ level from its example and saves (ADR-097)', async () => {
    const { hooks, repository } = await writableApp()
    // A „Baue weiter“ level without locks, so the learner can change its program freely.
    const level = BUILTIN_LEVELS.find((l) => l.start?.purpose === 'continue' && l.locks === undefined)
    const example = level?.start?.automaton
    if (level === undefined || example === undefined) throw new Error('no „Baue weiter“ level')
    hooks.levelSession(level.id).program.getState().addState()
    expect(currentAutomaton(hooks.levelSession(level.id).program.getState())).not.toEqual(example)
    await hooks.restartWithExample(level.id)
    const session = hooks.levelSession(level.id)
    expect(currentAutomaton(session.program.getState())).toEqual(example)
    expect(session.session.getState().startSource).toBe('example')
    const stored = (await repository.load()).projects.filter((p) => p.level?.id === level.id)
    expect(stored.map((p) => [p.automaton, p.start])).toEqual([[example, example]])
    repository.close()
  })

  it('„Vorführung“ starts the demo of the level and counts as strong help (ADR-045, ADR-048)', async () => {
    const hooks = await fresh()
    const guided = BUILTIN_LEVELS.find((l) => l.guide !== undefined)
    if (guided === undefined) throw new Error('no guided level')
    hooks.watchDemo(guided.id)
    expect(hooks.levelSession(guided.id).session.getState().strongHelp).toBe(1)
    expect(hooks.demo().getState()).toMatchObject({ levelId: guided.id, playing: true })
    // The demo has a session of its own: the learner's session is untouched.
    expect(hooks.demo().getState().session).not.toBe(hooks.levelSession(guided.id))
    hooks.demo().getState().stop()
  })
})

describe('device and profile stores', () => {
  it('reads the profiles of this device and the active one from localStorage (PD-014)', async () => {
    const lena = { id: 'lena', name: 'Lena', createdAt: NOW }
    writeProfiles([{ id: 'standard', name: '', createdAt: '' }, lena])
    writeActiveProfileId('lena')
    const hooks = await fresh()
    expect(hooks.profiles().getState()).toMatchObject({
      activeId: 'lena',
      profiles: [{ id: 'standard' }, lena],
    })
    expect(hooks.profiles()).toBe(hooks.profiles())
  })

  it('switching the profile saves the pending changes of the app first, then reloads (ADR-042)', async () => {
    writeProfiles([
      { id: 'standard', name: '', createdAt: '' },
      { id: 'lena', name: 'Lena', createdAt: NOW },
    ])
    const reload = vi.fn()
    vi.stubGlobal('location', { reload })
    const { hooks, repository } = await writableApp()
    hooks.progress().getState().markCompleted(L01.id, L01.revision)
    await hooks.profiles().getState().switchTo('lena')
    expect((await repository.load()).progress.map((p) => p.levelId)).toEqual([L01.id])
    expect(reload).toHaveBeenCalledTimes(1)
    vi.unstubAllGlobals()
    repository.close()
  })

  it('creates each preference store once and the hooks follow its changes', async () => {
    const hooks = await fresh()
    expect(hooks.motion()).toBe(hooks.motion())
    expect(hooks.outfit()).toBe(hooks.outfit())
    expect(hooks.acceptorHelp()).toBe(hooks.acceptorHelp())
    expect(hooks.onboarding()).toBe(hooks.onboarding())
    const { result } = renderHook(() => ({
      moreHelp: hooks.useAcceptorHelp((s) => s.moreHelp),
      onboarding: hooks.useOnboarding((s) => s.active),
      completed: hooks.useProgress((s) => Object.keys(s.entries).length),
      reduceMotion: hooks.useMotion((s) => s.reduceMotion),
      outfit: hooks.useOutfit((s) => s.outfit),
      update: hooks.useAppUpdate((s) => s.available),
      profiles: hooks.useProfiles((s) => s.profiles.length),
    }))
    expect(result.current).toEqual({
      moreHelp: false,
      onboarding: true,
      completed: 0,
      reduceMotion: false,
      outfit: 'classic',
      update: false,
      profiles: 1,
    })
    act(() => {
      hooks.acceptorHelp().getState().setMoreHelp(true)
      hooks.onboarding().getState().finish()
      hooks.progress().getState().markCompleted(L01.id, L01.revision)
      hooks.motion().getState().setReduceMotion(true)
      hooks.outfit().getState().setOutfit('ninja')
      hooks.profiles().getState().create('Lena')
    })
    expect(result.current).toEqual({
      moreHelp: true,
      onboarding: false,
      completed: 1,
      reduceMotion: true,
      outfit: 'ninja',
      update: false,
      profiles: 2,
    })
  })

  it('the hooks of the app-wide stores follow their store', async () => {
    window.location.hash = '#/projects'
    const hooks = await fresh()
    const guided = BUILTIN_LEVELS.find((l) => l.guide !== undefined)
    if (guided === undefined) throw new Error('no guided level')
    const { result } = renderHook(() => ({
      route: hooks.useNavigation((s) => s.route.area),
      sandbox: hooks.useSandbox((s) => s.projectId),
      custom: hooks.useLevelLibrary((s) => s.custom.length),
      projects: hooks.useProjects((s) => Object.keys(s.projects).length),
      status: hooks.useStorage((s) => s.quarantine.length),
      demo: hooks.useDemo((s) => s.levelId),
    }))
    const firstSandbox = hooks.workspace().sandbox.getState().projectId
    expect(result.current).toEqual({
      route: 'projects',
      sandbox: firstSandbox,
      custom: 0,
      projects: 0,
      status: 0,
      demo: undefined,
    })
    let secondSandbox = ''
    act(() => {
      hooks.navigationStore().getState().navigate({ area: 'settings' })
      // The first change of the sandbox creates its project; then a new sandbox project opens.
      hooks.sandbox().world.getState().applyTool({ x: 0, y: 0 })
      secondSandbox = hooks.workspace().newSandboxProject()
      hooks.levelLibrary().getState().createCustom()
      hooks
        .storageController()
        .store.setState({ quarantine: [{ store: 'levels', value: {}, diagnostics: [], quarantinedAt: NOW }] })
      hooks.demo().getState().start(guided.id)
    })
    expect(secondSandbox).not.toBe(firstSandbox)
    expect(result.current).toEqual({
      route: 'settings',
      sandbox: secondSandbox,
      custom: 1,
      projects: 1,
      status: 1,
      demo: guided.id,
    })
    act(() => {
      hooks.demo().getState().stop()
    })
  })

  it('the hooks of a level session follow its stores', async () => {
    const hooks = await fresh()
    const session = hooks.levelSession(L01.id)
    const editor = hooks.workspace().sandbox.getState().sandbox
    const { result } = renderHook(() => ({
      states: hooks.useProgramEditor(session.program, (s) => currentAutomaton(s).states.length),
      run: hooks.useSimulation(session.simulation, (s) => s.run?.snapshot.step),
      hints: hooks.useLevelSession(session.session, (s) => s.helpOpen),
      tool: hooks.useWorldEditor(editor.world, (s) => s.tool),
    }))
    expect(result.current).toEqual({ states: 1, run: undefined, hints: false, tool: 'rock' })
    act(() => {
      session.program.getState().addState()
      session.simulation.getState().stepForward()
      session.session.getState().askHelp()
      editor.world.getState().selectTool('panda')
    })
    expect(result.current).toEqual({ states: 2, run: 1, hints: true, tool: 'panda' })
  })

  it('the bed hook follows the word of a sandbox acceptor', async () => {
    const hooks = await fresh()
    hooks.workspace().newSandboxProject('acceptor')
    const bed = hooks.sandbox().bed
    if (bed === undefined) throw new Error('no bed')
    const { result } = renderHook(() => hooks.useBed(bed, (s) => s.word.length))
    act(() => {
      bed.getState().setWord(['pink'])
    })
    expect(result.current).toBe(1)
  })
})
