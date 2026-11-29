// The end of the demo below the world (ADR-102, PD-035): „Jetzt selbst probieren“ appears where the
// learner watched, takes the focus once, and hands the level back.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { demo, navigationStore, workspace } from '../../state/hooks'
import { DemoDone } from './DemoDone'

const LEVEL = 'L04-bluete-ablegen'
const scrollIntoView = vi.fn()

beforeEach(() => {
  // jsdom has no scrollIntoView.
  scrollIntoView.mockClear()
  Element.prototype.scrollIntoView = scrollIntoView
  navigationStore().getState().navigate({ area: 'level', levelId: LEVEL, view: 'task' })
})

afterEach(() => {
  // Unmount first, so that no mounted component reacts to the resets below.
  cleanup()
  demo().getState().stop()
  workspace().dropAllLevelSessions()
  delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView
})

describe('DemoDone (ADR-102)', () => {
  it('shows nothing while the demo of this level runs or another level’s demo ended', () => {
    const { container } = render(<DemoDone levelId={LEVEL} wide />)
    act(() => {
      demo().getState().start(LEVEL)
    })
    expect(container).toBeEmptyDOMElement()
    act(() => {
      demo().getState().start('L05-bonsai-schieben')
      demo().getState().finish()
    })
    expect(container).toBeEmptyDOMElement()
  })

  it('once finished brings „Jetzt selbst probieren“ into view, focuses it and ends the demo', () => {
    render(<DemoDone levelId={LEVEL} wide />)
    act(() => {
      demo().getState().start(LEVEL)
      demo().getState().finish()
    })
    expect(screen.getByRole('heading', { name: /Fertig! So baut man das Programm/ })).toBeInTheDocument()
    const button = screen.getByRole('button', { name: 'Jetzt selbst probieren' })
    expect(button).toHaveFocus()
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'center' })
    expect(scrollIntoView.mock.contexts).toContain(button)
    fireEvent.click(button)
    expect(demo().getState().levelId).toBeUndefined()
    // Wide screens show the table beside the world: the view stays.
    expect(navigationStore().getState().route).toEqual({ area: 'level', levelId: LEVEL, view: 'task' })
  })

  it('on phones leads to the table, where the program is built', () => {
    render(<DemoDone levelId={LEVEL} wide={false} />)
    act(() => {
      demo().getState().start(LEVEL)
      demo().getState().finish()
    })
    fireEvent.click(screen.getByRole('button', { name: 'Jetzt selbst probieren' }))
    expect(navigationStore().getState().route).toEqual({ area: 'level', levelId: LEVEL, view: 'table' })
  })
})
