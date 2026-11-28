import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createLevelLibrary, findLevel } from '../../state/level-library'
import { createLevelSession, currentWorldResult } from '../../state/level-session'
import { currentAutomaton } from '../../state/program-editor'
import { createProgressStore } from '../../state/progress'
import { DebuggerPanel } from './DebuggerPanel'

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
})
