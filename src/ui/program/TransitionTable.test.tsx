// One action per rule in the table (PD-011, ADR-037), read-only and locked programs (PD-034,
// ADR-096, ADR-101) and the program help (ADR-038).
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Automaton, EditLocks } from '../../core/types'
import { createDocumentHistory } from '../../state/document-history'
import { useProgramEditor, type ProgramEditorStoreApi } from '../../state/hooks'
import {
  createProgramEditorStore,
  currentAutomaton,
  initialProgramEditorState,
  programReport,
} from '../../state/program-editor'
import { AcceptorHelp, ProgramHelp } from './ProgramHelp'
import { programHelpSeen, resetProgramHelpSeen } from '../../state/program-help'
import { NEW_STATE } from './controls'
import { SelectionDetails } from './SelectionDetails'
import { TransitionTable } from './TransitionTable'
import { describeDiagnostic } from './labels'

const legacy: Automaton = {
  startStateId: 's1',
  states: [{ id: 's1', name: 'Start', selectedSensors: [] }],
  transitions: [{ id: 't1', from: 's1', to: 'STOP', conditions: {}, actions: ['move', 'turnLeft'] }],
}

function Table({ store }: { store: ProgramEditorStoreApi }) {
  const automaton = useProgramEditor(store, currentAutomaton)
  const report = useProgramEditor(store, programReport)
  return (
    <TransitionTable
      store={store}
      automaton={automaton}
      diagnostics={[...report.errors, ...report.warnings]}
      active={{ stateId: undefined, transitionId: undefined }}
    />
  )
}

/** The tile of action `n` in rule 1 of „Zustand 1“ (PD-050). */
const tile = (n: number, action: string) =>
  screen.getByRole('button', { name: `Aktion ${String(n)} von Regel 1 in „Zustand 1“: ${action}` })

