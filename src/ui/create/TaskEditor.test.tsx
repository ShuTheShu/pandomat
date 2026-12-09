// „Art der Aufgabe“ in „Level erstellen“ (PD-034, concept §5.5): kinds of task, given programs taken
// over from saved projects, locks (ADR-096), level options (ADR-101), questions with live answers
// (ADR-098) and the comparison of two acceptors (ADR-099).
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  addTestCase,
  createLevel,
  setLevelKind,
  setNondeterminism,
  setTaskChoice,
  type LevelEdit,
} from '../../core/level-commands'
import { levelMode, taskType, type Automaton, type Level } from '../../core/types'
import { createWorld } from '../../core/world-commands'
import { levelLibrary, projectLibrary } from '../../state/hooks'
import { projectDocument } from '../../state/projects'
import { TaskEditor } from './TaskEditor'

const walker: Automaton = {
  startStateId: 'S0',
  states: [{ id: 'S0', name: 'Laufen', selectedSensors: ['rockFront'] }],
  transitions: [
    { id: 't1', from: 'S0', to: 'S0', conditions: { rockFront: false }, actions: ['move'] },
    { id: 't2', from: 'S0', to: 'STOP', conditions: { rockFront: true }, actions: [] },
  ],
}
const world = {
  ...createWorld(5, 3),
  panda: { x: 0, y: 0, direction: 'east' as const },
  rocks: [{ x: 4, y: 0 }],
}
const base = createLevel('own', 'Eigenes Level', 'Hauptgarten', world)

function renderEditor(level: Level) {
  let current = level
  const edit = (fn: (l: Level) => LevelEdit) => {
    const r = fn(current)
    if (r.ok) current = r.level
  }
  const view = render(<TaskEditor level={level} edit={edit} tryOutProgram={walker} />)
  return { view, current: () => current }
}

describe('TaskEditor', () => {
  it('switches a build level to „Finde den Fehler“ with the program of „Ausprobieren“', () => {
    const { current } = renderEditor(base)
    fireEvent.change(screen.getByRole('combobox', { name: 'Was tun die Lernenden?' }), {
      target: { value: 'fix' },
    })
    expect(current().start).toEqual({ purpose: 'fix', automaton: walker })
  })

  it('shows the computed answer of a question live', () => {
    renderEditor(setTaskChoice(base, 'predict', walker))
    expect(screen.getByText('Antwort: Feld 4 von links in Reihe 1 von oben')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Frage hinzufügen' })).toBeEnabled()
  })

  it('offers locks by kind and by state for a start program', () => {
    const { current } = renderEditor(setTaskChoice(base, 'complete', walker))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Aktionen' }))
    expect(current().locks).toEqual({ editable: ['actions'] })
    expect(screen.getByRole('checkbox', { name: 'Zustand „Laufen“ sperren' })).toBeInTheDocument()
  })
})

/** The editor on a level kept in React state, as the level editor page does through the library. */
function renderLive(initial: Level, tryOut: Automaton = walker) {
  const state = { level: initial }
  function Harness() {
    const [level, setLevel] = useState(initial)
    const edit = (fn: (l: Level) => LevelEdit) => {
      const result = fn(state.level)
      if (!result.ok) return
      state.level = result.level
      setLevel(result.level)
    }
    return <TaskEditor level={level} edit={edit} tryOutProgram={tryOut} />
  }
  render(<Harness />)
  return state
}

const choice = () => screen.getByRole('combobox', { name: 'Was tun die Lernenden?' })
const questionsOf = (level: Level) => (level.task?.type === 'predict' ? level.task.questions : [])
const options = (select: HTMLElement) => [...select.querySelectorAll('option')].map((o) => o.textContent)

/** An acceptor that says Ja to every word, and one that says Nein to every word. */
const acceptor = (accepting: boolean): Automaton => ({
  kind: 'acceptor',
  startStateId: 's1',
  states: [
    { id: 's1', name: accepting ? 'Immer Ja' : 'Immer Nein', selectedSensors: ['blossomKind'], accepting },
  ],
  transitions: [
    { id: 't1', from: 's1', to: 's1', conditions: { blossomKind: 'none' }, actions: ['move'] },
    { id: 't2', from: 's1', to: 's1', conditions: { blossomKind: 'pink' }, actions: ['move'] },
  ],
})
const acceptorLevel = setLevelKind(base, 'acceptor', 'Hauptgarten', createWorld(8, 8))

describe('TaskEditor: kind of task (PD-034)', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('asks before a start program is lost; cancelling keeps the task', () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const state = renderLive(setTaskChoice(base, 'fix', walker))
    fireEvent.change(choice(), { target: { value: 'build' } })
    expect(confirm).toHaveBeenCalledWith(
      'Startprogramm, Sperren, Fragen oder Automaten der bisherigen Aufgabe gehen verloren. Trotzdem wechseln?',
    )
    expect(state.level.start?.purpose).toBe('fix')
    confirm.mockReturnValue(true)
    fireEvent.change(choice(), { target: { value: 'build' } })
    expect(state.level.start).toBeUndefined()
    // From „Programm bauen“ nothing is lost: no question.
    confirm.mockClear()
    fireEvent.change(choice(), { target: { value: 'predict' } })
    expect(confirm).not.toHaveBeenCalled()
    expect(taskType(state.level)).toBe('predict')
  })

  it('offers „Gleich oder verschieden?“ only on acceptor levels', () => {
    const { unmount } = render(<TaskEditor level={base} edit={() => undefined} tryOutProgram={walker} />)
    expect(options(choice())).not.toContain('Gleich oder verschieden? (zwei Akzeptoren)')
    unmount()
    render(<TaskEditor level={acceptorLevel} edit={() => undefined} tryOutProgram={acceptor(true)} />)
    expect(options(choice())).toContain('Gleich oder verschieden? (zwei Akzeptoren)')
  })
})

