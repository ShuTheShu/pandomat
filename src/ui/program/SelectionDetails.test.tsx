// Details panel of the graph (ADR-009): the same controls as the table on the same model; a
// read-only program or a locked part shows its values as text (PD-034, ADR-096).
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Automaton, EditLocks } from '../../core/types'
import { createDocumentHistory } from '../../state/document-history'
import { useProgramEditor, type ProgramEditorStoreApi } from '../../state/hooks'
import {
  createProgramEditorStore,
  currentAutomaton,
  initialProgramEditorState,
  type ProgramEditorState,
  type Selection,
} from '../../state/program-editor'
import { SelectionDetails } from './SelectionDetails'

/** „Laufen“ walks until a rock and turns into „Drehen“, which stops. */
const walker: Automaton = {
  startStateId: 's1',
  states: [
    { id: 's1', name: 'Laufen', selectedSensors: ['rockFront'] },
    { id: 's2', name: 'Drehen', selectedSensors: [] },
  ],
  transitions: [
    { id: 't1', from: 's1', to: 's1', conditions: { rockFront: false }, actions: ['move'] },
    { id: 't2', from: 's1', to: 's2', conditions: { rockFront: true }, actions: ['turnLeft'] },
    { id: 't3', from: 's2', to: 'STOP', conditions: {}, actions: ['turnRight'] },
  ],
}

function storeOf(selection: Selection, extra: Partial<ProgramEditorState> = {}, automaton = walker) {
  return createProgramEditorStore({
    ...initialProgramEditorState(),
    history: createDocumentHistory({ automaton, layout: {} }),
    selection,
    ...extra,
  })
}

const locked = (selection: Selection, locks: EditLocks) =>
  storeOf(selection, { start: { automaton: walker, locks } })

/** The panel as the graph view wires it: automaton and selection from the store. */
function Details({ store }: { readonly store: ProgramEditorStoreApi }) {
  const automaton = useProgramEditor(store, currentAutomaton)
  const selection = useProgramEditor(store, (s) => s.selection)
  return <SelectionDetails store={store} automaton={automaton} selection={selection} />
}

const program = (store: ProgramEditorStoreApi) => currentAutomaton(store.getState())

describe('details panel: nothing selected', () => {
  it('explains how to choose something, and says „ansehen“ in a read-only program', () => {
    const { unmount } = render(<Details store={storeOf(undefined)} />)
    expect(screen.getByText(/^Wähle einen Zustand oder eine Regel aus, um sie zu bearbeiten\./)).toBeVisible()
    unmount()
    render(<Details store={storeOf(undefined, { readOnly: true })} />)
    expect(
      screen.getByText('Wähle einen Zustand oder eine Regel aus, um sie genauer anzusehen.'),
    ).toBeVisible()
  })

  it('shows nothing for a selection whose state or rule no longer exists', () => {
    const { container, rerender } = render(
      <SelectionDetails
        store={storeOf(undefined)}
        automaton={walker}
        selection={{ kind: 'state', id: 's9' }}
      />,
    )
    expect(container).toBeEmptyDOMElement()
    rerender(
      <SelectionDetails
        store={storeOf(undefined)}
        automaton={walker}
        selection={{ kind: 'transition', id: 't9' }}
      />,
    )
    expect(container).toBeEmptyDOMElement()
  })
})

