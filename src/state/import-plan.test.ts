import { describe, expect, it } from 'vitest'
import { setMetadata, setMaxSteps } from '../core/level-commands'
import type { Automaton, Level } from '../core/types'
import { BUILTIN_LEVELS } from '../content/levels'
import type { ProjectDocument } from '../persistence/documents'
import { applyImport, choicesFor, defaultChoices, planImport, type Choice } from './import-plan'
import { createLevelLibrary } from './level-library'
import { createProgressStore } from './progress'
import { createWorld } from '../core/world-commands'
import { createProjectLibrary, emptyProgram, levelProjectFor, projectDocument } from './projects'
import { createWorkspace } from './workspace'

const L01 = BUILTIN_LEVELS[0]!
const walker: Automaton = {
  startStateId: 's1',
  states: [{ id: 's1', name: 'Zustand 1', selectedSensors: [] }],
  transitions: [{ id: 't1', from: 's1', to: 'STOP', conditions: {}, actions: [] }],
}

function setup() {
  const progress = createProgressStore(() => '2026-11-25T10:00:00.000Z')
  let n = 0
  const library = createLevelLibrary({ progress, newId: () => `custom-${String(++n)}` })
  const projects = createProjectLibrary()
  const workspace = createWorkspace({ library, progress, projects })
  let p = 0
  const targets = {
    library,
    progress,
    projects,
    workspace,
    newLevelId: () => `custom-new-${String(++n)}`,
    newProjectId: () => `project-new-${String(++p)}`,
  }
  return targets
}

const ok = (r: ReturnType<typeof setMetadata>): Level => {
  if (!r.ok) throw new Error(r.diagnostic.code)
  return r.level
}

describe('import without silent overwrites (PROG-06, security-and-recovery.md §4)', () => {
  it('classifies new, identical, conflicting and built-in levels; conflicts default to keeping', () => {
    const app = setup()
    const id = app.library.getState().createCustom()
    const local = app.library.getState().custom[0]!
    const changed = ok(setMetadata(local, { title: 'Andere Fassung' }))
    const plan = planImport({ levels: [local, changed, { ...local, id: 'custom-other' }, L01] }, app)
    expect(plan.items.map((i) => i.status)).toEqual(['identical', 'conflict', 'new', 'builtIn'])
    expect(defaultChoices(plan)).toEqual({
      [`level:${id}`]: 'skip',
      'level:custom-other': 'add',
      [`level:${L01.id}`]: 'copy',
    })
    expect(choicesFor('builtIn')).not.toContain('replace')
    expect(choicesFor('conflict')).toEqual(['skip', 'copy', 'replace'])
  })

  it('keeping leaves the local level untouched; copying adds it under a new id', () => {
    const app = setup()
    app.library.getState().createCustom()
    const local = app.library.getState().custom[0]!
    const incoming = ok(setMetadata(local, { title: 'Fremd' }))
    const plan = planImport({ levels: [incoming] }, app)
    const key = plan.items[0]?.key ?? ''
    expect(applyImport(plan, { [key]: 'skip' }, app).skipped).toBe(1)
    expect(app.library.getState().custom).toEqual([local])

    const outcome = applyImport(plan, { [key]: 'copy' }, app)
    expect(outcome.copied).toBe(1)
    const copy = app.library.getState().custom[1]
    expect(copy?.id).toMatch(/^custom-new-/)
    expect(copy?.metadata.title).toBe('Kopie von Fremd')
    expect(copy?.sourceLevel).toEqual({ id: local.id, revision: local.revision })
    expect(app.library.getState().custom[0]).toBe(local)
  })

  it('replacing with other rules never reuses a revision that may carry progress (PD-004)', () => {
    const app = setup()
    app.library.getState().createCustom()
    const local = app.library.getState().custom[0]!
    app.progress.getState().markCompleted(local.id, local.revision)
    const incoming = ok(setMaxSteps(local, 'main', 42))
    const plan = planImport({ levels: [incoming] }, app)
    applyImport(plan, { [`level:${local.id}`]: 'replace' }, app)
    const replaced = app.library.getState().custom[0]
    expect(replaced?.testCases[0]?.maxSteps).toBe(42)
    expect(replaced?.revision).toBe(local.revision + 1)
  })

  it('imports built-in levels only as copies and takes reference solutions along', () => {
    const app = setup()
    const plan = planImport({ levels: [L01], references: [{ levelId: L01.id, automaton: walker }] }, app)
    applyImport(plan, defaultChoices(plan), app)
    const copy = app.library.getState().custom[0]
    expect(copy?.id).not.toBe(L01.id)
    expect(app.library.getState().references[copy?.id ?? '']).toBe(walker)
    expect(app.library.getState().builtIn[0]).toBe(L01)
    expect(() => {
      app.library.getState().putCustom(L01)
    }).toThrow()
  })

  it('restores a backup: projects follow copied levels, progress merges without losing completions', () => {
    const app = setup()
    app.library.getState().createCustom()
    const local = app.library.getState().custom[0]!
    app.progress.getState().markCompleted(L01.id, 1)
    const incoming = ok(setMetadata(local, { title: 'Aus dem Backup' }))
    const project: ProjectDocument = {
      format: 'pandomat-project',
      schemaVersion: 1,
      id: 'project-backup',
      title: 'Arbeitsstand',
      level: { id: local.id, revision: 1 },
      automaton: walker,
    }
    const plan = planImport(
      {
        levels: [incoming],
        projects: [project],
        progress: [
          { levelId: L01.id, levelRevision: 1, status: 'inProgress' },
          {
            levelId: 'L02-eine-bluete',
            levelRevision: 1,
            status: 'completed',
            completedAt: '2026-11-20T10:00:00.000Z',
          },
          { levelId: 'L03-zwei-blueten', levelRevision: 1, status: 'notStarted' },
        ],
      },
      app,
    )
    expect(plan.progress).toEqual({ added: 1, completed: 0, unchanged: 1 })
    const choices: Record<string, Choice> = { [`level:${local.id}`]: 'copy', 'project:project-backup': 'add' }
    const outcome = applyImport(plan, choices, app)
    expect(outcome).toEqual({ added: 1, replaced: 0, copied: 1, skipped: 0, progressChanged: 1 })
    const copyId = app.library.getState().custom[1]?.id ?? ''
    expect(app.projects.getState().projects['project-backup']?.level?.id).toBe(copyId)
    expect(levelProjectFor(app.projects.getState(), copyId)?.automaton).toBe(walker)
    expect(app.progress.getState().entries[`${L01.id}@1`]?.status).toBe('completed')
    expect(app.progress.getState().entries['L02-eine-bluete@1']?.status).toBe('completed')
    expect(app.progress.getState().entries['L03-zwei-blueten@1']).toBeUndefined()
  })

  it('a conflicting project can be replaced explicitly and the open workspace reloads it', () => {
    const app = setup()
    const session = app.workspace.levelSession(L01.id)
    session.program.getState().addState()
    const local = levelProjectFor(app.projects.getState(), L01.id)
    if (local === undefined) throw new Error('missing project')
    const incoming: ProjectDocument = { ...local, automaton: walker }
    const plan = planImport({ projects: [incoming] }, app)
    expect(plan.items[0]?.status).toBe('conflict')
    applyImport(plan, { [`project:${local.id}`]: 'replace' }, app)
    expect(app.workspace.levelSession(L01.id)).not.toBe(session)
    expect(app.workspace.levelSession(L01.id).program.getState().history.present.automaton).toBe(walker)
  })
})