describe('TaskEditor: given programs from saved projects', () => {
  afterEach(() => {
    act(() => {
      projectLibrary().getState().remove('p-turn')
      projectLibrary().getState().remove('p-yes')
    })
  })

  const turner: Automaton = {
    startStateId: 's1',
    states: [
      { id: 's1', name: 'Drehen', selectedSensors: [] },
      { id: 's2', name: 'Gehen', selectedSensors: [] },
    ],
    transitions: [
      { id: 't1', from: 's1', to: 's2', conditions: {}, actions: ['turnLeft'] },
      { id: 't2', from: 's2', to: 'STOP', conditions: {}, actions: ['move'] },
    ],
  }

  it('without a saved program it says how to make one', () => {
    renderLive(setTaskChoice(base, 'fix', walker))
    expect(screen.getByText('Startprogramm')).toBeVisible()
    expect(screen.getByText('Jetzt: 1 Zustände, 2 Regeln.')).toBeVisible()
    expect(screen.getByText(/^Noch kein gespeichertes Programm dieser Art\./)).toBeVisible()
  })

  it('takes over a saved program of the same kind as the start program', () => {
    act(() => {
      projectLibrary()
        .getState()
        .upsert(
          projectDocument({ id: 'p-turn', title: 'Mein Dreher', program: { automaton: turner, layout: {} } }),
        )
      projectLibrary()
        .getState()
        .upsert(
          projectDocument({
            id: 'p-yes',
            title: 'Mein Akzeptor',
            program: { automaton: acceptor(true), layout: {} },
          }),
        )
    })
    const state = renderLive(setTaskChoice(base, 'fix', walker))
    const picker = screen.getByRole('combobox', { name: /^Programm übernehmen aus/ })
    // An acceptor is not offered for a program level.
    expect(options(picker)).toEqual(['– Projekt wählen –', 'Mein Dreher'])
    fireEvent.change(picker, { target: { value: 'p-turn' } })
    expect(state.level.start?.automaton).toEqual(turner)
    expect(screen.getByText('Jetzt: 2 Zustände, 2 Regeln.')).toBeVisible()
    expect(screen.getByRole('checkbox', { name: 'Zustand „Gehen“ sperren' })).toBeInTheDocument()
  })

  it('„Baue weiter“ builds on an earlier level of the same mode', () => {
    const state = renderLive(setTaskChoice(base, 'continue', walker))
    const from = screen.getByRole('combobox', { name: 'Baut auf Level auf' })
    const offered = [...from.querySelectorAll('option')].map((o) => o.value).filter((v) => v !== '')
    const builtIn = levelLibrary().getState().builtIn
    expect(offered.length).toBeGreaterThan(0)
    for (const id of offered) {
      const level = builtIn.find((l) => l.id === id)
      expect(level === undefined ? undefined : [levelMode(level), taskType(level)]).toEqual([
        'program',
        'build',
      ])
    }
    fireEvent.change(from, { target: { value: offered[0] } })
    expect(state.level.start?.fromLevel).toBe(offered[0])
    // „– Level wählen –“ is no choice.
    fireEvent.change(from, { target: { value: '' } })
    expect(state.level.start?.fromLevel).toBe(offered[0])
  })
})

