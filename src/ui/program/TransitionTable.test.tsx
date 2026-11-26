// One action per rule in the table (PD-011, ADR-037) and the program help (ADR-038).
import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Automaton } from '../../core/types'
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

describe('transition table: action sequences (PD-011)', () => {
  it('builds a sequence of actions in one rule and removes them again', () => {
    const store = createProgramEditorStore()
    store.getState().addTransition('s1', 'STOP')
    render(<Table store={store} />)
    const first = screen.getByLabelText('Aktion von Regel 1 in „Zustand 1“')
    expect(first).toHaveValue('')
    fireEvent.change(first, { target: { value: 'turnLeft' } })
    fireEvent.change(screen.getByLabelText('Weitere Aktion für Regel 1 in „Zustand 1“'), {
      target: { value: 'move' },
    })
    expect(currentAutomaton(store.getState()).transitions[0]?.actions).toEqual(['turnLeft', 'move'])
    fireEvent.change(screen.getByLabelText('Aktion 2 von Regel 1 in „Zustand 1“'), { target: { value: '' } })
    fireEvent.change(screen.getByLabelText('Aktion von Regel 1 in „Zustand 1“'), { target: { value: '' } })
    expect(currentAutomaton(store.getState()).transitions[0]?.actions).toEqual([])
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

  it('a state without rules only says so', () => {
    render(<Table store={createProgramEditorStore()} />)
    expect(screen.getByText('Noch keine Regel.')).toBeVisible()
    expect(screen.queryByText(/Warnung/)).toBeNull()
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
