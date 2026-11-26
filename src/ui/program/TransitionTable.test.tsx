// One action per rule in the table (PD-011, ADR-037) and the program help (ADR-038).
import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Automaton } from '../../core/types'
import { createDocumentHistory } from '../../state/document-history'
import { useProgramEditor, type ProgramEditorStoreApi } from '../../state/hooks'
import { createProgramEditorStore, currentAutomaton, programReport } from '../../state/program-editor'
import { AcceptorHelp, ProgramHelp } from './ProgramHelp'
import { programHelpSeen, resetProgramHelpSeen } from '../../state/program-help'
import { TransitionTable } from './TransitionTable'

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

describe('transition table: one action per rule', () => {
  it('edits the action with one select that offers "keine Aktion"', () => {
    const store = createProgramEditorStore()
    store.getState().addTransition('s1', 'STOP')
    render(<Table store={store} />)
    const select = screen.getByLabelText('Aktion von Regel 1 in „Zustand 1“')
    expect(select).toHaveValue('')
    fireEvent.change(select, { target: { value: 'move' } })
    expect(currentAutomaton(store.getState()).transitions[0]?.actions).toEqual(['move'])
    fireEvent.change(select, { target: { value: '' } })
    expect(currentAutomaton(store.getState()).transitions[0]?.actions).toEqual([])
  })

  it('shows several actions of an older file with the error and splits them on click', () => {
    const store = createProgramEditorStore({
      history: createDocumentHistory({ automaton: legacy, layout: {} }),
      selection: undefined,
      rejection: undefined,
    })
    render(<Table store={store} />)
    expect(
      screen.getByText(/Mehrere Aktionen aus einer älteren Version: Vorwärts, Links drehen/),
    ).toBeVisible()
    expect(screen.getByText(/Diese Regel hat 2 Aktionen/)).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Regel 1 in „Start“ in Einzelschritte aufteilen' }))
    const split = currentAutomaton(store.getState())
    expect(split.transitions.map((t) => t.actions)).toEqual([['move'], ['turnLeft']])
    expect(screen.getByRole('textbox', { name: 'Name von „Start · Schritt 2“' })).toBeVisible()
    expect(programReport(store.getState()).errors).toEqual([])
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