describe('TaskEditor: locks of a start program (ADR-096)', () => {
  it('keeps the allowed kinds in their order; nothing checked allows everything again', () => {
    const state = renderLive(setTaskChoice(base, 'complete', walker))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Aktionen' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Sensoren' }))
    expect(state.level.locks).toEqual({ editable: ['sensors', 'actions'] })
    fireEvent.click(screen.getByRole('checkbox', { name: 'Zustand „Laufen“ sperren' }))
    expect(state.level.locks).toEqual({ editable: ['sensors', 'actions'], lockedStates: ['S0'] })
    fireEvent.click(screen.getByRole('checkbox', { name: 'Aktionen' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Sensoren' }))
    // The state lock stays when the kinds are cleared.
    expect(state.level.locks).toEqual({ lockedStates: ['S0'] })
    fireEvent.click(screen.getByRole('checkbox', { name: 'Zustand „Laufen“ sperren' }))
    expect(state.level.locks?.lockedStates ?? []).toEqual([])
    // „Sprünge“ is only offered where an automaton may jump (PD-096).
    expect(screen.queryByRole('checkbox', { name: 'Sprünge' })).toBeNull()
  })

  it('an acceptor level with jumps can allow only jumps (PD-096)', () => {
    const jumps = setTaskChoice(setNondeterminism(acceptorLevel, 'jumps'), 'complete', acceptor(false))
    const state = renderLive(jumps)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Sprünge' }))
    expect(state.level.locks).toEqual({ editable: ['jumps'] })
  })
})

describe('TaskEditor: options of a build level (ADR-101)', () => {
  it('sets and clears the state limit and turns the split tool off', () => {
    const state = renderLive(base)
    const limit = screen.getByRole('textbox', { name: 'Höchstens so viele Zustände (leer: keine Grenze)' })
    fireEvent.change(limit, { target: { value: '3' } })
    fireEvent.keyDown(limit, { key: 'Enter' })
    expect(state.level.maxStates).toBe(3)
    fireEvent.change(limit, { target: { value: ' ' } })
    fireEvent.blur(limit)
    expect(state.level.maxStates).toBeUndefined()
    const split = screen.getByRole('checkbox', { name: '„In Einzelschritte aufteilen“ anbieten' })
    expect(split).toBeChecked()
    fireEvent.click(split)
    expect(state.level.offerSplit).toBe(false)
  })

  it('an acceptor level has a state limit but no split tool', () => {
    renderLive(acceptorLevel, acceptor(true))
    expect(
      screen.getByRole('textbox', { name: 'Höchstens so viele Zustände (leer: keine Grenze)' }),
    ).toBeVisible()
    expect(screen.queryByRole('checkbox', { name: '„In Einzelschritte aufteilen“ anbieten' })).toBeNull()
  })
})