describe('level programs from another profile or device', () => {
  it('never silently replace the program a learner has for the same level', () => {
    const app = setup()
    app.workspace.levelSession(L01.id).program.getState().addState()
    const local = levelProjectFor(app.projects.getState(), L01.id)
    if (local === undefined) throw new Error('missing project')
    const other: ProjectDocument = { ...local, id: 'project-from-elsewhere', automaton: walker }

    const plan = planImport({ projects: [other] }, app)
    expect(plan.items[0]?.status).toBe('levelProgram')
    expect(choicesFor('levelProgram')).toEqual(['skip', 'replace'])
    applyImport(plan, defaultChoices(plan), app)
    expect(levelProjectFor(app.projects.getState(), L01.id)?.id).toBe(local.id)

    applyImport(plan, { 'project:project-from-elsewhere': 'replace' }, app)
    expect(levelProjectFor(app.projects.getState(), L01.id)?.automaton).toBe(walker)
  })

  it('treat the same program under another id as identical', () => {
    const app = setup()
    app.workspace.levelSession(L01.id).program.getState().addState()
    const local = levelProjectFor(app.projects.getState(), L01.id)
    if (local === undefined) throw new Error('missing project')
    const plan = planImport({ projects: [{ ...local, id: 'project-twin' }] }, app)
    expect(plan.items[0]?.status).toBe('identical')
  })
})

describe('backup round trip (PROG-06)', () => {
  it('a backup restored into an empty app reproduces projects, levels, references and progress', async () => {
    const { createBackup } = await import('./backup')
    const { readDocument } = await import('../persistence/import')
    const { serializeDocument } = await import('../persistence/export')
    const source = setup()
    const levelId = source.library.getState().createCustom()
    source.library.getState().setReference(levelId, walker)
    source.progress.getState().markCompleted(L01.id, 1)
    source.workspace.levelSession(L01.id).program.getState().addState()
    const backup = createBackup(
      {
        library: source.library.getState(),
        projects: source.projects.getState(),
        progress: source.progress.getState(),
      },
      '2026-11-25T12:00:00.000Z',
      '0.0.0',
    )
    const read = readDocument(serializeDocument({ kind: 'backup', document: backup }), {
      expected: ['backup'],
      mode: 'stored',
    })
    if (!read.ok || read.kind !== 'backup') throw new Error('backup not readable')

    const target = setup()
    const plan = planImport(
      {
        levels: read.document.customLevels,
        projects: read.document.projects,
        references: read.document.referenceSolutions ?? [],
        progress: read.document.progress,
      },
      target,
    )
    applyImport(plan, defaultChoices(plan), target)
    expect(target.library.getState().custom.map((l) => l.id)).toEqual([levelId])
    expect(target.library.getState().references[levelId]).toEqual(walker)
    expect(target.progress.getState().entries[`${L01.id}@1`]?.status).toBe('completed')
    expect(levelProjectFor(target.projects.getState(), L01.id)?.automaton.states).toHaveLength(2)
  })
})

