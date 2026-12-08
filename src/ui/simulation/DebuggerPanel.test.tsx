import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { wordWorld } from '../../core/acceptor'
import type { AcceptorTrap, Automaton, Transition, Word, WordSymbol, World } from '../../core/types'
import { createWorld } from '../../core/world-commands'
import { createDocumentHistory } from '../../state/document-history'
import { createLevelLibrary, findLevel } from '../../state/level-library'
import { createLevelSession, currentWorldResult, type TestCaseResult } from '../../state/level-session'
import {
  createProgramEditorStore,
  currentAutomaton,
  initialProgramEditorState,
} from '../../state/program-editor'
import { createProgressStore } from '../../state/progress'
import { createSimulationStore } from '../../state/simulation'
import { DebuggerPanel, levelVerdict } from './DebuggerPanel'

const L01 = 'L01-vor-dem-felsen'

function setup() {
  const progress = createProgressStore(() => '2026-11-28T12:00:00.000Z')
  const library = createLevelLibrary({ progress })
  const session = createLevelSession(L01, library, progress)
  const level = findLevel(library.getState(), L01)?.level
  if (level === undefined) throw new Error('missing level')
  /** Runs the main garden to its end, step by step, and returns the level's result. */
  const runToEnd = () => {
    act(() => {
      for (let i = 0; i < 10; i++) session.simulation.getState().stepForward()
    })
    return currentWorldResult(
      session.session.getState().worldResults,
      'main',
      currentAutomaton(session.program.getState()),
      level,
    )
  }
  const panel = (result: ReturnType<typeof runToEnd>, level = true) =>
    render(
      <DebuggerPanel
        simulation={session.simulation}
        program={session.program}
        limitEditable={false}
        dock
        level={level}
        levelResult={result}
      />,
    )
  return { session, runToEnd, panel }
}

describe('DebuggerPanel (PD-052: compact bar with the level verdict)', () => {
  it('a run that stops on the wrong cell says „Ziel nicht erreicht“ – never a tick', () => {
    const { runToEnd, panel } = setup()
    // A new program stops at once (PD-046) and misses the target cell.
    const result = runToEnd()
    expect(result?.outcome).toBe('fail')
    panel(result)
    const status = screen.getByRole('status')
    expect(status).toHaveTextContent('Ziel nicht erreicht')
    expect(status).toHaveClass('is-fail')
    expect(status).not.toHaveClass('status-haltedNormally')
  })

  it('a crash into the rock names the problem in one short status; details wait behind „Mehr“', () => {
    const { session, runToEnd, panel } = setup()
    session.program.getState().setAction('t1', 'move')
    session.program.getState().setTarget('t1', 's1')
    const result = runToEnd()
    expect(result?.outcome).toBe('error')
    panel(result)
    expect(screen.getByRole('status')).toHaveTextContent('Fehler: Felsen im Weg')
    // The result box under the world explains the error; the bar keeps it behind „Mehr“.
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.queryByText('Letzte Regel')).toBeNull()
    const more = screen.getByRole('button', { name: 'Mehr' })
    expect(more).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(more)
    expect(screen.getByRole('button', { name: 'Weniger' })).toHaveAttribute('aria-expanded', 'true')
    // The failed step stays visible in the details (PD-049).
    expect(screen.getByText('Regel mit dem Fehler')).toBeVisible()
    expect(screen.getByRole('alert')).toHaveTextContent('Felsen im Weg')
  })

  it('a passing world says „Geschafft“ with a tick', () => {
    const { session, runToEnd, panel } = setup()
    const p = () => session.program.getState()
    p().toggleSensor('s1', 'rockFront') // t1: rock ahead → Stopp, t2: free (PD-046)
    p().setTarget('t2', 's1')
    p().setAction('t2', 'move')
    const result = runToEnd()
    expect(result?.outcome).toBe('pass')
    panel(result)
    expect(screen.getByRole('status')).toHaveTextContent('Geschafft')
    expect(screen.getByRole('status')).toHaveClass('is-pass')
  })

  it('the sandbox keeps the plain run status and shows its run error in the bar', () => {
    const { session, runToEnd, panel } = setup()
    session.program.getState().setAction('t1', 'move')
    session.program.getState().setTarget('t1', 's1')
    runToEnd()
    panel(undefined, false)
    expect(screen.getByRole('status')).toHaveTextContent('Fehler')
    expect(screen.getByRole('alert')).toHaveTextContent('Felsen im Weg')
  })

  it('a manual stop keeps the plain status instead of the level verdict', () => {
    const { session, panel } = setup()
    const failed: TestCaseResult = {
      testCaseId: 'main',
      required: true,
      outcome: 'fail',
      steps: 0,
      finalStateId: 's1',
      finalWorld: createWorld(3, 3),
      failedCriteria: [],
    }
    panel(failed)
    fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    fireEvent.click(screen.getByRole('button', { name: 'Stopp' }))
    expect(session.simulation.getState().run?.snapshot.status).toBe('stoppedByUser')
    expect(screen.getByRole('status')).toHaveTextContent('Manuell gestoppt')
  })
})

