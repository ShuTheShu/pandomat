// Controls shared by the table and the details panel (controls.tsx): sensor choice with the
// exclusive pair (PD-033), state names, action tiles and the text forms of locked values.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Automaton, SensorId } from '../../core/types'
import { createDocumentHistory } from '../../state/document-history'
import { useProgramEditor, type ProgramEditorStoreApi } from '../../state/hooks'
import {
  createProgramEditorStore,
  currentAutomaton,
  initialProgramEditorState,
  programUndoAvailable,
  type ProgramEditorState,
} from '../../state/program-editor'
import { ActionList, ActionText, SensorPicker, StateNameInput } from './controls'

const single = (
  sensors: readonly SensorId[],
  actions: Automaton['transitions'][number]['actions'] = [],
): Automaton => ({
  startStateId: 's1',
  states: [{ id: 's1', name: 'Zustand 1', selectedSensors: sensors }],
  transitions: [{ id: 't1', from: 's1', to: 'STOP', conditions: {}, actions }],
})

function storeOf(automaton: Automaton, extra: Partial<ProgramEditorState> = {}) {
  return createProgramEditorStore({
    ...initialProgramEditorState(),
    history: createDocumentHistory({ automaton, layout: {} }),
    ...extra,
  })
}

const program = (store: ProgramEditorStoreApi) => currentAutomaton(store.getState())

function Sensors({ store }: { readonly store: ProgramEditorStoreApi }) {
  const automaton = useProgramEditor(store, currentAutomaton)
  return <SensorPicker store={store} automaton={automaton} stateId="s1" />
}

function Name({ store }: { readonly store: ProgramEditorStoreApi }) {
  const automaton = useProgramEditor(store, currentAutomaton)
  return <StateNameInput store={store} automaton={automaton} stateId="s1" />
}

function Actions({ store }: { readonly store: ProgramEditorStoreApi }) {
  const automaton = useProgramEditor(store, currentAutomaton)
  return <ActionList store={store} automaton={automaton} transitionId="t1" />
}

describe('sensor choice of a state (PD-033, PD-012)', () => {
  it('PD-033 „Auf Bambus“ locks „Bambus?“ with a reason, and frees it again when unchecked', () => {
    const store = storeOf(single(['onBlossom']))
    render(<Sensors store={store} />)
    // The reason sits inside the chip's label, so it is part of the name as well.
    const kind = screen.getByRole('checkbox', { name: /^Bambus\?/ })
    expect(kind).toBeDisabled()
    expect(kind).toHaveAccessibleDescription('Nicht zusammen mit „Auf Bambus“ wählbar.')
    expect(
      screen.getByText('„Auf Bambus“ oder „Bambus?“: Ein Zustand nimmt nur einen von beiden.'),
    ).toBeVisible()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Auf Bambus' }))
    expect(program(store).states[0]?.selectedSensors).toEqual([])
    expect(kind).toBeEnabled()
    expect(kind).not.toHaveAccessibleDescription()
    expect(screen.queryByText(/Ein Zustand nimmt nur einen von beiden/)).toBeNull()
    fireEvent.click(kind)
    expect(program(store).states[0]?.selectedSensors).toEqual(['blossomKind'])
    expect(screen.getByRole('checkbox', { name: /^Auf Bambus/ })).toBeDisabled()
  })

  it('PD-012 hides „Bambus?“ where no white blossoms are in play, unless the state already uses it', () => {
    const { unmount } = render(<Sensors store={storeOf(single([]), { hideBlossomKind: true })} />)
    expect(screen.getAllByRole('checkbox')).toHaveLength(5)
    expect(screen.queryByRole('checkbox', { name: 'Bambus?' })).toBeNull()
    unmount()
    render(<Sensors store={storeOf(single(['blossomKind']), { hideBlossomKind: true })} />)
    expect(screen.getByRole('checkbox', { name: 'Bambus?' })).toBeChecked()
  })

  it('ADR-045 a sensor not introduced yet stays visible while a state still uses it', () => {
    render(<Sensors store={storeOf(single(['bonsaiFront']), { availableSensors: ['rockFront'] })} />)
    expect(screen.getAllByRole('checkbox')).toHaveLength(2)
    expect(screen.getByRole('checkbox', { name: 'Felsen vorne' })).not.toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Bonsai vorne' })).toBeChecked()
  })
})