describe('sandbox projects, progress and defaults', () => {
  const garden = (world = createWorld(4, 4)): ProjectDocument => ({
    ...projectDocument({ id: 'project-garden', title: 'Garten', program: emptyProgram(), world }),
    updatedAt: '2026-11-25T10:00:00.000Z',
  })

  it('a sandbox project saved again later is identical; a changed one can be copied beside it', () => {
    const app = setup()
    app.projects.getState().upsert(garden())
    const local = app.projects.getState().projects['project-garden']
    expect(planImport({ projects: [garden()] }, app).items[0]?.status).toBe('identical')

    const changed = garden(createWorld(6, 6))
    const plan = planImport({ projects: [changed] }, app)
    expect(plan.items[0]?.status).toBe('conflict')
    const outcome = applyImport(plan, { 'project:project-garden': 'copy' }, app)
    expect(outcome).toMatchObject({ copied: 1, added: 0, replaced: 0, skipped: 0 })
    const copy = app.projects.getState().projects['project-new-1']
    expect(copy).toMatchObject({ title: 'Kopie von Garten', world: changed.world })
    expect(copy?.level).toBeUndefined()
    expect(app.projects.getState().projects['project-garden']).toBe(local)
  })

  it('counts completions an import adds to work in progress and never loses one', () => {
    const app = setup()
    app.progress.getState().markStarted(L01.id, 1)
    const source = {
      progress: [
        {
          levelId: L01.id,
          levelRevision: 1,
          status: 'completed' as const,
          completedAt: '2026-11-20T08:00:00.000Z',
        },
        {
          levelId: L01.id,
          levelRevision: 1,
          status: 'inProgress' as const,
          updatedAt: '2026-11-21T08:00:00.000Z',
        },
        { levelId: 'L02-eine-bluete', levelRevision: 1, status: 'inProgress' as const },
        { levelId: 'L03-zwei-blueten', levelRevision: 1, status: 'notStarted' as const },
      ],
    }
    const plan = planImport(source, app)
    expect(plan.progress).toEqual({ added: 1, completed: 1, unchanged: 1 })
    expect(applyImport(plan, {}, app).progressChanged).toBe(2)
    const entries = app.progress.getState().entries
    // A record without a date of its own takes the completion date, or the epoch.
    expect(entries[`${L01.id}@1`]).toMatchObject({
      status: 'completed',
      updatedAt: '2026-11-20T08:00:00.000Z',
    })
    expect(entries['L02-eine-bluete@1']?.updatedAt).toBe(new Date(0).toISOString())
    expect(entries['L03-zwei-blueten@1']).toBeUndefined()
  })

  it('an item without a choice is kept; copies get random ids by default', () => {
    const progress = createProgressStore()
    const library = createLevelLibrary({ progress })
    const projects = createProjectLibrary()
    const targets = {
      library,
      progress,
      projects,
      workspace: createWorkspace({ library, progress, projects }),
    }
    library.getState().createCustom()
    const local = library.getState().custom[0]!
    const plan = planImport(
      { levels: [ok(setMetadata(local, { title: 'Fremd' }))], projects: [garden()] },
      targets,
    )
    expect(applyImport(plan, {}, targets)).toMatchObject({ skipped: 2, added: 0 })
    expect(library.getState().custom).toEqual([local])

    applyImport(plan, { [`level:${local.id}`]: 'copy', 'project:project-garden': 'copy' }, targets)
    expect(library.getState().custom[1]?.id).toMatch(/^custom-[0-9a-f-]{36}$/)
    expect(Object.keys(projects.getState().projects)).toEqual([
      expect.stringMatching(/^project-[0-9a-f-]{36}$/),
    ])
  })

  it('replacing with a newer revision keeps the revision of the file', () => {
    const app = setup()
    app.library.getState().createCustom()
    const local = app.library.getState().custom[0]!
    const newer = { ...ok(setMaxSteps(local, 'main', 42)), revision: local.revision + 3 }
    const plan = planImport({ levels: [newer] }, app)
    applyImport(plan, { [`level:${local.id}`]: 'replace' }, app)
    expect(app.library.getState().custom[0]?.revision).toBe(local.revision + 3)
  })
})