describe('details panel: a state', () => {
  it('renames the state, makes it the start and toggles a sensor in the shared model', () => {
    const store = storeOf({ kind: 'state', id: 's2' })
    render(<Details store={store} />)
    expect(screen.getByRole('region', { name: 'Zustand bearbeiten' })).toBeVisible()
    const name = screen.getByRole('textbox', { name: 'Name von „Drehen“' })
    fireEvent.change(name, { target: { value: 'Umdrehen' } })
    fireEvent.blur(name)
    expect(program(store).states[1]?.name).toBe('Umdrehen')
    const start = screen.getByRole('checkbox', { name: 'Startzustand' })
    expect(start).not.toBeChecked()
    fireEvent.click(start)
    expect(program(store).startStateId).toBe('s2')
    // The start cannot be „unchecked“: another state has to become the start instead.
    expect(start).toBeChecked()
    expect(start).toBeDisabled()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Felsen links' }))
    expect(program(store).states[1]?.selectedSensors).toEqual(['rockLeft'])
    // PD-046: one rule per answer of the new sensor.
    expect(program(store).transitions.filter((x) => x.from === 's2')).toHaveLength(2)
  })

  it('deletes the state and returns to the hint; „Auswahl aufheben“ closes the panel', () => {
    const store = storeOf({ kind: 'state', id: 's2' })
    render(<Details store={store} />)
    expect(screen.queryByRole('button', { name: /^Regel zu/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '„Drehen“ löschen' }))
    expect(program(store).states.map((s) => s.id)).toEqual(['s1'])
    expect(store.getState().selection).toBeUndefined()
    expect(screen.getByText(/^Wähle einen Zustand oder eine Regel aus/)).toBeVisible()
    act(() => {
      store.getState().select({ kind: 'state', id: 's1' })
    })
    fireEvent.click(screen.getByRole('button', { name: 'Auswahl aufheben' }))
    expect(store.getState().selection).toBeUndefined()
  })

  it('PD-046 offers „+ Regel“ only for a case an older file left open', () => {
    const older: Automaton = {
      startStateId: 's1',
      states: [{ id: 's1', name: 'Zustand 1', selectedSensors: ['rockFront'] }],
      transitions: [{ id: 't1', from: 's1', to: 'STOP', conditions: { rockFront: true }, actions: [] }],
    }
    const store = storeOf({ kind: 'state', id: 's1' }, {}, older)
    render(<Details store={store} />)
    fireEvent.click(screen.getByRole('button', { name: 'Regel zu „Zustand 1“ hinzufügen' }))
    expect(program(store).transitions.map((x) => x.conditions)).toEqual([
      { rockFront: true },
      { rockFront: false },
    ])
    expect(screen.queryByRole('button', { name: 'Regel zu „Zustand 1“ hinzufügen' })).toBeNull()
  })

  it('ADR-096 a locked state shows „gesperrt“, its sensors as text and cannot be deleted', () => {
    const store = locked({ kind: 'state', id: 's1' }, { lockedStates: ['s1'] })
    render(<Details store={store} />)
    const panel = screen.getByRole('region', { name: 'Zustand bearbeiten' })
    expect(within(panel).getByText('gesperrt')).toBeVisible()
    expect(within(panel).getByText('Sensoren: Felsen vorne')).toBeVisible()
    expect(within(panel).queryByRole('checkbox', { name: 'Felsen vorne' })).toBeNull()
    expect(within(panel).queryByRole('button', { name: /löschen/ })).toBeNull()
    // Renaming stays allowed (ADR-096).
    expect(within(panel).getByRole('textbox', { name: 'Name von „Laufen“' })).toBeEnabled()
  })

  it('ADR-096 where targets are locked the start is text with a lock; a changed state says „geändert“', () => {
    const store = locked({ kind: 'state', id: 's1' }, { editable: ['sensors', 'addRules', 'removeRules'] })
    render(<Details store={store} />)
    expect(screen.queryByRole('checkbox', { name: 'Startzustand' })).toBeNull()
    expect(screen.getByText('Startzustand')).toBeVisible()
    expect(screen.getByText('gesperrt')).toBeInTheDocument()
    expect(screen.queryByText('geändert')).toBeNull()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Felsen links' }))
    expect(program(store).states[0]?.selectedSensors).toEqual(['rockFront', 'rockLeft'])
    expect(screen.getByText('geändert')).toBeVisible()
  })

  it('PD-034 a read-only state is text: name, start and sensors, no controls but „Auswahl aufheben“', () => {
    const store = storeOf({ kind: 'state', id: 's1' }, { readOnly: true })
    const { container } = render(<Details store={store} />)
    expect(screen.getByRole('region', { name: 'Zustand ansehen' })).toBeVisible()
    expect(screen.getByText('Laufen')).toBeVisible()
    expect(screen.getByText('Startzustand')).toBeVisible()
    expect(screen.getByText('Sensoren: Felsen vorne')).toBeVisible()
    expect(screen.queryByText('gesperrt')).toBeNull()
    expect(
      [...container.querySelectorAll('input, select, button')].map((c) => c.getAttribute('aria-label')),
    ).toEqual(['Auswahl aufheben'])
  })
})