// The sandbox bar (requirements §F, diagnostics §7): every control says when it can be used, every
// status is in words, the details explain the step shown.
const rockAhead: Automaton = {
  startStateId: 's1',
  states: [{ id: 's1', name: 'Los', selectedSensors: ['rockFront'] }],
  transitions: [
    { id: 't1', from: 's1', to: 's1', conditions: { rockFront: false }, actions: ['move', 'turnLeft'] },
    { id: 't2', from: 's1', to: 'STOP', conditions: { rockFront: true }, actions: [] },
  ],
}

/** 6 × 5 garden; the panda stands on (2 | 2) and looks south. */
function sandboxBar(automaton: Automaton = rockAhead, world: World = createWorld(6, 5)) {
  const program = createProgramEditorStore({
    ...initialProgramEditorState(),
    history: createDocumentHistory({ automaton, layout: {} }),
  })
  const simulation = createSimulationStore({
    world: () => world,
    automaton: () => currentAutomaton(program.getState()),
  })
  render(<DebuggerPanel simulation={simulation} program={program} />)
  return { sim: () => simulation.getState() }
}

const control = (name: string) => screen.getByRole('button', { name })
const detail = (term: string) => screen.getByText(term, { selector: 'dt' }).nextElementSibling

describe('DebuggerPanel: controls and run status', () => {
  it('before a run only „Start“ and „Einzelschritt“ can be used and no details are offered', () => {
    sandboxBar()
    expect(screen.getByRole('status')).toHaveTextContent('Noch nicht gestartet')
    expect(control('Start')).toBeEnabled()
    expect(control('Einzelschritt')).toBeEnabled()
    // A guide may point at the single step (PD-013).
    expect(control('Einzelschritt')).toHaveAttribute('data-guide', 'step')
    for (const name of ['Schritt zurück', 'Stopp', 'Zurücksetzen']) expect(control(name)).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Mehr' })).toBeNull()
    expect(screen.getByRole('combobox', { name: 'Tempo' })).toHaveValue('normal')
  })

  it('„Start“ runs, „Pause“ holds, „Fortsetzen“ goes on, „Stopp“ ends the run as a manual stop', () => {
    const { sim } = sandboxBar()
    fireEvent.click(control('Start'))
    expect(sim().run?.snapshot.status).toBe('running')
    expect(screen.getByRole('status')).toHaveTextContent('Läuft')
    expect(screen.queryByRole('button', { name: 'Start' })).toBeNull()
    expect(control('Stopp')).toBeEnabled()
    fireEvent.click(control('Pause'))
    expect(screen.getByRole('status')).toHaveTextContent('Angehalten')
    expect(control('Fortsetzen')).toHaveAttribute('data-guide', 'resume')
    fireEvent.click(control('Fortsetzen'))
    expect(sim().run?.snapshot.status).toBe('running')
    fireEvent.click(control('Stopp'))
    expect(screen.getByRole('status')).toHaveTextContent('Manuell gestoppt')
    expect(control('Start')).toBeDisabled()
    expect(control('Einzelschritt')).toBeDisabled()
    expect(control('Stopp')).toBeDisabled()
    fireEvent.click(control('Zurücksetzen'))
    expect(sim().run).toBeUndefined()
    expect(screen.getByRole('status')).toHaveTextContent('Noch nicht gestartet')
  })

  it('steps forward and back and states the step number', () => {
    const { sim } = sandboxBar()
    fireEvent.click(control('Einzelschritt'))
    fireEvent.click(control('Einzelschritt'))
    expect(screen.getByText('Schritt 2')).toBeInTheDocument()
    expect(control('Schritt zurück')).toBeEnabled()
    fireEvent.click(control('Schritt zurück'))
    expect(sim().run?.snapshot.step).toBe(1)
    fireEvent.click(control('Schritt zurück'))
    expect(control('Schritt zurück')).toBeDisabled()
  })

  it('a normal halt says „Normal beendet – Stopp erreicht“ and names the stop state', () => {
    // A rock right in front of the panda: the second rule goes to „Stopp“ at once.
    sandboxBar(rockAhead, { ...createWorld(6, 5), rocks: [{ x: 2, y: 3 }] })
    fireEvent.click(control('Einzelschritt'))
    expect(screen.getByRole('status')).toHaveTextContent('Normal beendet – Stopp erreicht')
    fireEvent.click(control('Mehr'))
    expect(detail('Zustand')).toHaveTextContent('Stopp')
    expect(detail('Ausgeführte Aktionen')).toHaveTextContent('noch keine')
  })

  it('the speed can be changed while a run plays', () => {
    const { sim } = sandboxBar()
    fireEvent.click(control('Start'))
    fireEvent.change(screen.getByRole('combobox', { name: 'Tempo' }), { target: { value: 'slow' } })
    expect(sim().speed).toBe('slow')
    fireEvent.click(control('Stopp'))
  })

  it('the sandbox step limit is editable before a run, refuses invalid values and is locked during a run', () => {
    const { sim } = sandboxBar()
    const limit = screen.getByRole('spinbutton', { name: 'Schrittlimit' })
    expect(limit).toHaveValue(10_000)
    fireEvent.change(limit, { target: { value: '25' } })
    expect(sim().maxSteps).toBe(25)
    fireEvent.change(limit, { target: { value: '0' } })
    expect(sim().maxSteps).toBe(25)
    fireEvent.click(control('Einzelschritt'))
    expect(limit).toBeDisabled()
  })

  it('a program that cannot start lists the reasons instead of running', () => {
    const { sim } = sandboxBar({ ...rockAhead, startStateId: 'weg' })
    fireEvent.click(control('Start'))
    expect(sim().run).toBeUndefined()
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('Die Simulation kann nicht starten:')
    expect(within(alert).getAllByRole('listitem')[0]).toHaveTextContent(
      'Der Startzustand „weg“ existiert nicht. Wähle einen vorhandenen Zustand als Start.',
    )
  })

  it('says when a changed program discarded the run (ADR-103)', () => {
    const { sim } = sandboxBar()
    fireEvent.click(control('Einzelschritt'))
    act(() => {
      sim().discardRun()
    })
    expect(
      screen.getByText('Programm oder Garten geändert: Der Debugger fängt wieder von vorn an.'),
    ).toHaveAttribute('role', 'status')
  })
})

