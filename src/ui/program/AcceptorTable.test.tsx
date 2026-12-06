// Acceptor table (PD-012, concept §5.6) and the details panel of the acceptor graph; read-only and
// locked programs (PD-034, ADR-096): text instead of controls, „gesperrt“ and „geändert“.
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { AcceptorContext } from '../../core/acceptor'
import type { AcceptorStage, Automaton, EditLocks } from '../../core/types'
import { acceptorView } from '../../state/acceptor-help'
import { createDocumentHistory } from '../../state/document-history'
import { useProgramEditor, type ProgramEditorStoreApi } from '../../state/hooks'
import {
  createProgramEditorStore,
  currentAutomaton,
  initialProgramEditorState,
} from '../../state/program-editor'
import { AcceptorDetails, AcceptorTable } from './AcceptorTable'
import type { ActiveMarks } from './TransitionTable'

const context: AcceptorContext = { alphabet: ['none', 'pink'], stage: 'explicit' }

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
      view={acceptorView(context, false)}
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

/** An editable acceptor of `stage` (no start program, no locks). */
function editable(stage: AcceptorContext['stage'], automaton: Automaton = given) {
  const ctx: AcceptorContext = { alphabet: ['none', 'pink'], stage }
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
  moreHelp = false,
  active = NO_MARKS,
}: {
  store: ProgramEditorStoreApi
  ctx: AcceptorContext
  moreHelp?: boolean
  active?: ActiveMarks
}) {
  const automaton = useProgramEditor(store, currentAutomaton)
  return (
    <AcceptorTable
      store={store}
      automaton={automaton}
      context={ctx}
      view={acceptorView(ctx, moreHelp)}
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
    const { store, ctx } = editable('explicit')
    render(<TableOf store={store} ctx={ctx} />)
    const missing = screen.getByLabelText('Bei „Bambus“ in „B“')
    expect(missing).toHaveValue('')
    expect(options(missing)).toEqual(['– fehlt noch', 'weiter mit A', 'weiter mit B', '+ Neuer Zustand'])
    fireEvent.change(missing, { target: { value: 's1' } })
    expect(ruleOf(store, 's2', 'pink')?.to).toBe('s1')
    fireEvent.change(screen.getByLabelText('Bei „Lücke“ in „A“'), { target: { value: '' } })
    expect(ruleOf(store, 's1', 'none')).toBeUndefined()
    fireEvent.change(screen.getByLabelText('Bei „Lücke“ in „A“'), { target: { value: '__new_state__' } })
    expect(automatonOf(store).states.map((s) => s.name)).toEqual(['A', 'B', 'Zustand 3'])
    expect(ruleOf(store, 's1', 'none')?.to).toBe('s3')
    // Help stage 1 shows the forward step at every rule.
    expect(screen.getAllByText('vorwärts,').length).toBeGreaterThan(0)
  })

  it('help stages 1-2: the end of the word is a rule „Ja“, „Nein“ or still open', () => {
    const { store, ctx } = editable('readsForward')
    render(<TableOf store={store} ctx={ctx} />)
    expect(screen.queryByText('vorwärts,')).toBeNull()
    const end = screen.getByLabelText('Am Wortende in „A“')
    expect(options(end)).toEqual(['? noch offen', 'Ende: Ja', 'Ende: Nein'])
    fireEvent.change(end, { target: { value: 'yes' } })
    expect(automatonOf(store).states[0]?.accepting).toBe(true)
    fireEvent.change(end, { target: { value: 'open' } })
    expect(automatonOf(store).states[0]?.accepting).toBeUndefined()
    fireEvent.change(end, { target: { value: 'no' } })
    expect(automatonOf(store).states[0]?.accepting).toBe(false)
  })

  it('help stages 3-4 mark Ja-Zustände; with more help the end is a rule without „?“', () => {
    const { store, ctx } = editable('acceptingStates')
    const { rerender } = render(<TableOf store={store} ctx={ctx} />)
    const yes = screen.getByRole('checkbox', { name: '„A“ ist ein Ja-Zustand' })
    expect(yes).not.toBeChecked()
    fireEvent.click(yes)
    expect(automatonOf(store).states[0]?.accepting).toBe(true)
    rerender(<TableOf store={store} ctx={ctx} moreHelp />)
    expect(screen.queryByRole('checkbox', { name: /ist ein Ja-Zustand/ })).toBeNull()
    expect(options(screen.getByLabelText('Am Wortende in „A“'))).toEqual(['Ende: Ja', 'Ende: Nein'])
  })

  it('help stage 4: a missing rule is a silent „Nein“, named only with more help', () => {
    const { store, ctx } = editable('classic')
    const { rerender } = render(<TableOf store={store} ctx={ctx} />)
    expect(screen.getByLabelText('Bei „Bambus“ in „B“')).toHaveTextContent('– keine Regel')
    expect(
      screen.getByText('Ohne Regel: 1. Hier heißt das still Nein. Eine Falle macht es sichtbar.'),
    ).toBeVisible()
    rerender(<TableOf store={store} ctx={ctx} moreHelp />)
    expect(screen.getByLabelText('Bei „Bambus“ in „B“')).toHaveTextContent('→ Nein (keine Regel)')
  })

  it('„Fangzustand ergänzen“ adds a trap for every missing rule', () => {
    const { store, ctx } = editable('explicit')
    render(<TableOf store={store} ctx={ctx} />)
    expect(screen.getByText('Noch ohne Regel: 1. Eine Falle fängt alle diese Fälle auf.')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Fangzustand ergänzen' }))
    expect(automatonOf(store).states.map((s) => s.name)).toEqual(['A', 'B', 'Falle'])
    expect(screen.getByLabelText('Bei „Bambus“ in „B“')).toHaveValue('s3')
    expect(screen.queryByRole('button', { name: 'Fangzustand ergänzen' })).toBeNull()
    expect(screen.queryByText(/Noch ohne Regel/)).toBeNull()
  })

  it('the start radio moves the start, the trash button deletes a state', () => {
    const { store, ctx } = editable('explicit')
    render(<TableOf store={store} ctx={ctx} />)
    fireEvent.click(screen.getByRole('radio', { name: '„B“ ist der Start' }))
    expect(automatonOf(store).startStateId).toBe('s2')
    fireEvent.click(screen.getByRole('button', { name: '„A“ löschen' }))
    expect(automatonOf(store).states.map((s) => s.name)).toEqual(['B'])
  })

  it('marks the state the run is in', () => {
    const { store, ctx } = editable('explicit')
    const { container } = render(
      <TableOf store={store} ctx={ctx} active={{ stateId: 's2', transitionId: 't3', symbol: 'none' }} />,
    )
    expect(within(card(container, 's2')).getByText('aktiv')).toBeVisible()
    expect(within(card(container, 's1')).queryByText('aktiv')).toBeNull()
  })
})