describe('TaskEditor: questions with computed answers (ADR-098)', () => {
  it('a question changes its kind, garden and step, and the answer follows', () => {
    const state = renderLive(setTaskChoice(base, 'predict', walker))
    expect(screen.getByText('Gegebenes Programm')).toBeVisible()
    const kind = screen.getByRole('combobox', { name: 'Art der Frage 1' })
    expect(options(kind)).toEqual([
      'Feld am Ende',
      'Blickrichtung am Ende',
      'Wie endet der Lauf?',
      'Zustand am Ende',
      'Zustand nach einem Schritt',
      'Anzahl der Schritte',
      'Bambusse am Ende',
      'Welche Testgärten scheitern?',
    ])
    expect(screen.getByRole('combobox', { name: 'Testgarten oder Wort von Frage 1' })).toHaveValue('main')
    fireEvent.change(kind, { target: { value: 'steps' } })
    expect(screen.getByText('Antwort: 4')).toBeVisible()
    fireEvent.change(kind, { target: { value: 'stateAfter' } })
    const step = screen.getByRole('spinbutton', { name: 'Schritt von Frage 1' })
    expect(step).toHaveValue(1)
    expect(screen.getByText('Antwort: Laufen')).toBeVisible()
    fireEvent.change(step, { target: { value: '99' } })
    expect(questionsOf(state.level)[0]).toEqual({
      id: 'q1',
      kind: 'stateAfter',
      testCaseId: 'main',
      step: 30,
    })
    // The run stops after four steps: there is no state after step 30.
    expect(screen.getByText(/^Auf die Frage .* gibt es keine sichere Antwort\./)).toHaveClass('is-error')
    fireEvent.change(kind, { target: { value: 'failingWorld' } })
    expect(screen.queryByRole('combobox', { name: 'Testgarten oder Wort von Frage 1' })).toBeNull()
    expect(screen.queryByRole('spinbutton')).toBeNull()
  })

  it('asks about another garden and takes the given program over from a project', () => {
    // A second garden with the rock right in front of the panda: the run stops at once.
    const blocked = { ...world, rocks: [{ x: 1, y: 0 }] }
    const added = addTestCase(base, 'world-2', 'Felsengarten', blocked)
    if (!added.ok) throw new Error('no second garden')
    const turnAround: Automaton = {
      startStateId: 'S0',
      states: [{ id: 'S0', name: 'Umdrehen', selectedSensors: [] }],
      transitions: [{ id: 't1', from: 'S0', to: 'STOP', conditions: {}, actions: ['turnLeft', 'turnLeft'] }],
    }
    act(() => {
      projectLibrary()
        .getState()
        .upsert(
          projectDocument({
            id: 'p-back',
            title: 'Umdreher',
            program: { automaton: turnAround, layout: {} },
          }),
        )
    })
    try {
      const state = renderLive(setTaskChoice(added.level, 'predict', walker))
      const garden = screen.getByRole('combobox', { name: 'Testgarten oder Wort von Frage 1' })
      expect(options(garden)).toEqual(['Hauptgarten', 'Felsengarten'])
      fireEvent.change(garden, { target: { value: 'world-2' } })
      expect(questionsOf(state.level)[0]?.testCaseId).toBe('world-2')
      expect(screen.getByText('Antwort: Feld 1 von links in Reihe 1 von oben')).toBeVisible()
      fireEvent.change(screen.getByRole('combobox', { name: /^Programm übernehmen aus/ }), {
        target: { value: 'p-back' },
      })
      expect(state.level.task?.type === 'predict' ? state.level.task.program : undefined).toEqual(turnAround)
      fireEvent.change(screen.getByRole('combobox', { name: 'Art der Frage 1' }), {
        target: { value: 'endFacing' },
      })
      expect(screen.getByText('Antwort: nach links')).toBeVisible()
    } finally {
      act(() => {
        projectLibrary().getState().remove('p-back')
      })
    }
  })

  it('adds up to ten questions; a single question cannot be removed', () => {
    const state = renderLive(setTaskChoice(base, 'predict', walker))
    expect(screen.getByRole('button', { name: 'Frage 1 entfernen' })).toBeDisabled()
    const add = screen.getByRole('button', { name: 'Frage hinzufügen' })
    for (let i = 0; i < 9; i++) fireEvent.click(add)
    expect(questionsOf(state.level).map((q) => q.id)).toEqual([
      'q1',
      'q2',
      'q3',
      'q4',
      'q5',
      'q6',
      'q7',
      'q8',
      'q9',
      'q10',
    ])
    expect(add).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Frage 2 entfernen' }))
    expect(questionsOf(state.level)).toHaveLength(9)
    expect(add).toBeEnabled()
  })

  it('acceptor questions ask about the example words', () => {
    renderLive(setTaskChoice(acceptorLevel, 'predict', acceptor(true)), acceptor(true))
    expect(options(screen.getByRole('combobox', { name: 'Art der Frage 1' }))).toEqual([
      'Was sagt der Automat?',
      'Gehört das Wort zur Sprache?',
    ])
    expect(options(screen.getByRole('combobox', { name: 'Testgarten oder Wort von Frage 1' }))).toEqual([
      'leeres Wort',
      'Bambus',
    ])
    expect(screen.getByText('Antwort: Ja')).toBeVisible()
  })
})

