// Learn mode for one level (PD-002, PD-004, PD-057, ADR-010/030/035/045/102): the page around task,
// world, help, program and debugger on phones and wide screens. The PixiJS renderer is the WebGL
// boundary and is replaced here; wide screens are a media query the tests answer.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { levelMode, type Automaton, type Level, type TestCase } from '../../core/types'
import { t, tPlural } from '../../i18n'
import {
  demo,
  levelLibrary,
  levelSession,
  navigationStore,
  onboarding,
  progress,
  projectLibrary,
  workspace,
} from '../../state/hooks'
import { findLevel } from '../../state/level-library'
import { LevelPage } from './LevelPage'

vi.mock('../../render/world-renderer', () => ({
  TILE: 64,
  WorldRenderer: { create: () => new Promise(() => undefined) },
}))

/** Answers `(min-width: …)` like a wide screen. */
function wideScreen() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('min-width'),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
}

const main: TestCase = {
  id: 'main',
  name: 'Hauptgarten',
  role: 'main',
  required: true,
  visibility: 'visible',
  world: {
    width: 5,
    height: 3,
    topology: 'torus',
    panda: { x: 0, y: 1, direction: 'east' },
    rocks: [{ x: 3, y: 1 }],
    bonsais: [],
    blossoms: [],
  },
  successCriteria: { all: [{ type: 'haltedNormally' }] },
  maxSteps: 10,
}
const walker: Automaton = {
  startStateId: 's1',
  states: [{ id: 's1', name: 'Laufen', selectedSensors: ['rockFront'] }],
  transitions: [
    { id: 't1', from: 's1', to: 's1', conditions: { rockFront: false }, actions: ['move'] },
    { id: 't2', from: 's1', to: 'STOP', conditions: { rockFront: true }, actions: [] },
  ],
}

let counter = 0
function customLevel(fields: Partial<Level> = {}): Level {
  counter += 1
  const level: Level = {
    format: 'pandomat-level',
    schemaVersion: 1,
    id: `page-test-${String(counter)}`,
    revision: 1,
    metadata: { title: 'Eigenes Level', description: 'Lauf zum Felsen.', difficulty: 1 },
    testCases: [main],
    ...fields,
  }
  levelLibrary().getState().putCustom(level)
  return level
}

const builtIn = (id: string) => findLevel(levelLibrary().getState(), id)!.level

afterEach(() => {
  // Unmount first, so that no mounted component reacts to the resets below.
  cleanup()
  vi.unstubAllGlobals()
  delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView
  demo().getState().stop()
  workspace().dropAllLevelSessions()
  for (const project of Object.values(projectLibrary().getState().projects))
    projectLibrary().getState().remove(project.id)
  for (const level of levelLibrary().getState().custom) levelLibrary().getState().deleteCustom(level.id)
  progress().getState().reset()
  onboarding().getState().reset()
  localStorage.clear()
})