describe('DebuggerPanel: details behind „Mehr“', () => {
  it('explains the step shown: step of limit, state, panda, last rule, sensors and actions', () => {
    sandboxBar()
    fireEvent.click(control('Einzelschritt'))
    fireEvent.click(control('Mehr'))
    expect(detail('Status')).toHaveTextContent('Angehalten')
    expect(detail('Schritt')).toHaveTextContent('1 von höchstens 10.000')
    expect(detail('Zustand')).toHaveTextContent('Los')
    // Forward from (2 | 2) looking south, then a left turn: east.
    expect(detail('Panda')).toHaveTextContent('Feld (2 | 3), Blick nach rechts')
    expect(detail('Letzte Regel')).toHaveTextContent('Regel 1 in „Los“')
    expect(detail('Gelesene Sensoren')).toHaveTextContent('Felsen vorne: nein')
    expect(detail('Ausgeführte Aktionen')).toHaveTextContent('Vorwärts, Links drehen')
  })

  it('a failed step names the action that did not work after those that did (PD-049)', () => {
    const turnThenMove: Automaton = {
      startStateId: 's1',
      states: [{ id: 's1', name: 'Los', selectedSensors: [] }],
      transitions: [{ id: 't1', from: 's1', to: 's1', conditions: {}, actions: ['turnLeft', 'move'] }],
    }
    // After the left turn the panda looks east, at the rock on (3 | 2).
    sandboxBar(turnThenMove, { ...createWorld(6, 5), rocks: [{ x: 3, y: 2 }] })
    fireEvent.click(control('Einzelschritt'))
    expect(screen.getByRole('alert')).toHaveTextContent('Felsen im Weg')
    fireEvent.click(control('Mehr'))
    expect(detail('Regel mit dem Fehler')).toHaveTextContent('Regel 1 in „Los“')
    expect(detail('Ausgeführte Aktionen')).toHaveTextContent('Links drehen, „Vorwärts“ ging nicht')
    expect(detail('Panda')).toHaveTextContent('Feld (2 | 2), Blick nach rechts')
    expect(detail('Gelesene Sensoren')).toHaveTextContent('noch keine')
  })

  it('the history slider jumps to an earlier step', () => {
    const { sim } = sandboxBar()
    for (let i = 0; i < 3; i++) fireEvent.click(control('Einzelschritt'))
    fireEvent.click(control('Mehr'))
    const slider = screen.getByRole('slider', { name: 'Verlauf' })
    expect(slider).toHaveAttribute('aria-valuetext', 'Schritt 3 von 3')
    fireEvent.change(slider, { target: { value: '1' } })
    expect(sim().run?.snapshot.step).toBe(1)
    expect(slider).toHaveAttribute('aria-valuetext', 'Schritt 1 von 3')
    expect(control('Weniger')).toHaveAttribute('aria-expanded', 'true')
  })
})