describe('TaskEditor: two acceptors (ADR-099)', () => {
  afterEach(() => {
    act(() => {
      projectLibrary().getState().remove('p-no')
    })
  })

  it('names both automata and shows live whether they differ', () => {
    act(() => {
      projectLibrary()
        .getState()
        .upsert(
          projectDocument({
            id: 'p-no',
            title: 'Sagt immer Nein',
            program: { automaton: acceptor(false), layout: {} },
          }),
        )
    })
    const state = renderLive(setTaskChoice(acceptorLevel, 'distinguish', acceptor(true)), acceptor(true))
    const first = screen.getByRole('textbox', { name: 'Name von Automat 1' })
    expect(first).toHaveValue('A')
    fireEvent.change(first, { target: { value: 'Ja-Sager' } })
    fireEvent.blur(first)
    expect(state.level.task?.type === 'distinguish' ? state.level.task.names : undefined).toEqual([
      'Ja-Sager',
      'B',
    ])
    expect(screen.getByRole('status')).toHaveTextContent('Die beiden sagen zu jedem Wort dasselbe.')
    const pickers = screen.getAllByRole('combobox', { name: /^Programm übernehmen aus/ })
    expect(pickers).toHaveLength(2)
    fireEvent.change(pickers[1] ?? document.body, { target: { value: 'p-no' } })
    expect(screen.getByRole('status')).toHaveTextContent('Kürzestes Wort mit Unterschied: leeres Wort')
    expect(
      within(screen.getByText('Automat 2').closest('.field') ?? document.body).getByText(/Jetzt: 1 Zustände/),
    ).toBeVisible()
  })
})