describe('acceptor table: locks (ADR-096)', () => {
  it('a locked Ja-Zustand of help stage 3 is text with its cell name; a new start says „geändert“', () => {
    const ctx: AcceptorContext = { alphabet: ['none', 'pink'], stage: 'acceptingStates' }
    const store = createProgramEditorStore({
      ...initialProgramEditorState(ctx),
      history: createDocumentHistory({ automaton: given, layout: {} }),
      start: { automaton: given, locks: { editable: ['targets'] } },
    })
    render(<TableOf store={store} ctx={ctx} />)
    expect(screen.queryByRole('checkbox')).toBeNull()
    expect(screen.getByText('Am Wortende in „A“: kein Ja-Zustand, gesperrt')).toBeInTheDocument()
    expect(screen.getByText('Am Wortende in „B“: Ja-Zustand, gesperrt')).toBeInTheDocument()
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
        view={acceptorView(context, false)}
        selection={selection}
      />
    )
  }

  it('without a selection it explains what to choose; read-only it says „ansehen“', () => {
    const { unmount } = render(<Details store={editable('explicit').store} />)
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
    const { store } = editable('explicit')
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
    const { store } = editable('explicit')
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
        view={acceptorView(context, false)}
        selection={{ kind: 'transition', id: 'gone' }}
      />,
    )
    expect(container).toBeEmptyDOMElement()
  })
})

describe('„Ausführlich“: the rules like the table of every program (PD-073, PD-075)', () => {
  function LongTable({ store, stage = 'explicit' }: { store: ProgramEditorStoreApi; stage?: AcceptorStage }) {
    const automaton = useProgramEditor(store, currentAutomaton)
    const shown = { ...context, stage }
    return (
      <AcceptorTable
        store={store}
        automaton={automaton}
        context={shown}
        view={acceptorView(shown, false)}
        active={{ stateId: 's1', transitionId: 't2', symbol: 'pink' }}
        layout="long"
      />
    )
  }

  const texts = (row: HTMLElement) =>
    within(row)
      .getAllByRole('cell')
      .map((td) => td.textContent)

  it('help stage 1 writes the sensors „Auf Bambus“ and „Felsen vorne“ with fixed values', () => {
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

  it('from help stage 2 the symbol stands instead of the sensors, without „Aktion“', () => {
    const { container } = render(<LongTable store={storeWith({})} stage="readsForward" />)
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
    expect(within(rows[0]!).getByText('Lücke')).toBeInTheDocument()
    expect(rows[1]).toHaveClass('is-last-rule')
  })

  it('with two kinds of bamboo the sensor is „Bambus?“ (PD-075)', () => {
    const colours: AcceptorContext = { alphabet: ['none', 'pink', 'white'], stage: 'explicit' }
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
        view={acceptorView(colours, false)}
        active={{ stateId: undefined, transitionId: undefined }}
        layout="long"
      />,
    )
    const table = within(card(container, 's1')).getByRole('table', { name: 'Regeln von „A“' })
    expect(within(table).getAllByRole('columnheader')[1]).toHaveTextContent('Bambus?')
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows.map((r) => texts(r)[0])).toEqual(['grün', 'golden', 'keiner', 'egal'])
  })
})