describe('transition table: action sequences (PD-011)', () => {
  it('builds a sequence of actions in one rule and removes them again', () => {
    const store = createProgramEditorStore()
    render(<Table store={store} />)
    // Every new rule starts empty; its first action comes from „+ Aktion“ like every further one.
    expect(screen.getByText('keine Aktion')).toBeInTheDocument()
    const add = screen.getByRole('button', { name: 'Aktion für Regel 1 in „Zustand 1“' })
    // A dashed tile with „+“ and „Aktion“ at the end of the tiles (owner feedback 2026-11-28).
    expect(add).toHaveClass('action-tile')
    expect(add).toHaveTextContent('Aktion')
    fireEvent.click(add)
    fireEvent.click(screen.getByRole('button', { name: 'Links drehen' }))
    fireEvent.click(screen.getByRole('button', { name: 'Vorwärts' }))
    expect(currentAutomaton(store.getState()).transitions[0]?.actions).toEqual(['turnLeft', 'move'])
    expect(add).toHaveTextContent('Aktion')
    fireEvent.click(tile(2, 'Vorwärts'))
    fireEvent.click(screen.getByRole('button', { name: 'entfernen' }))
    fireEvent.click(tile(1, 'Links drehen'))
    fireEvent.click(screen.getByRole('button', { name: 'entfernen' }))
    expect(currentAutomaton(store.getState()).transitions[0]?.actions).toEqual([])
  })

  // Owner feedback after PD-049 (PD-050): the actions are symbol tiles; a chosen tile offers „nach
  // links“, „nach rechts“, „ändern“ and „entfernen“, each one click and one undo step.
  it('a tile is chosen with one tap and changed in place', () => {
    const store = createProgramEditorStore()
    store.getState().setActionAt('t1', 0, 'move')
    render(<Table store={store} />)
    const first = tile(1, 'Vorwärts')
    expect(first).toHaveAttribute('aria-pressed', 'false')
    expect(screen.queryByRole('group', { name: /Aktion\) von/ })).toBeNull()
    fireEvent.click(first)
    expect(first).toHaveAttribute('aria-pressed', 'true')
    const tools = screen.getByRole('group', { name: '„Vorwärts“ (1. Aktion) von Regel 1 in „Zustand 1“' })
    // A single action has nowhere to move.
    expect(within(tools).queryByRole('button', { name: /nach (links|rechts)/ })).toBeNull()
    fireEvent.click(within(tools).getByRole('button', { name: 'ändern' }))
    const choice = screen.getByRole('group', { name: 'Ändern in' })
    expect(within(choice).getByRole('button', { name: 'Vorwärts' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(within(choice).getByRole('button', { name: 'Links drehen' }))
    expect(currentAutomaton(store.getState()).transitions[0]?.actions).toEqual(['turnLeft'])
    expect(tile(1, 'Links drehen')).toHaveAttribute('aria-pressed', 'false')
  })

  it('#7 adds the same action several times with one tap each', () => {
    const store = createProgramEditorStore()
    store.getState().setActionAt('t1', 0, 'move')
    render(<Table store={store} />)
    const toggle = screen.getByRole('button', { name: 'Weitere Aktion für Regel 1 in „Zustand 1“' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    const palette = screen.getByRole('group', { name: 'Aktion anhängen an Regel 1 in „Zustand 1“' })
    const forward = within(palette).getByRole('button', { name: 'Vorwärts' })
    fireEvent.click(forward)
    fireEvent.click(forward)
    fireEvent.click(within(palette).getByRole('button', { name: 'Links drehen' }))
    expect(currentAutomaton(store.getState()).transitions[0]?.actions).toEqual([
      'move',
      'move',
      'move',
      'turnLeft',
    ])
    expect(tile(4, 'Links drehen')).toBeInTheDocument()
    // The palette stays open for the next tap until „Fertig“.
    fireEvent.click(within(palette).getByRole('button', { name: 'Fertig' }))
    expect(screen.queryByRole('group', { name: /Aktion anhängen an/ })).toBeNull()
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
  })

  it('one click moves the chosen action left or right or removes it; the ends have no arrow outwards', () => {
    const store = createProgramEditorStore()
    const id = currentAutomaton(store.getState()).transitions[0]?.id ?? ''
    for (const [i, action] of (['move', 'turnLeft', 'turnRight'] as const).entries())
      store.getState().setActionAt(id, i, action)
    render(<Table store={store} />)
    const actions = () => currentAutomaton(store.getState()).transitions[0]?.actions
    fireEvent.click(tile(3, 'Rechts drehen'))
    expect(screen.queryByRole('button', { name: /nach rechts/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /nach links/ }))
    expect(actions()).toEqual(['move', 'turnRight', 'turnLeft'])
    // The choice follows the moved action, so „nach links“ can be pressed again.
    expect(tile(2, 'Rechts drehen')).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: /nach links/ }))
    expect(actions()).toEqual(['turnRight', 'move', 'turnLeft'])
    expect(screen.queryByRole('button', { name: /nach links/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /nach rechts/ }))
    expect(actions()).toEqual(['move', 'turnRight', 'turnLeft'])
    fireEvent.click(tile(1, 'Vorwärts'))
    fireEvent.click(screen.getByRole('button', { name: 'entfernen' }))
    expect(actions()).toEqual(['turnRight', 'turnLeft'])
    // One undo step per click.
    act(() => {
      store.getState().undo()
    })
    expect(actions()).toEqual(['move', 'turnRight', 'turnLeft'])
  })

  it('shows the actions and the „+ Aktion“ tile from left to right, all in one row with the next state', () => {
    const store = createProgramEditorStore()
    const id = currentAutomaton(store.getState()).transitions[0]?.id ?? ''
    store.getState().setActionAt(id, 0, 'move')
    store.getState().setActionAt(id, 1, 'turnLeft')
    const { container } = render(<Table store={store} />)
    const list = container.querySelector('ol.action-tiles')
    expect(list?.querySelectorAll('li')).toHaveLength(2)
    expect(list?.textContent).toBe('VorwärtsLinks')
    const row = container.querySelector<HTMLElement>(`tr[data-rule-id="${id}"]`)
    const target = screen.getByLabelText('Folgezustand für Regel 1 in „Zustand 1“')
    expect(row?.contains(target)).toBe(true)
    expect(target.closest('td')).toHaveClass('target-cell')
    // One table row per rule (owner feedback 2026-11-28): „+ Aktion“ sits in the actions cell.
    const add = screen.getByRole('button', { name: 'Weitere Aktion für Regel 1 in „Zustand 1“' })
    expect(add.closest('td')).toHaveClass('actions-cell')
    expect(row?.contains(add)).toBe(true)
    expect(container.querySelectorAll('tbody tr')).toHaveLength(1)
  })

  it('on phones shows each rule in two lines, the next state in a second row (PD-053)', () => {
    // jsdom has no matchMedia; this stand-in matches only the phone query of the table.
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(max-width: 600px)',
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }))
    try {
      const store = createProgramEditorStore()
      const id = currentAutomaton(store.getState()).transitions[0]?.id ?? ''
      const { container } = render(<Table store={store} />)
      const rows = container.querySelectorAll('tbody tr')
      expect(rows).toHaveLength(2)
      const ruleRow = container.querySelector<HTMLElement>(`tr[data-rule-id="${id}"]`)
      const target = screen.getByLabelText('Folgezustand für Regel 1 in „Zustand 1“')
      expect(ruleRow?.contains(target)).toBe(false)
      expect(rows[1]?.contains(target)).toBe(true)
      expect(rows[1]).toHaveTextContent('weiter mit')
      // The single cell of the second row spans every column of the header.
      const columns = container.querySelectorAll('thead th').length
      expect(target.closest('td')?.colSpan).toBe(columns)
      expect(screen.queryByRole('columnheader', { name: 'Folgezustand' })).toBeNull()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('#7 the details panel of the graph appends equal actions the same way', () => {
    const store = createProgramEditorStore()
    const id = currentAutomaton(store.getState()).transitions[0]?.id ?? ''
    function Details() {
      const automaton = useProgramEditor(store, currentAutomaton)
      return <SelectionDetails store={store} automaton={automaton} selection={{ kind: 'transition', id }} />
    }
    store.getState().setActionAt(id, 0, 'turnRight')
    render(<Details />)
    fireEvent.click(screen.getByRole('button', { name: 'Weitere Aktion für Regel 1 in „Zustand 1“' }))
    const turn = screen.getByRole('button', { name: 'Rechts drehen' })
    fireEvent.click(turn)
    fireEvent.click(turn)
    expect(currentAutomaton(store.getState()).transitions[0]?.actions).toEqual([
      'turnRight',
      'turnRight',
      'turnRight',
    ])
    expect(screen.getByText('Rechts drehen angehängt. Jetzt 3 Aktionen.')).toBeInTheDocument()
    // One undo step per tap.
    act(() => {
      store.getState().undo()
    })
    expect(currentAutomaton(store.getState()).transitions[0]?.actions).toEqual(['turnRight', 'turnRight'])
  })

  it('#7 the add buttons disappear when the level limit is reached', () => {
    const store = createProgramEditorStore({
      ...initialProgramEditorState(),
      rules: { maxActionsPerRule: 2 },
    })
    store.getState().setActionAt('t1', 0, 'move')
    render(<Table store={store} />)
    fireEvent.click(screen.getByRole('button', { name: 'Weitere Aktion für Regel 1 in „Zustand 1“' }))
    fireEvent.click(screen.getByRole('button', { name: 'Vorwärts' }))
    expect(currentAutomaton(store.getState()).transitions[0]?.actions).toEqual(['move', 'move'])
    expect(screen.queryByRole('button', { name: /^Weitere Aktion für/ })).toBeNull()
  })

  it('offers one action where the level allows one, and splits longer rules on click', () => {
    const store = createProgramEditorStore({
      history: createDocumentHistory({ automaton: legacy, layout: {} }),
      selection: undefined,
      rejection: undefined,
      rules: { maxActionsPerRule: 1 },
    })
    render(<Table store={store} />)
    expect(screen.queryByLabelText(/Weitere Aktion für/)).toBeNull()
    expect(screen.getAllByText(/Diese Regel hat 2 Aktionen/).length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('button', { name: 'Regel 1 in „Start“ in Einzelschritte aufteilen' }))
    const split = currentAutomaton(store.getState())
    expect(split.transitions.map((t) => t.actions)).toEqual([['move'], ['turnLeft']])
    expect(screen.getByRole('textbox', { name: 'Name von „Start · Schritt 2“' })).toBeVisible()
    expect(programReport(store.getState()).errors).toEqual([])
  })
})

describe('transition table: tester feedback (ADR-045)', () => {
  it('offers only the sensors introduced so far, and none at all before the first one', () => {
    const none = createProgramEditorStore({ ...initialProgramEditorState(), availableSensors: [] })
    const { unmount } = render(<Table store={none} />)
    expect(screen.queryByRole('group', { name: 'Aktive Sensoren von „Zustand 1“' })).toBeNull()
    unmount()
    const one = createProgramEditorStore({ ...initialProgramEditorState(), availableSensors: ['rockFront'] })
    render(<Table store={one} />)
    const picker = screen.getByRole('group', { name: 'Aktive Sensoren von „Zustand 1“' })
    expect(picker.querySelectorAll('input')).toHaveLength(1)
    expect(screen.getByRole('checkbox', { name: 'Felsen vorne' })).toBeInTheDocument()
  })

  it('"+ Neuer Zustand" in the target creates a state and leads there, one undo step', () => {
    const store = createProgramEditorStore()
    store.getState().addTransition('s1')
    render(<Table store={store} />)
    fireEvent.change(screen.getByLabelText('Folgezustand für Regel 1 in „Zustand 1“'), {
      target: { value: NEW_STATE },
    })
    const a = currentAutomaton(store.getState())
    expect(a.states.map((s) => s.name)).toEqual(['Zustand 1', 'Zustand 2'])
    expect(a.transitions[0]?.to).toBe(a.states[1]?.id)
    store.getState().undo()
    expect(currentAutomaton(store.getState()).states).toHaveLength(1)
  })

  it('#18 the missing-rule warning of an older file names the case in words, short', () => {
    // The editor never leaves a case open (PD-046); an older file may.
    const automaton: Automaton = {
      startStateId: 's1',
      states: [{ id: 's1', name: 'Zustand 1', selectedSensors: ['rockFront'] }],
      transitions: [{ id: 't1', from: 's1', to: 'STOP', conditions: { rockFront: true }, actions: [] }],
    }
    const store = createProgramEditorStore({
      ...initialProgramEditorState(),
      history: createDocumentHistory({ automaton, layout: {} }),
    })
    render(<Table store={store} />)
    // The rule covers „Felsen vorne: ja“; „nein“ is missing, and „+ Regel“ fills it.
    expect(
      screen.getByText(
        'Was soll der Panda in „Zustand 1“ tun bei „Felsen vorne: nein“? Dafür fehlt eine Regel.',
      ),
    ).toBeVisible()
    expect(screen.queryByText(/Kombination/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Regel zu „Zustand 1“ hinzufügen' }))
    expect(currentAutomaton(store.getState()).transitions.map((t) => t.conditions)).toEqual([
      { rockFront: true },
      { rockFront: false },
    ])
    expect(screen.queryByRole('button', { name: 'Regel zu „Zustand 1“ hinzufügen' })).toBeNull()
  })

  it('#18 counts further missing cases and names a state without any rule', () => {
    const automaton: Automaton = {
      startStateId: 's1',
      states: [
        { id: 's1', name: 'Suchen', selectedSensors: ['rockFront', 'onBlossom'] },
        { id: 's2', name: 'Leer', selectedSensors: ['rockLeft'] },
      ],
      transitions: [
        { id: 't1', from: 's1', to: 's2', conditions: { rockFront: true, onBlossom: true }, actions: [] },
      ],
    }
    const { warnings } = programReport(
      createProgramEditorStore({
        ...initialProgramEditorState(),
        history: createDocumentHistory({ automaton, layout: {} }),
      }).getState(),
    )
    const texts = warnings
      .filter((w) => w.code === 'INCOMPLETE_COVERAGE')
      .map((w) => describeDiagnostic(automaton, w))
    expect(texts).toEqual([
      {
        title: 'Eine Regel fehlt',
        detail:
          'Was soll der Panda in „Suchen“ tun bei „Auf Bambus: nein“? Dafür fehlt eine Regel – und für einen weiteren Fall.',
      },
      { title: 'Eine Regel fehlt', detail: '„Leer“ braucht noch eine Regel.' },
    ])
  })

  it('a state without rules (an older file) only says so', () => {
    const automaton: Automaton = {
      startStateId: 's1',
      states: [{ id: 's1', name: 'Zustand 1', selectedSensors: [] }],
      transitions: [],
    }
    const store = createProgramEditorStore({
      ...initialProgramEditorState(),
      history: createDocumentHistory({ automaton, layout: {} }),
    })
    render(<Table store={store} />)
    expect(screen.getByText('Noch keine Regel.')).toBeVisible()
    expect(screen.queryByText(/Warnung/)).toBeNull()
  })
})

/** Two states: „Entlang“ follows the wall, „Hindurch“ steps forward and stops. */
const given: Automaton = {
  startStateId: 's1',
  states: [
    { id: 's1', name: 'Entlang', selectedSensors: ['rockLeft'] },
    { id: 's2', name: 'Hindurch', selectedSensors: [] },
  ],
  transitions: [
    { id: 't1', from: 's1', to: 's1', conditions: { rockLeft: true }, actions: ['move'] },
    { id: 't2', from: 's1', to: 's2', conditions: { rockLeft: false }, actions: ['turnLeft'] },
    { id: 't3', from: 's2', to: 'STOP', conditions: {}, actions: ['move'] },
  ],
}

function storeWith(extra: { readOnly?: boolean; locks?: EditLocks; offerSplit?: false }, automaton = given) {
  const { locks, ...flags } = extra
  return createProgramEditorStore({
    ...initialProgramEditorState(),
    history: createDocumentHistory({ automaton, layout: {} }),
    ...flags,
    ...(extra.readOnly === true ? {} : { start: { automaton, ...(locks === undefined ? {} : { locks }) } }),
  })
}

const section = (container: HTMLElement, stateId: string): HTMLElement => {
  const element = container.querySelector<HTMLElement>(`[data-state-id="${stateId}"]`)
  if (element === null) throw new Error(`no section for ${stateId}`)
  return element
}

const controls = (element: HTMLElement) => element.querySelectorAll('input, select, textarea, button')

describe('transition table: read-only and locked programs (PD-034, ADR-096)', () => {
  it('a read-only program renders text in the same layout, without any control', () => {
    const { container } = render(<Table store={storeWith({ readOnly: true })} />)
    expect(controls(container)).toHaveLength(0)
    expect(container.querySelectorAll('table.rules-table')).toHaveLength(2)
    expect(section(container, 's1').querySelector('.state-name-text')).toHaveTextContent('Entlang')
    expect(screen.getByText('Sensoren: Felsen links')).toBeVisible()
    // Each rule is one sentence for screen readers; read-only cells need no lock mark.
    expect(
      screen.getByText(
        'Regel 2 von „Entlang“: wenn Felsen links nein, dann Links drehen, weiter mit „Hindurch“',
      ),
    ).toBeInTheDocument()
    expect(screen.getByText('Regel 1 von „Hindurch“: immer Vorwärts, weiter mit „Stopp“')).toBeInTheDocument()
    expect(screen.queryByText('gesperrt')).toBeNull()
  })

  it('a read-only program still marks the active state and the rule just used', () => {
    const store = storeWith({ readOnly: true })
    const { container } = render(
      <TransitionTable
        store={store}
        automaton={given}
        diagnostics={[]}
        active={{ stateId: 's1', transitionId: 't2' }}
      />,
    )
    expect(section(container, 's1')).toHaveClass('is-active')
    expect(container.querySelector('tr[data-rule-id="t2"]')).toHaveClass('is-last-rule')
    expect(screen.getByText('zuletzt ausgeführt')).toBeVisible()
  })

  it('a failed step marks its own rule and the action that did not work, not the last rule (PD-049)', () => {
    const store = storeWith({})
    const { container } = render(
      <TransitionTable
        store={store}
        automaton={given}
        diagnostics={[]}
        active={{ stateId: 's1', transitionId: 't1', failed: { transitionId: 't1', actionIndex: 0 } }}
      />,
    )
    const row = container.querySelector('tr[data-rule-id="t1"]')
    expect(row).toHaveClass('is-failed-rule')
    expect(row).not.toHaveClass('is-last-rule')
    expect(screen.getByText('hier ging es schief')).toBeVisible()
    expect(screen.queryByText('zuletzt ausgeführt')).toBeNull()
    expect(
      within(row as HTMLElement)
        .getByText('ging nicht')
        .closest('li'),
    ).toHaveClass('is-failed-action')
  })

  it('a failed step names step, rule and action in its message (PD-049)', () => {
    const text = describeDiagnostic(given, {
      code: 'BLOCKED_BY_ROCK',
      severity: 'error',
      target: { kind: 'transition', id: 't3' },
      params: { x: 3, y: 1, step: 3, stateId: 's2', transitionId: 't3', actionIndex: 0 },
    })
    expect(text.detail).toBe(
      'Schritt 3, Regel 1 in „Hindurch“, 1. Aktion „Vorwärts“: Der Panda kann nicht vorwärts gehen, auf Feld (3 | 1) liegt ein Felsen.',
    )
  })

  it('a locked state says „gesperrt“ and offers no control but its name', () => {
    const { container } = render(<Table store={storeWith({ locks: { lockedStates: ['s1'] } })} />)
    const locked = section(container, 's1')
    expect(within(locked).getByText('gesperrt')).toBeVisible()
    expect(locked.querySelectorAll('select')).toHaveLength(0)
    expect(within(locked).queryByRole('checkbox')).toBeNull()
    expect(within(locked).queryByRole('button', { name: /löschen|hinzufügen/ })).toBeNull()
    // Renaming is always allowed (ADR-096); the rules are folded on phones until expanded.
    expect(within(locked).getByRole('textbox', { name: 'Name von „Entlang“' })).toBeInTheDocument()
    const toggle = within(locked).getByRole('button', { name: 'Regeln zeigen' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(locked).toHaveClass('is-collapsed')
    fireEvent.click(toggle)
    expect(within(locked).getByRole('button', { name: 'Regeln verbergen' })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    expect(
      within(locked).getByText(
        'Regel 2 von „Entlang“: wenn Felsen links nein, dann Links drehen, weiter mit „Hindurch“, gesperrt',
      ),
    ).toBeInTheDocument()
    const free = section(container, 's2')
    expect(within(free).queryByText('gesperrt')).toBeNull()
    expect(free.querySelectorAll('select').length).toBeGreaterThan(0)
    // Every case of „Hindurch“ has its rule (PD-046): there is nothing to add.
    expect(within(free).queryByRole('button', { name: 'Regel zu „Hindurch“ hinzufügen' })).toBeNull()
  })

  it('only the allowed kinds of change keep their control', () => {
    const { container } = render(<Table store={storeWith({ locks: { editable: ['actions'] } })} />)
    expect(
      screen.getByRole('button', { name: 'Aktion 1 von Regel 2 in „Entlang“: Links drehen' }),
    ).toBeVisible()
    expect(screen.queryByLabelText('Felsen links für Regel 2 in „Entlang“')).toBeNull()
    expect(screen.queryByLabelText('Folgezustand für Regel 2 in „Entlang“')).toBeNull()
    expect(screen.queryByRole('button', { name: /hinzufügen|löschen/ })).toBeNull()
    expect(screen.queryByRole('checkbox')).toBeNull()
    expect(screen.queryByRole('radio')).toBeNull()
    // Locked cells are text with a lock icon and „gesperrt“ for screen readers.
    const row = container.querySelector<HTMLElement>('tr[data-rule-id="t2"]')
    if (row === null) throw new Error('no row t2')
    expect(within(row).getByText('nein')).toBeVisible()
    expect(within(row).getByText('Hindurch')).toBeVisible()
    expect(within(row).getAllByText('gesperrt').length).toBeGreaterThanOrEqual(2)
  })

  it('shows „geändert“ on a rule once it differs from the start program, and not before', () => {
    // „egal“ takes over the case of rule 2, which disappears (PD-046): that needs `removeRules`.
    const store = storeWith({ locks: { editable: ['conditions', 'removeRules'] } })
    const { container } = render(<Table store={store} />)
    expect(screen.queryByText('geändert')).toBeNull()
    fireEvent.change(screen.getByLabelText('Felsen links für Regel 1 in „Entlang“'), {
      target: { value: 'any' },
    })
    const row = container.querySelector<HTMLElement>('tr[data-rule-id="t1"]')
    if (row === null) throw new Error('no row t1')
    expect(within(row).getByText('geändert')).toBeVisible()
    expect(container.querySelector('tr[data-rule-id="t2"]')).toBeNull()
    act(() => {
      store.getState().undo()
    })
    expect(screen.queryByText('geändert')).toBeNull()
  })

  it('offerSplit: false hides „In Einzelschritte aufteilen“ but keeps the hint (ADR-101)', () => {
    const store = createProgramEditorStore({
      ...initialProgramEditorState(),
      history: createDocumentHistory({ automaton: legacy, layout: {} }),
      rules: { maxActionsPerRule: 1 },
      offerSplit: false,
    })
    render(<Table store={store} />)
    expect(screen.getAllByText(/Diese Regel hat 2 Aktionen/).length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: /in Einzelschritte aufteilen/ })).toBeNull()
  })

  it('without flags every control is there, without lock or change marks', () => {
    const { container } = render(
      <Table
        store={createProgramEditorStore({
          ...initialProgramEditorState(),
          history: createDocumentHistory({ automaton: given, layout: {} }),
        })}
      />,
    )
    // Per rule: one select per condition and the target, a tile per action (PD-050); „+ weitere
    // Aktion“ is a button.
    expect(container.querySelectorAll('select').length).toBe(5)
    expect(container.querySelectorAll('button.action-tile[data-tile]').length).toBe(3)
    expect(screen.getAllByRole('button', { name: /^Weitere Aktion für/ })).toHaveLength(3)
    expect(screen.queryByText('gesperrt')).toBeNull()
    expect(screen.queryByText('geändert')).toBeNull()
    expect(screen.queryByRole('button', { name: /Regeln (zeigen|verbergen)/ })).toBeNull()
  })

  it('the details panel of the graph shows a read-only rule as text', () => {
    const store = storeWith({ readOnly: true })
    const { container } = render(
      <SelectionDetails store={store} automaton={given} selection={{ kind: 'transition', id: 't2' }} />,
    )
    expect(screen.getByRole('heading', { name: 'Regel 2, von „Entlang“' })).toBeVisible()
    expect(screen.getByText('Links drehen')).toBeVisible()
    // Only „Auswahl aufheben“: selecting stays possible in a read-only program.
    expect([...controls(container)].map((c) => c.getAttribute('aria-label'))).toEqual(['Auswahl aufheben'])
  })
})

describe('program help', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('opens while there is no rule and explains states, rules and the table steps', () => {
    const { container } = render(<ProgramHelp view="table" openAtStart />)
    expect(container.querySelector('details')).toHaveAttribute('open')
    expect(screen.getByText('Hilfe: So baust du ein Programm')).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Zustand – was macht der Panda gerade?' })).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Regel – wenn …, dann …' })).toBeVisible()
    expect(screen.getByText(/Jede Regel macht nur eine Aktion/)).toBeVisible()
    expect(screen.getAllByRole('listitem')).toHaveLength(6)
  })

  it('stays folded once rules exist and shows the graph steps in the graph', () => {
    const { container } = render(<ProgramHelp view="graph" openAtStart={false} />)
    expect(container.querySelector('details')).not.toHaveAttribute('open')
    expect(screen.getByText(/Ziehe vom Punkt am Rand eines Zustands/)).toBeInTheDocument()
  })

  it('opens by itself only the first time and closes with the X (ADR-044)', () => {
    const first = render(<ProgramHelp view="table" openAtStart />)
    expect(first.container.querySelector('details')).toHaveAttribute('open')
    fireEvent.click(screen.getByRole('button', { name: 'Hilfe zuklappen' }))
    expect(first.container.querySelector('details')).not.toHaveAttribute('open')
    first.unmount()
    expect(programHelpSeen('program')).toBe(true)
    const again = render(<ProgramHelp view="table" openAtStart />)
    expect(again.container.querySelector('details')).not.toHaveAttribute('open')
    again.unmount()
    // The acceptor help is new content: it opens once on its own as well.
    const acceptor = render(<AcceptorHelp view="table" stage="explicit" openAtStart />)
    expect(acceptor.container.querySelector('details')).toHaveAttribute('open')
    acceptor.unmount()
    resetProgramHelpSeen()
    expect(programHelpSeen('program') || programHelpSeen('acceptor')).toBe(false)
  })
})

