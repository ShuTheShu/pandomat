// Acceptor table (PD-012, concept §5.6) in its three views (PD-076) and the details panel of the
// acceptor graph; „Mit Falle“ and „Ohne Falle“; read-only and locked programs (PD-034, ADR-096):
// text instead of controls, „gesperrt“ and „geändert“.
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { AcceptorContext } from '../../core/acceptor'
import type { AcceptorTrap, Automaton, EditLocks } from '../../core/types'
import { acceptorView, type RuleView } from '../../state/rule-views'
import { createDocumentHistory } from '../../state/document-history'
import { useProgramEditor, type ProgramEditorStoreApi } from '../../state/hooks'
import {
  createProgramEditorStore,
  currentAutomaton,
  initialProgramEditorState,
} from '../../state/program-editor'
import { AcceptorDetails, AcceptorTable } from './AcceptorTable'
import type { ActiveMarks } from './TransitionTable'

const context: AcceptorContext = { alphabet: ['none', 'pink'], trap: 'required' }

/** „A“ waits for a blossom, „B“ says Ja; „B“ has no rule for a blossom yet. */
const given: Automaton = {
  kind: 'acceptor',
  startStateId: 's1',
  states: [
    { id: 's1', name: 'A', selectedSensors: ['blossomKind'], accepting: false },
    { id: 's2', name: 'B', selectedSensors: ['blossomKind'], accepting: true },
  ],
  transitions: [
    { id: 't1', from: 's1', to: 's1', conditions: { blossomKind: 'none' }, actions: ['move'] },
    { id: 't2', from: 's1', to: 's2', conditions: { blossomKind: 'pink' }, actions: ['move'] },
    { id: 't3', from: 's2', to: 's2', conditions: { blossomKind: 'none' }, actions: ['move'] },
  ],
}

function storeWith(extra: { readOnly?: boolean; locks?: EditLocks }) {
  const { locks, ...flags } = extra
  return createProgramEditorStore({
    ...initialProgramEditorState(context),
    history: createDocumentHistory({ automaton: given, layout: {} }),
    ...flags,
    ...(extra.readOnly === true
      ? {}
      : { start: { automaton: given, ...(locks === undefined ? {} : { locks }) } }),
  })
}

function Table({ store }: { store: ProgramEditorStoreApi }) {
  const automaton = useProgramEditor(store, currentAutomaton)
  return (
    <AcceptorTable
      store={store}
      automaton={automaton}
      context={context}
      view={acceptorView(context, 'short')}
      active={{ stateId: 's1', transitionId: undefined }}
    />
  )
}

const card = (container: HTMLElement, stateId: string): HTMLElement => {
  const element = container.querySelector<HTMLElement>(`[data-state-id="${stateId}"]`)
  if (element === null) throw new Error(`no card for ${stateId}`)
  return element
}