describe('state name field', () => {
  it('commits on Enter, restores on Escape, and an unchanged name is no edit', () => {
    const store = storeOf(single([]))
    render(<Name store={store} />)
    const name = screen.getByRole('textbox', { name: 'Name von „Zustand 1“' })
    fireEvent.change(name, { target: { value: 'Ohne Ende' } })
    fireEvent.keyDown(name, { key: 'Escape' })
    expect(name).toHaveValue('Zustand 1')
    // Spaces around the same name are tidied up without an undo step.
    fireEvent.change(name, { target: { value: '  Zustand 1 ' } })
    fireEvent.blur(name)
    expect(name).toHaveValue('Zustand 1')
    expect(programUndoAvailable(store.getState())).toBe(false)
    fireEvent.change(name, { target: { value: 'Suchen' } })
    fireEvent.keyDown(name, { key: 'Enter' })
    expect(program(store).states[0]?.name).toBe('Suchen')
  })

  it('follows a rename from elsewhere, for example undo', () => {
    const store = storeOf(single([]))
    render(<Name store={store} />)
    const name = screen.getByRole('textbox', { name: 'Name von „Zustand 1“' })
    fireEvent.change(name, { target: { value: 'Suchen' } })
    fireEvent.keyDown(name, { key: 'Enter' })
    act(() => {
      store.getState().undo()
    })
    expect(screen.getByRole('textbox', { name: 'Name von „Zustand 1“' })).toHaveValue('Zustand 1')
  })

  it('shows a read-only name as text', () => {
    render(<StateNameInput store={storeOf(single([]))} automaton={single([])} stateId="s1" readOnly />)
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.getByText('Zustand 1')).toBeVisible()
  })
})

describe('action tiles (PD-050)', () => {
  it('Escape closes the tools of a chosen action and gives the focus back to its tile', async () => {
    const store = storeOf(single([], ['move', 'turnLeft']))
    render(<Actions store={store} />)
    const tile = screen.getByRole('button', { name: 'Aktion 2 von Regel 1 in „Zustand 1“: Links drehen' })
    fireEvent.click(tile)
    const tools = screen.getByRole('group', { name: '„Links drehen“ (2. Aktion) von Regel 1 in „Zustand 1“' })
    fireEvent.keyDown(within(tools).getByRole('button', { name: 'ändern' }), { key: 'Escape' })
    expect(screen.queryByRole('group', { name: /Aktion\) von/ })).toBeNull()
    expect(tile).toHaveAttribute('aria-pressed', 'false')
    await waitFor(() => {
      expect(tile).toHaveFocus()
    })
  })

  it('removing an action gives the focus to the tile that takes its place', async () => {
    const store = storeOf(single([], ['move', 'turnLeft']))
    render(<Actions store={store} />)
    fireEvent.click(screen.getByRole('button', { name: 'Aktion 1 von Regel 1 in „Zustand 1“: Vorwärts' }))
    fireEvent.click(screen.getByRole('button', { name: 'entfernen' }))
    expect(program(store).transitions[0]?.actions).toEqual(['turnLeft'])
    const next = screen.getByRole('button', { name: 'Aktion 1 von Regel 1 in „Zustand 1“: Links drehen' })
    await waitFor(() => {
      expect(next).toHaveFocus()
    })
  })

  it('a tile chosen twice is unchosen; an unknown rule shows nothing', () => {
    const store = storeOf(single([], ['move']))
    const { container, rerender } = render(<Actions store={store} />)
    const tile = screen.getByRole('button', { name: 'Aktion 1 von Regel 1 in „Zustand 1“: Vorwärts' })
    fireEvent.click(tile)
    expect(tile).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(tile)
    expect(tile).toHaveAttribute('aria-pressed', 'false')
    rerender(<ActionList store={store} automaton={program(store)} transitionId="gone" />)
    expect(container).toBeEmptyDOMElement()
  })

  it('as text: tiles in order, „keine Aktion“ with a lock mark for a locked empty rule', () => {
    const { rerender, container } = render(
      <ActionText automaton={single([], ['pickBlossom', 'move'])} transitionId="t1" marked={false} />,
    )
    expect(container.querySelector('ol')?.textContent).toBe('ErntenBambus erntenVorwärtsVorwärts')
    rerender(<ActionText automaton={single([])} transitionId="t1" marked />)
    expect(within(screen.getByText('keine Aktion')).getByText('gesperrt')).toBeInTheDocument()
    rerender(<ActionText automaton={single([])} transitionId="gone" marked={false} />)
    expect(container).toBeEmptyDOMElement()
  })
})