describe('DebuggerPanel: acceptor verdicts (PD-012, concept §3.4)', () => {
  const rule = (id: string, from: string, to: string, symbol: 'none' | 'pink'): Transition => ({
    id,
    from,
    to,
    conditions: { blossomKind: symbol },
    actions: ['move'],
  })
  /** Even number of bamboos: „gerade“ is the Ja-Zustand. */
  const even: Automaton = {
    kind: 'acceptor',
    startStateId: 'g',
    states: [
      { id: 'g', name: 'gerade', selectedSensors: ['blossomKind'], accepting: true },
      { id: 'u', name: 'ungerade', selectedSensors: ['blossomKind'], accepting: false },
    ],
    transitions: [
      rule('g1', 'g', 'u', 'pink'),
      rule('g0', 'g', 'g', 'none'),
      rule('u1', 'u', 'g', 'pink'),
      rule('u0', 'u', 'u', 'none'),
    ],
  }

  function acceptorBar(
    automaton: Automaton,
    word: Word,
    trap: AcceptorTrap,
    alphabet: readonly WordSymbol[] = ['none', 'pink'],
  ) {
    const context = { alphabet, trap }
    const program = createProgramEditorStore({
      ...initialProgramEditorState(context),
      history: createDocumentHistory({ automaton, layout: {} }),
    })
    const simulation = createSimulationStore({
      world: () => wordWorld(word),
      automaton: () => automaton,
      acceptor: () => context,
    })
    const { container } = render(<DebuggerPanel simulation={simulation} program={program} />)
    /** One step per symbol and one for the end of the word. */
    const runToEnd = () => {
      for (let i = 0; i <= word.length; i++) {
        if (control('Einzelschritt').hasAttribute('disabled')) return
        fireEvent.click(control('Einzelschritt'))
      }
    }
    return { runToEnd, container }
  }

  it('an even word ends in the Ja-state „gerade“; the limit is the word length', () => {
    const { runToEnd } = acceptorBar(even, ['pink', 'pink'], 'required')
    fireEvent.click(control('Einzelschritt'))
    fireEvent.click(control('Mehr'))
    expect(detail('Schritt')).toHaveTextContent('1 von höchstens 2')
    expect(detail('Gelesene Sensoren')).toHaveTextContent('Zeichen: Bambus')
    runToEnd()
    expect(screen.getByText('Wort zu Ende. In „gerade“ gilt: Ja.')).toBeInTheDocument()
  })

  it('an odd word ends in „ungerade“, whose end of the word says Nein', () => {
    const { runToEnd } = acceptorBar(even, ['pink'], 'required')
    runToEnd()
    expect(screen.getByText('Wort zu Ende. In „ungerade“ gilt: Nein.')).toBeInTheDocument()
  })

  it('one next state per symbol: the Lauf-Tabelle has one row and no row of sets (PD-086)', () => {
    acceptorBar(even, ['pink', 'none', 'pink'], 'required')
    // No choices to make, so no view switch – only the table.
    expect(screen.queryByRole('group', { name: 'Läufe' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Selbst wählen' })).toBeNull()
    fireEvent.click(control('Lauf-Tabelle'))
    expect(screen.getByText('Ein Lauf · bis Zeichen 0')).toBeInTheDocument()
    fireEvent.click(control('Einzelschritt'))
    const rows = () =>
      within(screen.getByRole('table'))
        .getAllByRole('row')
        .map((r) => r.textContent)
    expect(rows()).toEqual(['LaufStart1. Bambus2. Lücke3. Bambus', '1geradeungerade'])
  })

  it('one next state per symbol: „Lauf-Tabelle“ sits in the control row, with no row of its own (PD-092)', () => {
    const { container } = acceptorBar(even, ['pink', 'none'], 'required')
    const toggle = control('Lauf-Tabelle')
    expect(toggle.closest('.debugger-bar')).not.toBeNull()
    expect(container.querySelector('.runs-bar')).toBeNull()
    // Closed, the part below the bar is hidden; open, it holds the table the toggle controls.
    const below = container.querySelector('.runs-controls')
    expect(below).not.toBeVisible()
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(below).toBeVisible()
    const controlled = document.getElementById(toggle.getAttribute('aria-controls') ?? '')
    if (controlled === null) throw new Error('no table')
    expect(within(controlled).getByRole('table')).toBeInTheDocument()
    fireEvent.click(toggle)
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('„Ganzer Lauf“ shows the whole word, marks the current column and jumps to a column (PD-086)', () => {
    acceptorBar(even, ['pink', 'none', 'pink'], 'required')
    fireEvent.click(control('Lauf-Tabelle'))
    fireEvent.click(control('Einzelschritt'))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Ganzer Lauf' }))
    const table = () => screen.getByRole('table')
    expect(within(table()).getAllByRole('row')[1]).toHaveTextContent('1geradeungeradeungeradegerade ✓')
    const current = () => within(table()).getByRole('columnheader', { current: 'step' })
    expect(current()).toHaveTextContent('1. Bambus')
    fireEvent.click(screen.getByRole('button', { name: 'Zu 3. Bambus springen' }))
    expect(current()).toHaveTextContent('3. Bambus')
    expect(screen.getByText('Ein Lauf · bis Zeichen 3')).toBeInTheDocument()
    // Back to the start: the run is replayed from its history.
    fireEvent.click(screen.getByRole('button', { name: 'Zu Start springen' }))
    expect(current()).toHaveTextContent('Start')
    fireEvent.click(screen.getByRole('checkbox', { name: 'Ganzer Lauf' }))
    expect(within(table()).queryByRole('button')).toBeNull()
    expect(within(table()).getAllByRole('row')[1]).toHaveTextContent(/^1gerade$/)
  })

  it('every level rule states the end of the word as a rule of the state (PD-076)', () => {
    const { runToEnd } = acceptorBar(even, ['none'], 'optional')
    runToEnd()
    expect(screen.getByText('Wort zu Ende. In „gerade“ gilt: Ja.')).toBeInTheDocument()
  })

  it('„Ohne Falle“ a rule without a target says „Nein“ and the rest is not read (PD-076)', () => {
    const onlyBamboo: Automaton = {
      kind: 'acceptor',
      startStateId: 'a',
      states: [{ id: 'a', name: 'nur Bambus', selectedSensors: ['blossomKind'], accepting: true }],
      transitions: [rule('a1', 'a', 'a', 'pink')],
    }
    const { runToEnd } = acceptorBar(onlyBamboo, ['pink', 'none'], 'optional')
    runToEnd()
    expect(
      screen.getByText(
        'In „nur Bambus“ bei „Lücke“: Regel sagt Nein. Das Wort gehört nicht dazu, der Rest wird nicht mehr gelesen.',
      ),
    ).toBeInTheDocument()
  })

  it('with green and golden bamboo it names the golden one that has no rule', () => {
    const onlyGreen: Automaton = {
      kind: 'acceptor',
      startStateId: 'a',
      states: [{ id: 'a', name: 'nur grün', selectedSensors: ['blossomKind'], accepting: true }],
      transitions: [rule('a1', 'a', 'a', 'pink')],
    }
    const { runToEnd } = acceptorBar(onlyGreen, ['pink', 'white'], 'optional', ['none', 'pink', 'white'])
    runToEnd()
    expect(
      screen.getByText(
        'In „nur grün“ bei „golden“: Regel sagt Nein. Das Wort gehört nicht dazu, der Rest wird nicht mehr gelesen.',
      ),
    ).toBeInTheDocument()
  })
})

describe('DebuggerPanel: dock (ADR-038)', () => {
  it('publishes its height for the sticky columns above it and withdraws it when it goes', () => {
    const observers: { callback: () => void; disconnected: boolean }[] = []
    vi.stubGlobal(
      'ResizeObserver',
      class {
        readonly entry: { callback: () => void; disconnected: boolean }
        constructor(callback: () => void) {
          this.entry = { callback, disconnected: false }
          observers.push(this.entry)
        }
        observe = () => undefined
        unobserve = () => undefined
        disconnect = () => {
          this.entry.disconnected = true
        }
      },
    )
    const program = createProgramEditorStore()
    const simulation = createSimulationStore({
      world: () => createWorld(4, 4),
      automaton: () => currentAutomaton(program.getState()),
    })
    const { unmount } = render(<DebuggerPanel simulation={simulation} program={program} dock />)
    const root = document.documentElement
    expect(root.style.getPropertyValue('--dock-height')).toBe('0px')
    const dock = screen.getByRole('region', { name: 'Simulation und Debugger' })
    Object.defineProperty(dock, 'offsetHeight', { configurable: true, value: 57.2 })
    observers[0]?.callback()
    expect(root.style.getPropertyValue('--dock-height')).toBe('58px')
    unmount()
    expect(observers[0]?.disconnected).toBe(true)
    expect(root.style.getPropertyValue('--dock-height')).toBe('')
    vi.unstubAllGlobals()
  })
})

describe('levelVerdict (PD-052)', () => {
  const result = (fields: Partial<TestCaseResult>): TestCaseResult => ({
    testCaseId: 'main',
    required: true,
    outcome: 'pass',
    steps: 3,
    finalStateId: 'STOP',
    finalWorld: createWorld(3, 3),
    failedCriteria: [],
    ...fields,
  })

  it('names too many steps, an error without a diagnostic and the verdict on a word', () => {
    expect(levelVerdict(result({ outcome: 'stepLimitExceeded' }), rockAhead)).toEqual({
      passed: false,
      text: 'Zu viele Schritte',
    })
    expect(levelVerdict(result({ outcome: 'error' }), rockAhead)).toEqual({ passed: false, text: 'Fehler' })
    expect(levelVerdict(result({ outcome: 'pass', expectedVerdict: 'accept' }), rockAhead)).toEqual({
      passed: true,
      text: 'Urteil stimmt',
    })
    expect(levelVerdict(result({ outcome: 'fail', expectedVerdict: 'reject' }), rockAhead)).toEqual({
      passed: false,
      text: 'Urteil stimmt nicht',
    })
  })

  it('a cancelled run has no verdict, so the plain run status applies', () => {
    expect(levelVerdict(result({ outcome: 'cancelled' }), rockAhead)).toBeUndefined()
  })
})

describe('DebuggerPanel: several runs (PD-079)', () => {
  const rule = (id: string, from: string, to: string, symbol: 'none' | 'pink'): Transition => ({
    id,
    from,
    to,
    conditions: { blossomKind: symbol },
    actions: ['move'],
  })
  /** „Das vorletzte Zeichen ist Bambus“: A guesses with Bambus. */
  const secondLast: Automaton = {
    kind: 'acceptor',
    startStateId: 'A',
    states: ['A', 'B', 'C'].map((id) => ({
      id,
      name: id,
      selectedSensors: ['blossomKind'],
      accepting: id === 'C',
    })),
    transitions: [
      rule('aL', 'A', 'A', 'none'),
      rule('aB', 'A', 'A', 'pink'),
      rule('aBb', 'A', 'B', 'pink'),
      rule('bL', 'B', 'C', 'none'),
      rule('bB', 'B', 'C', 'pink'),
    ],
  }
  const context = {
    alphabet: ['none', 'pink'] as const,
    trap: 'optional' as const,
    nondeterminism: 'nextStates' as const,
  }

  function severalBar(word: Word, runView?: 'choose' | 'all') {
    const program = createProgramEditorStore({
      ...initialProgramEditorState(context),
      history: createDocumentHistory({ automaton: secondLast, layout: {} }),
    })
    const simulation = createSimulationStore({
      world: () => wordWorld(word),
      automaton: () => secondLast,
      acceptor: () => context,
      ...(runView === undefined ? {} : { runView: () => runView }),
    })
    render(<DebuggerPanel simulation={simulation} program={program} />)
    return { simulation }
  }
  const view = (name: string) => screen.getByRole('button', { name, pressed: true })

  it('„Alle Läufe“ follows the set of states and names the run to Ja', () => {
    severalBar(['pink', 'none'])
    expect(view('Alle Läufe')).toBeInTheDocument()
    fireEvent.click(control('Einzelschritt'))
    expect(screen.getByText('Bambus gelesen: A → A und B. Zustände: A, B.')).toBeInTheDocument()
    fireEvent.click(control('Einzelschritt'))
    expect(screen.getByText('Lücke gelesen: A → A; B → C. Zustände: A, C.')).toBeInTheDocument()
    fireEvent.click(control('Einzelschritt'))
    expect(screen.getByText('Ja – ein Lauf endet im Ja-Zustand C: A → B → C.')).toBeInTheDocument()
  })

  it('„Selbst wählen“ waits for a choice; the chosen run ends in Ja', () => {
    severalBar(['pink', 'none'], 'choose')
    expect(view('Selbst wählen')).toBeInTheDocument()
    fireEvent.click(control('Einzelschritt'))
    const choice = screen.getByRole('group', { name: 'Wähle, wie der Lauf weitergeht' })
    expect(choice).toHaveTextContent('Bambus gelesen. Weiter mit A oder mit B?')
    // While the run waits for a choice, „Einzelschritt“ does nothing.
    expect(control('Einzelschritt')).toBeDisabled()
    fireEvent.click(within(choice).getByRole('button', { name: 'Weiter mit B' }))
    expect(screen.getByText('Bambus gelesen: A → B.')).toBeInTheDocument()
    fireEvent.click(control('Einzelschritt'))
    fireEvent.click(control('Einzelschritt'))
    expect(screen.getByText('Dieser Lauf endet im Ja-Zustand C – Ja! Lauf: A → B → C')).toBeInTheDocument()
  })

  it('several runs: „Lauf-Tabelle“ stays next to the view switch, not in the control row', () => {
    severalBar(['pink', 'none'], 'choose')
    const toggle = screen.getByRole('button', { name: 'Lauf-Tabelle' })
    expect(toggle.closest('.debugger-bar')).toBeNull()
    expect(toggle.closest('.runs-bar')).not.toBeNull()
  })

  it('the Lauf-Tabelle lists the tried runs and, in „Alle Läufe“, every run with the sets', () => {
    severalBar(['pink', 'none'], 'choose')
    const toggle = screen.getByRole('button', { name: 'Lauf-Tabelle' })
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText(/Noch kein Lauf probiert/)).toBeInTheDocument()
    expect(screen.getByText('Läufe probiert: 0 von 2')).toBeInTheDocument()
    fireEvent.click(control('Einzelschritt'))
    fireEvent.click(screen.getByRole('button', { name: 'Weiter mit A' }))
    fireEvent.click(control('Einzelschritt'))
    fireEvent.click(control('Einzelschritt'))
    expect(screen.getByText('Läufe probiert: 1 von 2')).toBeInTheDocument()
    const table = screen.getByRole('table')
    expect(within(table).getAllByRole('row')).toHaveLength(2)
    // Switching the view starts over and shows all runs up to the current step.
    fireEvent.click(screen.getByRole('button', { name: 'Alle Läufe' }))
    expect(view('Alle Läufe')).toBeInTheDocument()
    expect(screen.getByText('Alle 2 Läufe · bis Zeichen 0')).toBeInTheDocument()
    fireEvent.click(control('Einzelschritt'))
    fireEvent.click(control('Einzelschritt'))
    fireEvent.click(control('Einzelschritt'))
    const rows = within(screen.getByRole('table')).getAllByRole('row')
    expect(rows.map((r) => r.textContent)).toEqual([
      'LaufStart1. Bambus2. Lücke',
      '1AAA',
      '2ABC ✓',
      'ZuständeAA, BA, C',
    ])
    expect(rows[2]).toHaveClass('is-lit')
  })

  it('„Ganzer Lauf“ shows every run and set at once; „Selbst wählen“ has no whole run', () => {
    severalBar(['pink', 'none'])
    fireEvent.click(control('Lauf-Tabelle'))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Ganzer Lauf' }))
    const rows = within(screen.getByRole('table')).getAllByRole('row')
    expect(rows.map((r) => r.textContent)).toEqual([
      'LaufStart1. Bambus2. Lücke',
      '1AAA',
      '2ABC ✓',
      'ZuständeAA, BA, C',
    ])
    fireEvent.click(screen.getByRole('button', { name: 'Selbst wählen' }))
    expect(screen.queryByRole('checkbox', { name: 'Ganzer Lauf' })).toBeNull()
  })

  it('lists at most 16 runs and counts the rest', () => {
    // Two states, each going to both on Bambus: 32 runs after five bamboos.
    const doubling: Automaton = {
      kind: 'acceptor',
      startStateId: 'A',
      states: ['A', 'B'].map((id) => ({
        id,
        name: id,
        selectedSensors: ['blossomKind'],
        accepting: id === 'B',
      })),
      transitions: [
        rule('aa', 'A', 'A', 'pink'),
        rule('ab', 'A', 'B', 'pink'),
        rule('ba', 'B', 'A', 'pink'),
        rule('bb', 'B', 'B', 'pink'),
      ],
    }
    const program = createProgramEditorStore({
      ...initialProgramEditorState(context),
      history: createDocumentHistory({ automaton: doubling, layout: {} }),
    })
    const word: Word = ['pink', 'pink', 'pink', 'pink', 'pink']
    const simulation = createSimulationStore({
      world: () => wordWorld(word),
      automaton: () => doubling,
      acceptor: () => context,
    })
    render(<DebuggerPanel simulation={simulation} program={program} />)
    fireEvent.click(screen.getByRole('button', { name: 'Lauf-Tabelle' }))
    for (let i = 0; i < 5; i++) fireEvent.click(control('Einzelschritt'))
    expect(screen.getByText('Alle 32 Läufe · bis Zeichen 5')).toBeInTheDocument()
    expect(screen.getByText('… und 16 weitere Läufe')).toBeInTheDocument()
    // 16 runs, the heading and the row „Zustände“.
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(18)
  })
})