describe('TaskEditor: several runs (PD-079)', () => {
  afterEach(() => {
    act(() => {
      projectLibrary().getState().remove('p-yes')
    })
  })

  it('a build task takes over the automaton to convert from a saved project and can remove it', () => {
    act(() => {
      projectLibrary()
        .getState()
        .upsert(
          projectDocument({
            id: 'p-yes',
            title: 'Mein Akzeptor',
            program: { automaton: acceptor(true), layout: {} },
          }),
        )
    })
    const state = renderLive(acceptorLevel, acceptor(true))
    expect(screen.getByText('Ohne gegebenen Automaten.')).toBeVisible()
    const pickers = screen.getAllByRole('combobox', { name: /^Programm übernehmen aus/ })
    fireEvent.change(pickers.at(-1)!, { target: { value: 'p-yes' } })
    expect(state.level.acceptor?.given).toEqual(acceptor(true))
    expect(screen.getByText('Jetzt: 1 Zustände, 2 Regeln.')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Gegebenen Automaten entfernen' }))
    expect(state.level.acceptor?.given).toBeUndefined()
  })

  it('a prediction with several runs can keep the debugger open while answering', () => {
    const predict = setTaskChoice(setNondeterminism(acceptorLevel, 'nextStates'), 'predict', acceptor(true))
    const state = renderLive(predict, acceptor(true))
    const check = screen.getByRole('checkbox', {
      name: 'Läufe schon beim Antworten ausprobieren (der Debugger ist offen)',
    })
    expect(check).not.toBeChecked()
    fireEvent.click(check)
    expect(state.level.acceptor?.tryRuns).toBe(true)
    fireEvent.click(check)
    expect(state.level.acceptor?.tryRuns).toBeUndefined()
  })

  it('only a prediction with several runs asks why, and not while it shows a pattern', () => {
    const predict = setTaskChoice(setNondeterminism(acceptorLevel, 'nextStates'), 'predict', acceptor(true))
    renderLive(predict, acceptor(true))
    expect(options(screen.getByRole('combobox', { name: 'Art der Frage 1' }))).toContain(
      'Warum Ja oder Nein?',
    )
    fireEvent.click(screen.getByRole('checkbox', { name: 'Muster statt Automat zeigen' }))
    expect(options(screen.getByRole('combobox', { name: 'Art der Frage 1' }))).not.toContain(
      'Warum Ja oder Nein?',
    )
  })

  it('without several runs there is nothing to try while answering', () => {
    renderLive(setTaskChoice(acceptorLevel, 'predict', acceptor(true)), acceptor(true))
    expect(screen.queryByRole('checkbox', { name: /Läufe schon beim Antworten/ })).toBeNull()
    expect(screen.queryByText('Ohne gegebenen Automaten.')).toBeNull()
  })
})

describe('TaskEditor: patterns (PD-081)', () => {
  const typeInto = (field: HTMLElement, text: string) => {
    fireEvent.change(field, { target: { value: text } })
    fireEvent.keyDown(field, { key: 'Enter' })
  }

  it('a build task lets learners write a pattern; the field takes it over only once it is finished', () => {
    const state = renderLive(acceptorLevel, acceptor(true))
    const role = screen.getByRole('combobox', { name: 'Muster' })
    expect(options(role)).toEqual([
      'Kein Muster',
      'Muster schreiben lassen',
      'Muster neben der Aufgabe zeigen',
    ])
    fireEvent.change(role, { target: { value: 'write' } })
    expect(state.level.acceptor).toMatchObject({ writePattern: '(BL)*', nondeterminism: 'nextStates' })
    const field = screen.getByRole('textbox', { name: 'Lösungsmuster' })
    typeInto(field, 'b|')
    expect(screen.getByRole('status')).toHaveTextContent('Nach „oder“ fehlt etwas.')
    expect(field).toHaveAttribute('aria-invalid', 'true')
    expect(state.level.acceptor?.writePattern).toBe('(BL)*')
    typeInto(field, 'x')
    expect(screen.getByRole('status')).toHaveTextContent('Im Muster gehen nur diese Buchstaben und Zeichen.')
    typeInto(field, 'b | l l')
    expect(state.level.acceptor?.writePattern).toBe('B|LL')
    expect(screen.getByText('Muster: Bambus, oder, Lücke, Lücke')).toBeInTheDocument()
    fireEvent.change(role, { target: { value: 'given' } })
    expect(state.level.acceptor).toMatchObject({ givenPattern: 'B|LL' })
    expect(state.level.acceptor?.writePattern).toBeUndefined()
    fireEvent.change(role, { target: { value: 'none' } })
    expect(state.level.acceptor?.givenPattern).toBeUndefined()
  })

  it('a start program allows only a pattern beside the task', () => {
    renderLive(setTaskChoice(acceptorLevel, 'fix', acceptor(true)), acceptor(true))
    expect(options(screen.getByRole('combobox', { name: 'Muster' }))).toEqual([
      'Kein Muster',
      'Muster neben der Aufgabe zeigen',
    ])
  })

  it('„Was passiert?“ shows a pattern instead of the given program', () => {
    const state = renderLive(setTaskChoice(acceptorLevel, 'predict', acceptor(true)), acceptor(true))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Muster statt Automat zeigen' }))
    const task = () => (state.level.task?.type === 'predict' ? state.level.task : undefined)
    expect(task()?.pattern).toBe('(BL)*')
    expect(task()?.program?.states.map((s) => s.name)).toEqual(['Anfang', '1', '2'])
    expect(screen.queryByRole('combobox', { name: /^Programm übernehmen aus/ })).toBeNull()
    typeInto(screen.getByRole('textbox', { name: 'Gezeigtes Muster' }), 'L*')
    expect(task()?.pattern).toBe('L*')
    fireEvent.click(screen.getByRole('checkbox', { name: 'Muster statt Automat zeigen' }))
    expect(task()?.pattern).toBeUndefined()
  })

  it('„Gleich oder verschieden?“ compares two patterns with the live answer', () => {
    const state = renderLive(setTaskChoice(acceptorLevel, 'distinguish', acceptor(true)), acceptor(true))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Muster statt Automat zeigen' }))
    expect(screen.getByRole('status')).toHaveTextContent('Kürzestes Wort mit Unterschied: leeres Wort')
    typeInto(screen.getByRole('textbox', { name: 'Muster 2' }), '(BL)*')
    expect(state.level.task?.type === 'distinguish' ? state.level.task.patterns : undefined).toEqual([
      '(BL)*',
      '(BL)*',
    ])
    expect(screen.getByRole('status')).toHaveTextContent('Die beiden sagen zu jedem Wort dasselbe.')
  })
})

describe('TaskEditor: state table (PD-083)', () => {
  afterEach(() => {
    act(() => {
      projectLibrary().getState().remove('p-yes')
    })
  })

  it('„Zustandstabelle“ is a task of acceptor levels and takes the automaton of „Ausprobieren“', () => {
    const state = renderLive(acceptorLevel, acceptor(true))
    expect(options(choice())).toContain('Zustandstabelle (die Zustandsmengen eines Automaten eintragen)')
    fireEvent.change(choice(), { target: { value: 'stateTable' } })
    expect(state.level.task).toEqual({ type: 'stateTable', program: acceptor(true) })
    // One next state per symbol: one row per state, and the level keeps its kind (PD-087).
    expect(state.level.acceptor?.words).toEqual([])
    expect(state.level.acceptor?.nondeterminism).toBeUndefined()
    expect(screen.getByText('Jetzt: 1 Zustände, 2 Regeln.')).toBeVisible()
  })

  it('the automaton to convert can stand beside the task as its finished state table', () => {
    act(() => {
      projectLibrary()
        .getState()
        .upsert(
          projectDocument({
            id: 'p-yes',
            title: 'Mein Akzeptor',
            program: { automaton: acceptor(true), layout: {} },
          }),
        )
    })
    const state = renderLive(acceptorLevel, acceptor(true))
    expect(screen.queryByRole('checkbox', { name: 'Als Zustandstabelle zeigen' })).toBeNull()
    const pickers = screen.getAllByRole('combobox', { name: /^Programm übernehmen aus/ })
    fireEvent.change(pickers.at(-1)!, { target: { value: 'p-yes' } })
    const table = screen.getByRole('checkbox', { name: 'Als Zustandstabelle zeigen' })
    fireEvent.click(table)
    expect(state.level.acceptor?.givenTable).toBe(true)
    expect(screen.getByText(/zuerst die fertige Zustandstabelle/)).toBeVisible()
    fireEvent.click(table)
    expect(state.level.acceptor?.givenTable).toBeUndefined()
  })
})

describe('TaskEditor: „Sprungtabelle“ (PD-098)', () => {
  // „Immer Ja“ with a jump to a second state that reads bamboo.
  const jumpy = (): Automaton => {
    const a = acceptor(true)
    return {
      ...a,
      states: [...a.states, { id: 's2', name: 'Zwei', selectedSensors: ['blossomKind'], accepting: false }],
      transitions: [
        ...a.transitions,
        { id: 'j', from: 's1', to: 's2', conditions: { blossomKind: 'any' }, actions: [] },
      ],
    }
  }
  afterEach(() => {
    act(() => {
      projectLibrary().getState().remove('p-jumps')
    })
  })

  it('a state table with jumps can have one row per state', () => {
    const state = renderLive(
      setTaskChoice(setNondeterminism(acceptorLevel, 'jumps'), 'stateTable', jumpy()),
      jumpy(),
    )
    const box = screen.getByRole('checkbox', { name: 'Als Sprungtabelle: eine Zeile je Zustand' })
    fireEvent.click(box)
    expect(state.level.task).toEqual({ type: 'stateTable', program: jumpy(), table: 'jumps' })
    fireEvent.click(box)
    expect(state.level.task).toEqual({ type: 'stateTable', program: jumpy() })
  })

  it('without jumps there is no jump table to choose', () => {
    renderLive(
      setTaskChoice(setNondeterminism(acceptorLevel, 'jumps'), 'stateTable', acceptor(true)),
      acceptor(true),
    )
    expect(screen.queryByRole('checkbox', { name: /Sprungtabelle/ })).toBeNull()
  })

  it('a given automaton with jumps can stand beside the task as its jump table', () => {
    act(() => {
      projectLibrary()
        .getState()
        .upsert(
          projectDocument({
            id: 'p-jumps',
            title: 'Mit Sprung',
            program: { automaton: jumpy(), layout: {} },
          }),
        )
    })
    const state = renderLive(acceptorLevel, acceptor(true))
    const pickers = screen.getAllByRole('combobox', { name: /^Programm übernehmen aus/ })
    fireEvent.change(pickers.at(-1)!, { target: { value: 'p-jumps' } })
    expect(screen.queryByRole('checkbox', { name: 'Als Sprungtabelle (eine Zeile je Zustand)' })).toBeNull()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Als Zustandstabelle zeigen' }))
    const jumps = screen.getByRole('checkbox', { name: 'Als Sprungtabelle (eine Zeile je Zustand)' })
    fireEvent.click(jumps)
    expect(state.level.acceptor?.givenTable).toBe('jumps')
    expect(screen.getByText(/zuerst die fertige Sprungtabelle/)).toBeVisible()
    fireEvent.click(jumps)
    expect(state.level.acceptor?.givenTable).toBe(true)
  })
})

describe('TaskEditor: „Finde alle Läufe“ (PD-088)', () => {
  it('„Lauf finden“ can ask for every run of every word', () => {
    const state = renderLive(
      setTaskChoice(setNondeterminism(acceptorLevel, 'nextStates'), 'findRun', acceptor(false)),
      acceptor(false),
    )
    const all = screen.getByRole('checkbox', { name: 'Alle Läufe finden lassen (auch die zum Nein)' })
    fireEvent.click(all)
    expect(state.level.task).toEqual({ type: 'findRun', program: acceptor(false), all: true })
    expect(state.level.acceptor?.words.map((w) => w.expected)).toEqual(['reject', 'reject'])
    fireEvent.click(all)
    expect(state.level.task).toEqual({ type: 'findRun', program: acceptor(false) })
  })
})

describe('TaskEditor: „Mitlaufen“ (PD-085)', () => {
  it('takes the automaton of „Ausprobieren“; the words follow it', () => {
    const state = renderLive(acceptorLevel, acceptor(false))
    expect(options(choice())).toContain('Mitlaufen (die Lauf-Tabelle Spalte für Spalte ausfüllen)')
    fireEvent.change(choice(), { target: { value: 'followRun' } })
    expect(state.level.task).toEqual({ type: 'followRun', program: acceptor(false) })
    // The new acceptor level's empty word was a Ja-Wort; this automaton says Nein to it.
    expect(state.level.acceptor?.words.map((w) => w.expected)).toEqual(['reject', 'reject'])
    // One run per word: there are no runs to show above the open column.
    expect(screen.queryByRole('checkbox', { name: /^Läufe über der offenen Spalte/ })).toBeNull()
  })

  it('with several runs it can show the runs above the open column', () => {
    const state = renderLive(
      setTaskChoice(setNondeterminism(acceptorLevel, 'nextStates'), 'followRun', acceptor(true)),
      acceptor(true),
    )
    const runs = screen.getByRole('checkbox', {
      name: 'Läufe über der offenen Spalte zeigen (zum Zusammenfassen)',
    })
    fireEvent.click(runs)
    expect(state.level.task).toEqual({ type: 'followRun', program: acceptor(true), showRuns: true })
    fireEvent.click(runs)
    expect(state.level.task).toEqual({ type: 'followRun', program: acceptor(true) })
  })
})