/** „Drehen“ looks left: with a rock it stops, otherwise it goes back to „Laufen“. */
const lookLeft: Automaton = {
  startStateId: 's1',
  states: [
    { id: 's1', name: 'Laufen', selectedSensors: ['rockFront'] },
    { id: 's2', name: 'Drehen', selectedSensors: ['rockLeft'] },
  ],
  transitions: [
    ...walker.transitions.slice(0, 2),
    { id: 't3', from: 's2', to: 'STOP', conditions: { rockLeft: true }, actions: ['turnRight'] },
    { id: 't4', from: 's2', to: 's1', conditions: { rockLeft: false }, actions: [] },
  ],
}

describe('details panel: a rule', () => {
  it('edits conditions, actions and the next state of the selected rule', () => {
    const store = storeOf({ kind: 'transition', id: 't3' }, {}, lookLeft)
    render(<Details store={store} />)
    expect(screen.getByRole('heading', { name: 'Regel 1, von „Drehen“' })).toBeVisible()
    const condition = screen.getByRole('combobox', { name: 'Felsen links für Regel 1 in „Drehen“' })
    expect(condition).toHaveValue('true')
    expect([...condition.querySelectorAll('option')].map((o) => o.textContent)).toEqual([
      'ja',
      'nein',
      'egal',
    ])
    const target = screen.getByRole('combobox', { name: 'Folgezustand für Regel 1 in „Drehen“' })
    fireEvent.change(target, { target: { value: 's2' } })
    expect(program(store).transitions.find((x) => x.id === 't3')?.to).toBe('s2')
    fireEvent.change(target, { target: { value: '__new_state__' } })
    const added = program(store)
    expect(added.states.map((s) => s.name)).toEqual(['Laufen', 'Drehen', 'Zustand 3'])
    expect(added.transitions.find((x) => x.id === 't3')?.to).toBe('s3')
    // „egal“ takes over the other case (PD-046): rule 2 of „Drehen“ disappears.
    fireEvent.change(screen.getByRole('combobox', { name: 'Felsen links für Regel 1 in „Drehen“' }), {
      target: { value: 'any' },
    })
    expect(
      program(store)
        .transitions.filter((x) => x.from === 's2')
        .map((x) => x.id),
    ).toEqual(['t3'])
  })

  it('ADR-096 without new states the next-state choice has no „+ Neuer Zustand“', () => {
    const store = locked({ kind: 'transition', id: 't2' }, { editable: ['targets'] })
    render(<Details store={store} />)
    const target = screen.getByRole('combobox', { name: 'Folgezustand für Regel 2 in „Laufen“' })
    expect([...target.querySelectorAll('option')].map((o) => o.textContent)).toEqual([
      'Laufen',
      'Drehen',
      'Stopp',
    ])
    // Conditions and actions are locked: the condition is text with a lock mark, the actions tiles.
    expect(screen.queryByRole('combobox', { name: /^Felsen vorne/ })).toBeNull()
    expect(within(screen.getByText('ja')).getByText('gesperrt')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Aktion 1 von/ })).toBeNull()
    expect(screen.getByText('Links drehen')).toBeInTheDocument()
  })

  it('ADR-096 a locked rule says „gesperrt“ once and shows its values as text', () => {
    const store = locked({ kind: 'transition', id: 't2' }, { lockedRules: ['t2'] })
    const { container } = render(<Details store={store} />)
    const panel = screen.getByRole('region', { name: 'Regel bearbeiten' })
    expect(within(panel).getAllByText('gesperrt')).toHaveLength(1)
    expect(within(panel).getByText('ja')).toBeVisible()
    expect(within(panel).getByText('Links drehen')).toBeInTheDocument()
    expect(within(panel).getByText('Drehen')).toBeVisible()
    expect(container.querySelectorAll('select')).toHaveLength(0)
  })

  it('shows „geändert“ once the rule differs from the start program', () => {
    const store = locked({ kind: 'transition', id: 't3' }, { editable: ['actions'] })
    render(<Details store={store} />)
    expect(screen.queryByText('geändert')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Weitere Aktion für Regel 1 in „Drehen“' }))
    fireEvent.click(screen.getByRole('button', { name: 'Vorwärts' }))
    expect(program(store).transitions.find((x) => x.id === 't3')?.actions).toEqual(['turnRight', 'move'])
    expect(screen.getByText('geändert')).toBeVisible()
  })
})