describe('LevelPage: the frame of a level', () => {
  it('an unknown level says so and leads back to the list', () => {
    render(<LevelPage levelId="no-such-level" view="task" />)
    expect(screen.getByRole('heading', { level: 1, name: 'Lernen' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Dieses Level gibt es nicht (mehr).')
    expect(screen.getByRole('link', { name: 'Zur Levelübersicht' })).toHaveAttribute('href', '#/learn')
  })

  it('names the kind of page and the status of the level (ADR-102)', () => {
    const level = customLevel()
    render(<LevelPage levelId={level.id} view="task" />)
    expect(screen.getByRole('heading', { level: 1, name: 'Eigenes Level' })).toBeInTheDocument()
    expect(screen.getByText('Aufgabe · eigenes Level')).toBeInTheDocument()
    expect(screen.getByText('Noch nicht begonnen')).toBeInTheDocument()
    act(() => {
      progress().getState().markStarted(level.id, level.revision)
    })
    expect(screen.getByText('In Arbeit')).toBeInTheDocument()
  })

  it('numbers a level of the path and marks a bonus level', () => {
    const { unmount } = render(<LevelPage levelId="L04-bluete-ablegen" view="task" />)
    expect(screen.getByText('Aufgabe · Level 6')).toBeInTheDocument()
    unmount()
    render(<LevelPage levelId="L18-luecken-fuellen" view="task" />)
    expect(screen.getByText('Knobel-Aufgabe · freiwillig und schwerer')).toBeInTheDocument()
  })

  it('PD-078: names path 2 with a level of path 2, numbered within its path', () => {
    render(<LevelPage levelId="L50-kehrtwende-einzeln" view="task" />)
    expect(screen.getByText('Aufgabe · Pfad 2 · Level 1')).toBeInTheDocument()
  })

  it('says when a new version of a solved level is there (PD-004)', () => {
    const level = customLevel({ revision: 2 })
    act(() => {
      progress().getState().markCompleted(level.id, 1)
    })
    render(<LevelPage levelId={level.id} view="task" />)
    expect(screen.getByText('Neue Version verfügbar – erneut lösen.')).toBeInTheDocument()
  })

  it('„Level neu beginnen“ starts the level again with a new program (ADR-043)', async () => {
    const level = customLevel()
    render(<LevelPage levelId={level.id} view="task" />)
    act(() => {
      levelSession(level.id).program.getState().renameState('s1', 'Vorher')
    })
    fireEvent.click(screen.getByRole('button', { name: t('levelReset.button') }))
    fireEvent.click(screen.getByRole('button', { name: t('levelReset.yes') }))
    await waitFor(() => {
      expect(levelSession(level.id).program.getState().history.present.automaton.states[0]?.name).toBe(
        'Zustand 1',
      )
    })
    expect(screen.getByRole('heading', { level: 1, name: 'Eigenes Level' })).toBeInTheDocument()
  })
})

describe('phones: one view at a time (PD-010)', () => {
  it('the task view has the view tabs, the help, the world and the overview', () => {
    const level = customLevel()
    render(<LevelPage levelId={level.id} view="task" />)
    const tabs = screen.getByRole('navigation', { name: 'Ansichten des Levels' })
    expect(
      within(tabs)
        .getAllByRole('link')
        .map((a) => a.textContent),
    ).toEqual(['Aufgabe', 'Tabelle', 'Graph', 'Debugger'])
    expect(within(tabs).getByRole('link', { name: 'Aufgabe' })).toHaveAttribute('aria-current', 'page')
    expect(within(tabs).getByRole('link', { name: 'Tabelle' })).toHaveAttribute(
      'href',
      `#/learn/${level.id}/table`,
    )
    expect(screen.getByRole('button', { name: 'Hilfe' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /Hauptgarten/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Alle Testgärten' })).toBeInTheDocument()
  })

  it('the table view shows the program, the debugger view the world, its debugger and the table', () => {
    const level = customLevel()
    const { unmount } = render(<LevelPage levelId={level.id} view="table" />)
    expect(screen.getByRole('heading', { level: 2, name: 'Tabelle' })).toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: /Hauptgarten/ })).toBeNull()
    unmount()
    render(<LevelPage levelId={level.id} view="debugger" />)
    expect(screen.getByRole('heading', { name: 'Simulation und Debugger' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Programm' })).toBeInTheDocument()
  })

  it('a failed world leads to the debugger view (ADR-043)', () => {
    const level = customLevel({
      testCases: [
        { ...main, successCriteria: { all: [{ type: 'haltedNormally' }, { type: 'pandaAt', x: 1, y: 1 }] } },
      ],
    })
    render(<LevelPage levelId={level.id} view="task" />)
    act(() => {
      levelSession(level.id).session.getState().testAll()
    })
    fireEvent.click(screen.getByRole('button', { name: '„Hauptgarten“ debuggen' }))
    expect(navigationStore().getState().route).toEqual({ area: 'level', levelId: level.id, view: 'debugger' })
  })

  it('„Was passiert?“ keeps the run hidden in the debugger until the answers are checked (ADR-104)', () => {
    const level = customLevel({
      task: {
        type: 'predict',
        program: walker,
        questions: [{ id: 'q1', kind: 'outcome', testCaseId: 'main' }],
      },
    })
    render(<LevelPage levelId={level.id} view="debugger" />)
    expect(screen.getByText(t('question.runLocked'))).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Simulation und Debugger' })).toBeNull()
  })

  it('„Gibt es einen Lauf zum Ja?“ lets the learner try the runs while answering, by choosing only (L65)', () => {
    render(<LevelPage levelId="L65-gibt-es-einen-lauf" view="debugger" />)
    expect(screen.queryByText(t('question.runLocked'))).toBeNull()
    expect(screen.getByRole('button', { name: 'Selbst wählen' })).toHaveAttribute('aria-pressed', 'true')
    const all = screen.getByRole('button', { name: 'Alle Läufe' })
    expect(all).toBeDisabled()
    expect(all).toHaveAccessibleDescription('Probiere die Läufe selbst. „Alle Läufe“ gibt es nach „Prüfen“.')
    // After „zeig es mir“ every view is open.
    act(() => {
      levelSession('L65-gibt-es-einen-lauf').session.getState().revealRun()
    })
    expect(screen.getByRole('button', { name: 'Alle Läufe' })).toBeEnabled()
  })

  it('a conversion shows the automaton to convert below the task, apart from the own program (L74)', () => {
    render(<LevelPage levelId="L74-aus-mengen-werden-zustaende" view="task" />)
    expect(screen.getByRole('region', { name: 'Gegebener Automat' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Hilfe' })).toBeInTheDocument()
  })

  it('„Gehört das Wort dazu?“ without a program has no program views and no debugger (L61)', () => {
    const { unmount } = render(<LevelPage levelId="L61-von-hand" view="task" />)
    expect(screen.queryByRole('navigation', { name: 'Ansichten des Levels' })).toBeNull()
    expect(screen.getByRole('heading', { name: 'Deine Entscheidung' })).toBeInTheDocument()
    expect(screen.getByText(t('task.banner.judge'))).toBeInTheDocument()
    expect(screen.queryByText(t('task.banner.predict'))).toBeNull()
    expect(screen.queryByText(t('programLocks.readOnlyNote'))).toBeNull()
    unmount()
    // An old link to a program view shows the task, not an empty program.
    render(<LevelPage levelId="L61-von-hand" view="table" />)
    expect(screen.getByRole('heading', { name: 'Deine Entscheidung' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 2, name: 'Tabelle' })).toBeNull()
  })

  it('a direct-control level has no program views: task, help and steering in one column', () => {
    render(<LevelPage levelId="L10-erste-schritte" view="task" />)
    expect(screen.queryByRole('navigation', { name: 'Ansichten des Levels' })).toBeNull()
    expect(screen.getByRole('group', { name: 'Panda steuern' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Hilfe' })).toBeInTheDocument()
  })
})

describe('wide screens: task, world and program side by side (PD-057)', () => {
  it('shows the program with its table and graph tabs beside the world, and the debugger dock', () => {
    wideScreen()
    const level = customLevel()
    render(<LevelPage levelId={level.id} view="task" />)
    const program = screen.getByRole('region', { name: 'Programm' })
    const tabs = within(program).getByRole('navigation', { name: 'Darstellung des Programms' })
    expect(
      within(tabs)
        .getAllByRole('link')
        .map((a) => a.textContent),
    ).toEqual(['Tabelle', 'Graph'])
    expect(within(tabs).getByRole('link', { name: 'Tabelle' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('tab', { name: /Hauptgarten/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Simulation und Debugger' })).toBeInTheDocument()
  })

  it('a failed world focuses the single step of the docked debugger instead of changing the view', () => {
    wideScreen()
    const level = customLevel({
      testCases: [
        { ...main, successCriteria: { all: [{ type: 'haltedNormally' }, { type: 'pandaAt', x: 1, y: 1 }] } },
      ],
    })
    navigationStore().getState().navigate({ area: 'level', levelId: level.id, view: 'task' })
    render(<LevelPage levelId={level.id} view="task" />)
    act(() => {
      levelSession(level.id).session.getState().testAll()
    })
    fireEvent.click(screen.getByRole('button', { name: '„Hauptgarten“ debuggen' }))
    expect(navigationStore().getState().route).toEqual({ area: 'level', levelId: level.id, view: 'task' })
    expect(
      within(screen.getByRole('region', { name: 'Simulation und Debugger' })).getByRole('button', {
        name: /Einzelschritt/,
      }),
    ).toHaveFocus()
  })

  it('„Was passiert?“ puts the questions beside the world, below the given program', () => {
    wideScreen()
    const level = customLevel({
      task: {
        type: 'predict',
        program: walker,
        questions: [{ id: 'q1', kind: 'outcome', testCaseId: 'main' }],
      },
    })
    render(<LevelPage levelId={level.id} view="task" />)
    const program = screen.getByRole('region', { name: 'Programm' })
    expect(within(program).getByRole('heading', { name: 'Deine Vorhersage' })).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { name: 'Deine Vorhersage' })).toHaveLength(1)
    // The docked debugger waits for the answers too.
    expect(screen.queryByRole('heading', { name: 'Simulation und Debugger' })).toBeNull()
  })

  it('„Gehört das Wort dazu?“ without a program shows the questions beside the words, no program (L61)', () => {
    wideScreen()
    render(<LevelPage levelId="L61-von-hand" view="task" />)
    expect(screen.queryByRole('region', { name: 'Programm' })).toBeNull()
    expect(screen.queryByRole('navigation', { name: 'Darstellung des Programms' })).toBeNull()
    expect(screen.getAllByRole('heading', { name: 'Deine Entscheidung' })).toHaveLength(1)
    expect(screen.getByText(tPlural('question.introByHand', 8))).toBeInTheDocument()
    const level = builtIn('L61-von-hand')
    act(() => {
      for (const q of level.task?.type === 'predict' ? level.task.questions : [])
        levelSession(level.id).session.getState().setAnswer(q.id, 'accept')
      levelSession(level.id).session.getState().checkAnswers()
    })
    // Even after „Prüfen“ there is nothing to run.
    expect(screen.queryByRole('heading', { name: 'Simulation und Debugger' })).toBeNull()
  })

  it('a wrong answer beside the world focuses the single step of the docked debugger', () => {
    wideScreen()
    const level = customLevel({
      task: {
        type: 'predict',
        program: walker,
        questions: [{ id: 'q1', kind: 'outcome', testCaseId: 'main' }],
      },
    })
    render(<LevelPage levelId={level.id} view="task" />)
    fireEvent.click(screen.getByRole('radio', { name: 'Er hört nie auf.' }))
    fireEvent.click(screen.getByRole('button', { name: 'Prüfen' }))
    fireEvent.click(screen.getByRole('button', { name: 'Im Debugger ansehen' }))
    // Debugging starts at step 0.
    expect(levelSession(level.id).simulation.getState().run).toBeUndefined()
    const dock = screen.getByRole('region', { name: 'Simulation und Debugger' })
    expect(within(dock).getByRole('button', { name: /Einzelschritt/ })).toHaveFocus()
  })

  it('a cell question beside the world still leads the keyboard to the world (ADR-104)', () => {
    wideScreen()
    const level = customLevel({
      task: {
        type: 'predict',
        program: walker,
        questions: [{ id: 'q1', kind: 'endCell', testCaseId: 'main' }],
      },
    })
    render(<LevelPage levelId={level.id} view="task" />)
    fireEvent.click(screen.getByRole('button', { name: 'Feld im Garten wählen' }))
    expect(screen.getByRole('application', { name: /^Garten für Frage 1\./ })).toHaveFocus()
  })

  it('a direct-control level puts task and help beside the world and its buttons', () => {
    wideScreen()
    render(<LevelPage levelId="L10-erste-schritte" view="task" />)
    expect(screen.queryByRole('region', { name: 'Programm' })).toBeNull()
    expect(screen.getByRole('group', { name: 'Panda steuern' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Hilfe' })).toBeInTheDocument()
  })

  it('„Gleich oder verschieden?“ shows both automata, each with its name (ADR-099)', () => {
    wideScreen()
    const acceptor = (symbol: 'none' | 'any'): Automaton => ({
      kind: 'acceptor',
      startStateId: 'a',
      states: [{ id: 'a', name: 'A', selectedSensors: ['blossomKind'], accepting: true }],
      transitions: [{ id: 'x', from: 'a', to: 'a', conditions: { blossomKind: symbol }, actions: ['move'] }],
    })
    const level = customLevel({
      mode: 'acceptor',
      testCases: [],
      acceptor: { alphabet: ['none', 'pink'], stage: 'classic', words: [] },
      task: { type: 'distinguish', programs: [acceptor('any'), acceptor('none')], names: ['Mia', 'Ben'] },
    })
    render(<LevelPage levelId={level.id} view="task" />)
    expect(screen.getByRole('heading', { name: 'Automat von Mia' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Automat von Ben' })).toBeInTheDocument()
  })
})

describe('help on the page (ADR-043, ADR-045, ADR-047)', () => {
  it('the first program level opens the help by itself while the introduction runs', () => {
    const first = levelLibrary()
      .getState()
      .builtIn.find((l) => levelMode(l) === 'program')!
    render(<LevelPage levelId={first.id} view="task" />)
    expect(onboarding().getState().active).toBe(true)
    // It starts with the next step of the level's guide, without counting it as help asked for.
    const session = levelSession(first.id).session.getState()
    expect(session.helpTopic).toBe('stuck')
    expect(session.strongHelp).toBe(0)
    expect(screen.getByRole('region', { name: 'Hilfe' })).toBeInTheDocument()
  })

  it('the first levels show the help large and explained, later levels small', () => {
    act(() => {
      onboarding().getState().finish()
    })
    const { unmount } = render(<LevelPage levelId="L04-bluete-ablegen" view="task" />)
    expect(screen.getByRole('button', { name: 'Hilfe' })).toHaveAccessibleDescription(
      t('levelHelp.requestHint'),
    )
    unmount()
    render(<LevelPage levelId={builtIn('L30-labyrinth').id} view="task" />)
    expect(screen.getByRole('button', { name: 'Hilfe' })).not.toHaveAccessibleDescription()
  })

  it('while the demo of the level plays, the page shows the demo and its end below the world', () => {
    act(() => {
      onboarding().getState().finish()
    })
    const id = 'L47-anleitung-zwei-schritte'
    // jsdom has no scrollIntoView; the end of the demo is brought into view.
    Element.prototype.scrollIntoView = vi.fn()
    const { unmount } = render(<LevelPage levelId={id} view="task" />)
    act(() => {
      demo().getState().start(id)
    })
    expect(screen.getByRole('heading', { name: 'Vorführung: So geht es' })).toBeInTheDocument()
    act(() => {
      demo().getState().finish()
    })
    expect(screen.getByRole('button', { name: 'Jetzt selbst probieren' })).toBeInTheDocument()
    // Leaving the level ends its demo.
    unmount()
    expect(demo().getState().levelId).toBeUndefined()
  })
})

describe('pattern levels (PD-081)', () => {
  it('„Muster schreiben“ on a phone: the tab „Muster“ holds the editor, there is no graph', () => {
    const { unmount } = render(<LevelPage levelId="L92-nur-bambus-als-muster" view="task" />)
    const views = screen.getByRole('navigation', { name: 'Ansichten des Levels' })
    expect(
      within(views)
        .getAllByRole('link')
        .map((a) => a.textContent),
    ).toEqual(['Aufgabe', 'Muster', 'Debugger'])
    unmount()
    render(<LevelPage levelId="L92-nur-bambus-als-muster" view="table" />)
    expect(screen.getByRole('heading', { level: 2, name: 'Muster' })).toBeInTheDocument()
    fireEvent.keyDown(screen.getByRole('textbox', { name: /Dein Muster/ }), { key: 'b' })
    fireEvent.keyDown(screen.getByRole('textbox', { name: /Dein Muster/ }), { key: '*' })
    expect(screen.getByRole('textbox', { name: /Dein Muster/ })).toHaveTextContent(
      'Muster: Bambus, beliebig oft',
    )
  })

  it('„Passt das Wort?“ on a wide screen shows the pattern where the program would be', () => {
    wideScreen()
    render(<LevelPage levelId="L87-bambus-dann-luecke" view="task" />)
    const pattern = screen.getByRole('region', { name: 'Muster' })
    expect(within(pattern).queryByRole('navigation')).toBeNull()
    expect(pattern).toHaveTextContent('Muster: Bambus, Lücke')
    expect(within(pattern).queryByRole('textbox')).toBeNull()
  })

  it('chapter 3 shows the given pattern below the task and the acceptor table to build', () => {
    wideScreen()
    render(<LevelPage levelId="L98-oder-mit-zwei-spruengen" view="task" />)
    expect(screen.getByRole('region', { name: 'Gegebenes Muster' })).toHaveTextContent(
      'Muster: Bambus, oder, Lücke, Lücke',
    )
    expect(screen.getByRole('region', { name: 'Programm' })).toBeInTheDocument()
  })

  it('„Gleich oder verschieden?“ with patterns names them as patterns', () => {
    wideScreen()
    render(<LevelPage levelId="L90-klammern" view="task" />)
    expect(screen.getByRole('heading', { name: 'Muster von Mia' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Muster von Ben' })).toBeInTheDocument()
  })
})
