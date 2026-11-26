// Program pane of a given program (PD-034): no undo/redo and no „Zustand hinzufügen“, a short note.
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Automaton, EditLocks } from '../../core/types'
import { createWorld } from '../../core/world-commands'
import { createDocumentHistory } from '../../state/document-history'
import {
  createProgramEditorStore,
  currentAutomaton,
  initialProgramEditorState,
} from '../../state/program-editor'
import { createSimulationStore } from '../../state/simulation'
import { ProgramPane } from './ProgramPane'

const given: Automaton = {
  startStateId: 's1',
  states: [{ id: 's1', name: 'Los', selectedSensors: [] }],
  transitions: [{ id: 't1', from: 's1', to: 'STOP', conditions: {}, actions: ['move'] }],
}

function renderPane(extra: { readOnly?: boolean; locks?: EditLocks }) {
  const store = createProgramEditorStore({
    ...initialProgramEditorState(),
    history: createDocumentHistory({ automaton: given, layout: {} }),
    ...(extra.readOnly === undefined ? {} : { readOnly: extra.readOnly }),
    ...(extra.locks === undefined ? {} : { start: { automaton: given, locks: extra.locks } }),
  })
  const world = createWorld(4, 3)
  const simulation = createSimulationStore({
    world: () => world,
    automaton: () => currentAutomaton(store.getState()),
  })
  return render(<ProgramPane store={store} simulation={simulation} view="table" showHelp={false} />)
}

describe('program pane: read-only and locked programs (PD-034, ADR-096)', () => {
  it('a read-only program has no editing tools, only a note', () => {
    renderPane({ readOnly: true })
    expect(screen.getByText('Nur zum Ansehen: Dieses Programm ist vorgegeben.')).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Rückgängig' })).toBeNull()
    expect(screen.queryByRole('button', { name: /Zustand hinzufügen/ })).toBeNull()
    expect(screen.queryByRole('combobox')).toBeNull()
  })

  it('locked new states hide „Zustand hinzufügen“ but keep undo', () => {
    renderPane({ locks: { editable: ['actions'] } })
    expect(screen.queryByRole('button', { name: /Zustand hinzufügen/ })).toBeNull()
    expect(screen.getByRole('button', { name: 'Rückgängig' })).toBeInTheDocument()
    expect(screen.queryByText('Nur zum Ansehen: Dieses Programm ist vorgegeben.')).toBeNull()
  })

  it('without flags the tools are all there', () => {
    renderPane({})
    expect(screen.getByRole('button', { name: /Zustand hinzufügen/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Rückgängig' })).toBeInTheDocument()
  })
})