describe('transition table: start state and deleting states', () => {
  it('the start radio moves the start; the first state is no longer the start', () => {
    const store = storeWith({}, { ...given, startStateId: 's1' })
    const { container } = render(<Table store={store} />)
    const radios = screen.getAllByRole('radio', { name: 'Startzustand' })
    expect(radios.map((r) => (r as HTMLInputElement).checked)).toEqual([true, false])
    fireEvent.click(within(section(container, 's2')).getByRole('radio', { name: 'Startzustand' }))
    expect(currentAutomaton(store.getState()).startStateId).toBe('s2')
    expect(
      screen.getAllByRole('radio', { name: 'Startzustand' }).map((r) => (r as HTMLInputElement).checked),
    ).toEqual([false, true])
    // The start program began elsewhere: the new start says „geändert“.
    expect(within(section(container, 's2')).getByText('geändert')).toBeVisible()
  })

  it('ADR-096 where targets are locked the start is a badge with a lock, not a radio', () => {
    const { container } = render(<Table store={storeWith({ locks: { editable: ['actions'] } })} />)
    expect(screen.queryByRole('radio')).toBeNull()
    const start = within(section(container, 's1')).getByText('Startzustand')
    expect(within(start).getByText('gesperrt')).toBeInTheDocument()
    expect(within(section(container, 's2')).queryByText('Startzustand')).toBeNull()
  })

  it('deletes a state with its rules and the rules leading to it', () => {
    const store = storeWith({})
    render(<Table store={store} />)
    fireEvent.click(screen.getByRole('button', { name: '„Hindurch“ löschen' }))
    const a = currentAutomaton(store.getState())
    expect(a.states.map((s) => s.name)).toEqual(['Entlang'])
    expect(a.transitions.some((x) => x.to === 's2' || x.from === 's2')).toBe(false)
  })
})