describe('acceptor table: read-only and locked programs (PD-034, ADR-096)', () => {
  it('a read-only acceptor is text with a name per cell, without controls or a trap button', () => {
    const { container } = render(<Table store={storeWith({ readOnly: true })} />)
    expect(container.querySelectorAll('input, select, textarea, button')).toHaveLength(0)
    expect(screen.getByText('Bei „Bambus“ in „A“: weiter mit B')).toBeInTheDocument()
    expect(screen.getByText('Am Wortende in „B“: Ende: Ja')).toBeInTheDocument()
    expect(screen.queryByText('gesperrt')).toBeNull()
    expect(screen.queryByText(/Eine Falle/)).toBeNull()
    // The active state stays marked during a run.
    expect(card(container, 's1')).toHaveClass('is-active')
  })

  it('a locked kind is text with „gesperrt“, an allowed kind keeps its control', () => {
    const { container } = render(<Table store={storeWith({ locks: { editable: ['accepting'] } })} />)
    expect(screen.getByLabelText('Am Wortende in „A“')).toHaveValue('no')
    expect(screen.queryByLabelText('Bei „Bambus“ in „A“')).toBeNull()
    expect(screen.getByText('Bei „Bambus“ in „A“: weiter mit B, gesperrt')).toBeInTheDocument()
    // No new states or rules: the open cell stays open and „Fangzustand ergänzen“ is not offered.
    expect(
      within(card(container, 's2')).getByText('Bei „Bambus“ in „B“: – fehlt noch, gesperrt'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Fangzustand ergänzen' })).toBeNull()
    expect(screen.queryByRole('button', { name: /löschen/ })).toBeNull()
  })

  it('a locked state says „gesperrt“; another state stays editable and gets „geändert“', () => {
    const store = storeWith({ locks: { lockedStates: ['s1'] } })
    const { container } = render(<Table store={store} />)
    const locked = card(container, 's1')
    expect(within(locked).getByText('gesperrt')).toBeVisible()
    expect(locked.querySelectorAll('select')).toHaveLength(0)
    const free = card(container, 's2')
    expect(within(free).queryByText('geändert')).toBeNull()
    fireEvent.change(within(free).getByLabelText('Bei „Bambus“ in „B“'), { target: { value: 's1' } })
    expect(currentAutomaton(store.getState()).transitions).toHaveLength(4)
    expect(within(free).getAllByText('geändert').length).toBeGreaterThan(0)
    expect(within(locked).queryByText('geändert')).toBeNull()
  })
})

/** An editable acceptor under the level rule `trap` (no start program, no locks). */
function editable(trap: AcceptorTrap, automaton: Automaton = given) {
  const ctx: AcceptorContext = { alphabet: ['none', 'pink'], trap }
  return {
    ctx,
    store: createProgramEditorStore({
      ...initialProgramEditorState(ctx),
      history: createDocumentHistory({ automaton, layout: {} }),
    }),
  }
}

const NO_MARKS: ActiveMarks = { stateId: undefined, transitionId: undefined }

function TableOf({
  store,
  ctx,
  layout = 'short',
  active = NO_MARKS,
}: {
  store: ProgramEditorStoreApi
  ctx: AcceptorContext
  layout?: RuleView
  active?: ActiveMarks
}) {
  const automaton = useProgramEditor(store, currentAutomaton)
  return (
    <AcceptorTable
      store={store}
      automaton={automaton}
      context={ctx}
      view={acceptorView(ctx, layout)}
      active={active}
    />
  )
}

const options = (select: HTMLElement) => [...select.querySelectorAll('option')].map((o) => o.textContent)
const automatonOf = (store: ProgramEditorStoreApi) => currentAutomaton(store.getState())
const ruleOf = (store: ProgramEditorStoreApi, from: string, symbol: string) =>
  automatonOf(store).transitions.find((x) => x.from === from && x.conditions.blossomKind === symbol)

describe('acceptor table: editing (PD-012, concept §5.6)', () => {
  it('a cell sets the next state, clears it or leads to a new state', () => {
    const { store, ctx } = editable('required')
    render(<TableOf store={store} ctx={ctx} />)
    const missing = screen.getByLabelText('Bei „Bambus“ in „B“')
    expect(missing).toHaveValue('')
    expect(missing).toHaveClass('is-empty')
    expect(options(missing)).toEqual(['– fehlt noch', 'weiter mit A', 'weiter mit B', '+ Neuer Zustand'])
    fireEvent.change(missing, { target: { value: 's1' } })
    expect(ruleOf(store, 's2', 'pink')?.to).toBe('s1')
    fireEvent.change(screen.getByLabelText('Bei „Lücke“ in „A“'), { target: { value: '' } })
    expect(ruleOf(store, 's1', 'none')).toBeUndefined()
    fireEvent.change(screen.getByLabelText('Bei „Lücke“ in „A“'), { target: { value: '__new_state__' } })
    expect(automatonOf(store).states.map((s) => s.name)).toEqual(['A', 'B', 'Zustand 3'])
    expect(ruleOf(store, 's1', 'none')?.to).toBe('s3')
    // The step-by-step guide of the conversions points at the cells (PD-079).
    expect(missing).toHaveAttribute('data-guide', 'symbolTarget-1-pink')
    expect(screen.getByLabelText('Am Wortende in „A“')).toHaveAttribute('data-guide', 'endOfWord-0')
  })

  it('„Kurz“ lists the rules bamboo first, then the gap and the end of the word, like every view', () => {
    const { store, ctx } = editable('required')
    const { container } = render(<TableOf store={store} ctx={ctx} />)
    const labels = [...card(container, 's1').querySelectorAll('.acceptor-rule-label')].map(
      (l) => l.textContent,
    )
    expect(labels).toEqual(['bei Bambus', 'bei Lücke', 'bei Wortende'])
    // „Vorwärts“ happens by itself and is not written in „Kurz“.
    expect(screen.queryByText('Vorwärts')).toBeNull()
  })

  it('„Mit Falle“: the end of the word is „Ja“, „Nein“ or still open (PD-076)', () => {
    const { store, ctx } = editable('required')
    render(<TableOf store={store} ctx={ctx} />)
    const end = screen.getByLabelText('Am Wortende in „A“')
    expect(options(end)).toEqual(['? noch offen', 'Ende: Ja', 'Ende: Nein'])
    fireEvent.change(end, { target: { value: 'yes' } })
    expect(automatonOf(store).states[0]?.accepting).toBe(true)
    fireEvent.change(end, { target: { value: 'open' } })
    expect(automatonOf(store).states[0]?.accepting).toBeUndefined()
    fireEvent.change(end, { target: { value: 'no' } })
    expect(automatonOf(store).states[0]?.accepting).toBe(false)
  })

  it('„Ohne Falle“: an open end of the word already says „Nein“; there is no Ja-state switch', () => {
    const open: Automaton = {
      ...given,
      states: [{ id: 's1', name: 'A', selectedSensors: ['blossomKind'] }, given.states[1]!],
    }
    const { store, ctx } = editable('optional', open)
    const { container } = render(<TableOf store={store} ctx={ctx} />)
    const end = screen.getByLabelText('Am Wortende in „A“')
    expect(end).toHaveValue('no')
    expect(options(end)).toEqual(['Ende: Ja', 'Ende: Nein'])
    expect(screen.queryByRole('checkbox')).toBeNull()
    // A Ja-state is a name: its card gets the double border.
    expect(card(container, 's2')).toHaveClass('is-accepting')
    expect(card(container, 's1')).not.toHaveClass('is-accepting')
  })

  it('„Ohne Falle“: „✕ Nein (sofort)“ is a next state below a line, and nothing is missing', () => {
    const { store, ctx } = editable('optional')
    render(<TableOf store={store} ctx={ctx} />)
    const no = screen.getByLabelText('Bei „Bambus“ in „B“')
    expect(no).toHaveValue('')
    expect(no).toHaveClass('is-no')
    expect(options(no)).toEqual([
      'weiter mit A',
      'weiter mit B',
      '+ Neuer Zustand',
      '──────────',
      '✕ Nein (sofort)',
    ])
    expect(within(no).getByRole('option', { name: '──────────' })).toBeDisabled()
    fireEvent.change(no, { target: { value: 's1' } })
    expect(ruleOf(store, 's2', 'pink')?.to).toBe('s1')
    fireEvent.change(no, { target: { value: '' } })
    expect(ruleOf(store, 's2', 'pink')).toBeUndefined()
    // „Nein“ is chosen, not missing: no trap hint.
    expect(screen.queryByText(/Noch ohne Regel/)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Fangzustand ergänzen' })).toBeNull()
  })

  it('„Fangzustand ergänzen“ adds a trap for every missing rule', () => {
    const { store, ctx } = editable('required')
    render(<TableOf store={store} ctx={ctx} />)
    expect(screen.getByText('Noch ohne Regel: 1. Eine Falle fängt alle diese Fälle auf.')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Fangzustand ergänzen' }))
    expect(automatonOf(store).states.map((s) => s.name)).toEqual(['A', 'B', 'Falle'])
    expect(screen.getByLabelText('Bei „Bambus“ in „B“')).toHaveValue('s3')
    expect(screen.queryByRole('button', { name: 'Fangzustand ergänzen' })).toBeNull()
    expect(screen.queryByText(/Noch ohne Regel/)).toBeNull()
  })

  it('the start radio moves the start, the trash button deletes a state', () => {
    const { store, ctx } = editable('required')
    render(<TableOf store={store} ctx={ctx} />)
    fireEvent.click(screen.getByRole('radio', { name: '„B“ ist der Start' }))
    expect(automatonOf(store).startStateId).toBe('s2')
    fireEvent.click(screen.getByRole('button', { name: '„A“ löschen' }))
    expect(automatonOf(store).states.map((s) => s.name)).toEqual(['B'])
  })

  it('marks the state the run is in', () => {
    const { store, ctx } = editable('required')
    const { container } = render(
      <TableOf store={store} ctx={ctx} active={{ stateId: 's2', transitionId: 't3', symbol: 'none' }} />,
    )
    expect(within(card(container, 's2')).getByText('aktiv')).toBeVisible()
    expect(within(card(container, 's1')).queryByText('aktiv')).toBeNull()
  })
})

describe('acceptor table: locks (ADR-096)', () => {
  it('a locked end of the word is text with its cell name; a new start says „geändert“', () => {
    const ctx: AcceptorContext = { alphabet: ['none', 'pink'], trap: 'required' }
    const store = createProgramEditorStore({
      ...initialProgramEditorState(ctx),
      history: createDocumentHistory({ automaton: given, layout: {} }),
      start: { automaton: given, locks: { editable: ['targets'] } },
    })
    render(<TableOf store={store} ctx={ctx} />)
    expect(screen.queryByRole('checkbox')).toBeNull()
    expect(screen.getByText('Am Wortende in „A“: Ende: Nein, gesperrt')).toBeInTheDocument()
    expect(screen.getByText('Am Wortende in „B“: Ende: Ja, gesperrt')).toBeInTheDocument()
    expect(screen.queryByText('geändert')).toBeNull()
    // A new start state is a change of targets, which this level allows.
    fireEvent.click(screen.getByRole('radio', { name: '„B“ ist der Start' }))
    expect(automatonOf(store).startStateId).toBe('s2')
    expect(screen.getByText('geändert')).toBeVisible()
  })

  it('a locked state is folded until „Regeln zeigen“, and open while the run is in it', () => {
    const store = storeWith({ locks: { lockedStates: ['s1'] } })
    const { rerender } = render(<TableOf store={store} ctx={context} />)
    const toggle = screen.getByRole('button', { name: 'Regeln zeigen' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(toggle)
    const hide = screen.getByRole('button', { name: 'Regeln verbergen' })
    expect(hide).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(hide)
    expect(screen.getByRole('button', { name: 'Regeln zeigen' })).toBeInTheDocument()
    rerender(<TableOf store={store} ctx={context} active={{ stateId: 's1', transitionId: undefined }} />)
    expect(screen.getByRole('button', { name: 'Regeln verbergen' })).toHaveAttribute('aria-expanded', 'true')
  })
})

describe('acceptor details panel of the graph', () => {
  function Details({ store }: { store: ProgramEditorStoreApi }) {
    const automaton = useProgramEditor(store, currentAutomaton)
    const selection = useProgramEditor(store, (s) => s.selection)
    return (
      <AcceptorDetails
        store={store}
        automaton={automaton}
        context={context}
        view={acceptorView(context, 'sensors')}
        selection={selection}
      />
    )
  }

  it('without a selection it explains what to choose; read-only it says „ansehen“', () => {
    const { unmount } = render(<Details store={editable('required').store} />)
    expect(
      screen.getByText('Wähle einen Zustand oder einen Pfeil, um seine Regeln zu bearbeiten.'),
    ).toBeVisible()
    unmount()
    render(<Details store={storeWith({ readOnly: true })} />)
    expect(
      screen.getByText('Wähle einen Zustand oder eine Regel aus, um sie genauer anzusehen.'),
    ).toBeVisible()
  })

  it('a selected arrow opens its source state with one field per symbol and the end of the word', () => {
    const { store } = editable('required')
    act(() => {
      store.getState().select({ kind: 'transition', id: 't3' })
    })
    render(<Details store={store} />)
    const panel = screen.getByRole('region', { name: 'Zustand bearbeiten' })
    expect(within(panel).getByRole('textbox', { name: 'Name von „B“' })).toHaveValue('B')
    expect(within(panel).getByText('bei Lücke')).toBeVisible()
    fireEvent.change(within(panel).getByLabelText('Bei „Bambus“ in „B“'), { target: { value: 's2' } })
    expect(ruleOf(store, 's2', 'pink')?.to).toBe('s2')
    fireEvent.change(within(panel).getByLabelText('Am Wortende in „B“'), { target: { value: 'no' } })
    expect(automatonOf(store).states[1]?.accepting).toBe(false)
    const start = within(panel).getByRole('checkbox', { name: 'Startzustand' })
    fireEvent.click(start)
    expect(automatonOf(store).startStateId).toBe('s2')
    expect(start).toBeDisabled()
  })

  it('deletes the selected state and closes with „Auswahl aufheben“', () => {
    const { store } = editable('required')
    act(() => {
      store.getState().select({ kind: 'state', id: 's2' })
    })
    render(<Details store={store} />)
    fireEvent.click(screen.getByRole('button', { name: '„B“ löschen' }))
    expect(automatonOf(store).states.map((s) => s.id)).toEqual(['s1'])
    expect(screen.getByText(/^Wähle einen Zustand oder einen Pfeil/)).toBeVisible()
    act(() => {
      store.getState().select({ kind: 'state', id: 's1' })
    })
    fireEvent.click(screen.getByRole('button', { name: 'Auswahl aufheben' }))
    expect(store.getState().selection).toBeUndefined()
  })

  it('ADR-096 a locked state: „gesperrt“, the start as text, and no delete', () => {
    const store = storeWith({ locks: { lockedStates: ['s1'], editable: ['accepting'] } })
    act(() => {
      store.getState().select({ kind: 'state', id: 's1' })
    })
    render(<Details store={store} />)
    const panel = screen.getByRole('region', { name: 'Zustand bearbeiten' })
    expect(within(panel).getByText('gesperrt', { selector: '.locked-badge' })).toBeVisible()
    expect(within(panel).queryByRole('checkbox', { name: 'Startzustand' })).toBeNull()
    expect(within(panel).getByText('Startzustand')).toBeVisible()
    expect(within(panel).queryByRole('button', { name: /löschen/ })).toBeNull()
  })

  it('shows nothing for a selection that no longer exists', () => {
    const { container } = render(
      <AcceptorDetails
        store={storeWith({})}
        automaton={given}
        context={context}
        view={acceptorView(context, 'sensors')}
        selection={{ kind: 'transition', id: 'gone' }}
      />,
    )
    expect(container).toBeEmptyDOMElement()
  })
})

describe('„Mit Sensoren“ and „Mit Zeichen“: rules as rows (PD-073, PD-075, PD-076)', () => {
  function LongTable({
    store,
    layout = 'sensors',
    trap = 'required',
  }: {
    store: ProgramEditorStoreApi
    layout?: RuleView
    trap?: AcceptorTrap
  }) {
    const automaton = useProgramEditor(store, currentAutomaton)
    const shown = { ...context, trap }
    return (
      <AcceptorTable
        store={store}
        automaton={automaton}
        context={shown}
        view={acceptorView(shown, layout)}
        active={{ stateId: 's1', transitionId: 't2', symbol: 'pink' }}
      />
    )
  }

  const texts = (row: HTMLElement) =>
    within(row)
      .getAllByRole('cell')
      .map((td) => td.textContent)

  it('„Mit Sensoren“ writes the sensors „Auf Bambus“ and „Felsen vorne“ with fixed values', () => {
    const { container } = render(<LongTable store={storeWith({})} />)
    const table = within(card(container, 's1')).getByRole('table', { name: 'Regeln von „A“' })
    expect(
      within(card(container, 's1')).getByText('Sensoren: Auf Bambus, Felsen vorne – stehen fest'),
    ).toBeInTheDocument()
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((th) => th.textContent),
    ).toEqual(['Regel', 'Auf Bambus', 'Felsen vorne', 'Aktion', 'Folgezustand'])
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows.map((r) => within(r).getByRole('rowheader').textContent)).toEqual([
      'Regel 1',
      'Regel 2',
      'Regel 3Wortende',
    ])
    // Bamboo first, then the gap (owner sketch), then the end of the word with the rock ahead.
    expect(texts(rows[0]!).slice(0, 3)).toEqual(['ja', 'nein', 'Vorwärts'])
    expect(texts(rows[1]!).slice(0, 3)).toEqual(['nein', 'nein', 'Vorwärts'])
    expect(texts(rows[2]!).slice(0, 3)).toEqual(['egal', 'ja', 'keine'])
    // Values and actions are text; only the next state and the verdict are chosen.
    expect(within(rows[0]!).getAllByRole('combobox')).toHaveLength(1)
    // The column names the state alone, as for every program.
    expect(within(rows[0]!).getByRole('option', { name: 'B' })).toBeInTheDocument()
    expect(within(rows[0]!).getByLabelText('Bei „Bambus“ in „A“')).toHaveValue('s2')
    expect(within(rows[1]!).getByLabelText('Bei „Lücke“ in „A“')).toHaveValue('s1')
    expect(within(rows[2]!).getByLabelText('Am Wortende in „A“')).toHaveValue('no')
    // The rule just used is marked in its row.
    expect(rows[0]).toHaveClass('is-last-rule')
  })

  it('edits the same model as the cards', () => {
    const store = storeWith({})
    render(<LongTable store={store} />)
    fireEvent.change(screen.getByLabelText('Bei „Bambus“ in „B“'), { target: { value: 's1' } })
    const automaton = currentAutomaton(store.getState())
    expect(
      automaton.transitions.find((x) => x.from === 's2' && x.conditions.blossomKind === 'pink')?.to,
    ).toBe('s1')
  })

  it('a missing rule has no action tile', () => {
    const { container } = render(<LongTable store={storeWith({})} />)
    const rows = within(card(container, 's2')).getAllByRole('row').slice(1)
    expect(rows[0]).toHaveClass('is-missing')
    expect(within(rows[0]!).queryByText('Vorwärts')).toBeNull()
  })

  it('„Ohne Falle“ a rule without a target says „Nein“ in its row', () => {
    const { container } = render(<LongTable store={storeWith({})} trap="optional" />)
    const rows = within(card(container, 's2')).getAllByRole('row').slice(1)
    expect(rows[0]).toHaveClass('is-no')
    expect(within(rows[0]!).getByLabelText('Bei „Bambus“ in „B“')).toHaveDisplayValue('✕ Nein (sofort)')
  })

  it('„Mit Zeichen“: the symbol stands instead of the sensors, without „Aktion“, bamboo first', () => {
    const { container } = render(<LongTable store={storeWith({})} layout="symbols" />)
    expect(within(card(container, 's1')).getByText('Sensor: „Zeichen“ – steht fest')).toBeInTheDocument()
    const table = within(card(container, 's1')).getByRole('table', { name: 'Regeln von „A“' })
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((th) => th.textContent),
    ).toEqual(['Regel', 'Zeichen', 'Folgezustand'])
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows.map((r) => within(r).getByRole('rowheader').textContent)).toEqual([
      'Regel 1',
      'Regel 2',
      'Wortende',
    ])
    expect(within(rows[0]!).getByText('Bambus')).toBeInTheDocument()
    expect(within(rows[1]!).getByText('Lücke')).toBeInTheDocument()
    expect(rows[0]).toHaveClass('is-last-rule')
  })

  it('with two kinds of bamboo the sensor is „Bambus?“ (PD-075)', () => {
    const colours: AcceptorContext = { alphabet: ['none', 'pink', 'white'], trap: 'required' }
    const store = createProgramEditorStore({
      ...initialProgramEditorState(colours),
      history: createDocumentHistory({ automaton: given, layout: {} }),
      start: { automaton: given },
    })
    const automaton = currentAutomaton(store.getState())
    const { container } = render(
      <AcceptorTable
        store={store}
        automaton={automaton}
        context={colours}
        view={acceptorView(colours, 'sensors')}
        active={{ stateId: undefined, transitionId: undefined }}
      />,
    )
    const table = within(card(container, 's1')).getByRole('table', { name: 'Regeln von „A“' })
    expect(within(table).getAllByRole('columnheader')[1]).toHaveTextContent('Bambus?')
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows.map((r) => texts(r)[0])).toEqual(['grün', 'golden', 'keiner', 'egal'])
  })
})

describe('acceptor table with several next states and jumps (PD-079)', () => {
  const several = (nondeterminism: 'nextStates' | 'jumps', automaton: Automaton = given) => {
    const ctx: AcceptorContext = { alphabet: ['none', 'pink'], trap: 'optional', nondeterminism }
    return {
      ctx,
      store: createProgramEditorStore({
        ...initialProgramEditorState(ctx),
        history: createDocumentHistory({ automaton, layout: {} }),
      }),
    }
  }
  const rulesOf = (store: ProgramEditorStoreApi, from: string) =>
    automatonOf(store).transitions.filter((x) => x.from === from)

  it('„+ Regel“ adds a second rule for a symbol; each rule is a row of its own', () => {
    const { store, ctx } = several('nextStates')
    render(<TableOf store={store} ctx={ctx} layout="symbols" />)
    expect(screen.getByText(/mehrere Regeln geben/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Neue Regel in „A“' }))
    const group = screen.getByRole('group', { name: 'Neue Regel in „A“' })
    fireEvent.change(within(group).getByLabelText('Liest'), { target: { value: 'pink' } })
    fireEvent.change(within(group).getByLabelText('Folgezustand'), { target: { value: 's1' } })
    expect(rulesOf(store, 's1').map((x) => [x.conditions.blossomKind, x.to])).toEqual([
      ['none', 's1'],
      ['pink', 's2'],
      ['pink', 's1'],
    ])
    // Two rows for „Bambus“ in A; neither offers the state the other already goes to.
    const cells = screen.getAllByLabelText('Bei „Bambus“ in „A“')
    expect(cells).toHaveLength(2)
    expect(options(cells[0]!)).toEqual([
      'B',
      '+ Neuer Zustand',
      '──────────',
      '✕ keine Regel – der Lauf endet',
    ])
    expect(options(cells[1]!)).toEqual([
      'A',
      '+ Neuer Zustand',
      '──────────',
      '✕ keine Regel – der Lauf endet',
    ])
    // A guide points at the first row of a symbol, the rule symbolRuleOf checks (PD-079).
    expect(cells[0]).toHaveAttribute('data-guide', 'symbolTarget-0-pink')
    expect(cells[1]).not.toHaveAttribute('data-guide')
    expect(screen.getByRole('button', { name: 'Neue Regel in „A“' })).toHaveAttribute(
      'data-guide',
      'addRule-0',
    )
    // The form is closed again.
    expect(screen.queryByRole('group', { name: 'Neue Regel in „A“' })).toBeNull()
  })

  it('a row changes, removes or leads its own rule to a new state; an empty row adds one', () => {
    const { store, ctx } = several('nextStates')
    render(<TableOf store={store} ctx={ctx} layout="short" />)
    const empty = screen.getByLabelText('Bei „Bambus“ in „B“')
    expect(empty).toHaveValue('')
    fireEvent.change(empty, { target: { value: 's1' } })
    expect(ruleOf(store, 's2', 'pink')?.to).toBe('s1')
    fireEvent.change(screen.getByLabelText('Bei „Bambus“ in „B“'), { target: { value: 's2' } })
    expect(ruleOf(store, 's2', 'pink')?.to).toBe('s2')
    fireEvent.change(screen.getByLabelText('Bei „Bambus“ in „B“'), { target: { value: '__new_state__' } })
    expect(ruleOf(store, 's2', 'pink')?.to).toBe('s3')
    fireEvent.change(screen.getByLabelText('Bei „Bambus“ in „B“'), { target: { value: '' } })
    expect(ruleOf(store, 's2', 'pink')).toBeUndefined()
    // An empty row can also lead to a new state at once.
    fireEvent.change(screen.getByLabelText('Bei „Bambus“ in „B“'), { target: { value: '__new_state__' } })
    expect(ruleOf(store, 's2', 'pink')?.to).toBe('s4')
  })

  it('jumps: „— ohne Lesen“ in every view, „Sprung“ in „Kurz“, and a jump can be deleted', () => {
    const { store, ctx } = several('jumps')
    const { rerender } = render(<TableOf store={store} ctx={ctx} layout="symbols" />)
    fireEvent.click(screen.getByRole('button', { name: 'Neue Regel in „B“' }))
    const group = screen.getByRole('group', { name: 'Neue Regel in „B“' })
    expect(options(within(group).getByLabelText('Liest'))).toEqual(['Bambus', 'Lücke', '— ohne Lesen'])
    fireEvent.change(within(group).getByLabelText('Liest'), { target: { value: 'jump' } })
    fireEvent.change(within(group).getByLabelText('Folgezustand'), { target: { value: '__new_state__' } })
    const jump = rulesOf(store, 's2').find((x) => x.actions.length === 0)
    expect(jump).toMatchObject({ to: 's3', conditions: { blossomKind: 'any' } })
    expect(screen.getByLabelText('Sprung ohne Lesen in „B“')).not.toHaveAttribute('data-guide')
    expect(screen.getByText('— ohne Lesen')).toBeInTheDocument()
    rerender(<TableOf store={store} ctx={ctx} layout="sensors" />)
    const row = screen.getByLabelText('Sprung ohne Lesen in „B“').closest('tr')
    expect(row).toHaveClass('jump-row')
    expect(within(row as HTMLElement).getAllByText('egal')).toHaveLength(2)
    expect(within(row as HTMLElement).getByText('keine')).toBeInTheDocument()
    rerender(<TableOf store={store} ctx={ctx} layout="short" />)
    expect(screen.getByText('Sprung')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Sprung ohne Lesen in „B“'), { target: { value: '' } })
    expect(rulesOf(store, 's2').some((x) => x.actions.length === 0)).toBe(false)
  })

  it('only jumps (PD-096): „+ Regel“ reads nothing, no new state, and reading rules are text', () => {
    const { ctx } = several('jumps')
    const store = createProgramEditorStore({
      ...initialProgramEditorState(ctx),
      history: createDocumentHistory({ automaton: given, layout: {} }),
      start: { automaton: given, locks: { editable: ['jumps'] } },
    })
    render(<TableOf store={store} ctx={ctx} layout="symbols" />)
    expect(screen.queryByLabelText('Bei „Bambus“ in „A“')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Neue Regel in „A“' }))
    const group = screen.getByRole('group', { name: 'Neue Regel in „A“' })
    expect(options(within(group).getByLabelText('Liest'))).toEqual(['— ohne Lesen'])
    expect(options(within(group).getByLabelText('Folgezustand'))).not.toContain('+ Neuer Zustand')
    fireEvent.change(within(group).getByLabelText('Folgezustand'), { target: { value: 's2' } })
    expect(rulesOf(store, 's1').find((x) => x.actions.length === 0)?.to).toBe('s2')
    // The new jump keeps its controls: its target can change and it can go again.
    fireEvent.change(screen.getByLabelText('Sprung ohne Lesen in „A“'), { target: { value: '' } })
    expect(rulesOf(store, 's1').some((x) => x.actions.length === 0)).toBe(false)
  })

  it('without jumps „+ Regel“ offers no jump, and a deterministic acceptor has no „+ Regel“', () => {
    const { store, ctx } = several('nextStates')
    const { unmount } = render(<TableOf store={store} ctx={ctx} />)
    fireEvent.click(screen.getByRole('button', { name: 'Neue Regel in „A“' }))
    expect(options(screen.getByLabelText('Liest'))).toEqual(['Bambus', 'Lücke'])
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }))
    expect(screen.queryByLabelText('Liest')).toBeNull()
    unmount()
    const plain = editable('optional')
    render(<TableOf store={plain.store} ctx={plain.ctx} />)
    expect(screen.queryByRole('button', { name: /Neue Regel/ })).toBeNull()
  })

  it('marks every current state, every rule taken and the rules to choose from', () => {
    const withTwo: Automaton = {
      ...given,
      transitions: [
        ...given.transitions,
        { id: 't4', from: 's1', to: 's1', conditions: { blossomKind: 'pink' }, actions: ['move'] },
      ],
    }
    const { store, ctx } = several('nextStates', withTwo)
    const active: ActiveMarks = {
      stateId: 's1',
      transitionId: undefined,
      runs: { stateIds: ['s1', 's2'], transitionIds: ['t2', 't4'], litTransitionIds: [], choiceIds: ['t2'] },
    }
    const { container } = render(<TableOf store={store} ctx={ctx} layout="symbols" active={active} />)
    expect(card(container, 's1')).toHaveClass('is-active')
    expect(card(container, 's2')).toHaveClass('is-active')
    const rows = screen.getAllByLabelText('Bei „Bambus“ in „A“').map((x) => x.closest('tr'))
    expect(rows[0]).toHaveClass('is-last-rule', 'is-choice')
    expect(rows[1]).toHaveClass('is-last-rule')
    expect(rows[1]).not.toHaveClass('is-choice')
    expect(screen.getByLabelText('Bei „Lücke“ in „A“').closest('tr')).not.toHaveClass('is-last-rule')
  })

  it('„Selbst wählen“: a rule to choose from is taken right in the table, in every view', () => {
    const { store, ctx } = several('nextStates')
    const chosen: string[] = []
    const active: ActiveMarks = {
      stateId: 's1',
      transitionId: undefined,
      runs: { stateIds: ['s1'], transitionIds: [], litTransitionIds: [], choiceIds: ['t2'] },
      choose: (id) => {
        chosen.push(id)
      },
    }
    const { rerender } = render(<TableOf store={store} ctx={ctx} layout="sensors" active={active} />)
    fireEvent.click(screen.getByRole('button', { name: 'Weiter mit B' }))
    rerender(<TableOf store={store} ctx={ctx} layout="short" active={active} />)
    fireEvent.click(screen.getByRole('button', { name: 'Weiter mit B' }))
    expect(chosen).toEqual(['t2', 't2'])
    // Without a choice waiting there is no such button.
    rerender(<TableOf store={store} ctx={ctx} layout="symbols" />)
    expect(screen.queryByRole('button', { name: 'Weiter mit B' })).toBeNull()
  })

  it('the details panel of the graph lists each rule and offers „+ Regel“', () => {
    const { store, ctx } = several('jumps')
    function Details() {
      const automaton = useProgramEditor(store, currentAutomaton)
      return (
        <AcceptorDetails
          store={store}
          automaton={automaton}
          context={ctx}
          view={acceptorView(ctx, 'short')}
          selection={{ kind: 'state', id: 's1' }}
        />
      )
    }
    render(<Details />)
    fireEvent.click(screen.getByRole('button', { name: 'Neue Regel in „A“' }))
    fireEvent.change(screen.getByLabelText('Liest'), { target: { value: 'jump' } })
    fireEvent.change(screen.getByLabelText('Folgezustand'), { target: { value: 's2' } })
    expect(screen.getByLabelText('Sprung ohne Lesen in „A“')).toHaveValue('s2')
  })
})