describe('transition table: the rule just used stays in view (ADR-038)', () => {
  /** jsdom has no layout: the scrolling column and the row report the boxes a browser would. */
  function layout(column: HTMLElement, row: HTMLElement, rowTop: number, scrollHeight = 1000) {
    Object.defineProperty(column, 'scrollHeight', { configurable: true, value: scrollHeight })
    Object.defineProperty(column, 'clientHeight', { configurable: true, value: 200 })
    column.getBoundingClientRect = () => ({ top: 100, bottom: 300 }) as DOMRect
    row.getBoundingClientRect = () => ({ top: rowTop, bottom: rowTop + 40 }) as DOMRect
  }

  const store = storeWith({ readOnly: true })
  /** The table inside the scrolling program column of a wide screen. */
  const column = (transitionId: string | undefined) => (
    <div className="sandbox-program">
      <TransitionTable
        store={store}
        automaton={given}
        diagnostics={[]}
        active={{ stateId: 's1', transitionId }}
      />
    </div>
  )

  function elements(container: HTMLElement, ...ruleIds: string[]) {
    const scroller = container.querySelector<HTMLElement>('.sandbox-program')
    const rows = ruleIds.map((id) => container.querySelector<HTMLElement>(`tr[data-rule-id="${id}"]`))
    if (scroller === null || rows.some((r) => r === null)) throw new Error('no layout')
    return { scroller, rows: rows as HTMLElement[] }
  }

  it('scrolls the program column down to a rule below it and up to a rule above it', () => {
    const { container, rerender } = render(column(undefined))
    const { scroller, rows } = elements(container, 't3', 't1')
    const [below, above] = rows
    if (below === undefined || above === undefined) throw new Error('no rows')
    layout(scroller, below, 500)
    layout(scroller, above, 20)
    scroller.scrollTop = 400
    rerender(column('t3'))
    // 540 - 300 + 8 more, so the row ends just inside the column.
    expect(scroller.scrollTop).toBe(648)
    rerender(column('t1'))
    expect(scroller.scrollTop).toBe(560)
  })

  it('leaves a rule that is already visible, and a column that does not scroll, alone', () => {
    const { container, rerender } = render(column(undefined))
    const { scroller, rows } = elements(container, 't2', 't1')
    const [visible, far] = rows
    if (visible === undefined || far === undefined) throw new Error('no rows')
    layout(scroller, visible, 150)
    scroller.scrollTop = 30
    rerender(column('t2'))
    expect(scroller.scrollTop).toBe(30)
    layout(scroller, far, 900, 200)
    rerender(column('t1'))
    expect(scroller.scrollTop).toBe(30)
  })
})
