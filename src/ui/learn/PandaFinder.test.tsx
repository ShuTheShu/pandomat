// „Zu meinem Panda“ (PD-058): on opening, the path map scrolls to the station where the panda waits,
// and the button brings the learner back there; with reduced motion it jumps instead of gliding.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { motion, progress } from '../../state/hooks'
import { PandaFinder } from './PandaFinder'

interface Observed {
  readonly callback: IntersectionObserverCallback
  element: Element | undefined
  disconnected: boolean
}
let observers: Observed[] = []

/** The path map around the finder: the station of the panda with its link. */
function renderMap(suggested: string | undefined, rect?: Partial<DOMRect>) {
  const result = render(
    <>
      <div className="path-map">
        <div className="station is-suggested">
          <a href="#/learn/L10-erste-schritte/task">Erste Schritte</a>
        </div>
      </div>
      <PandaFinder suggested={suggested} />
    </>,
  )
  const station = result.container.querySelector<HTMLElement>('.station')!
  if (rect !== undefined) station.getBoundingClientRect = () => ({ top: 0, bottom: 0, ...rect }) as DOMRect
  const scrollIntoView = vi.fn()
  station.scrollIntoView = scrollIntoView
  return { ...result, station, scrollIntoView }
}

beforeEach(() => {
  observers = []
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      private readonly entry: Observed
      constructor(callback: IntersectionObserverCallback) {
        this.entry = { callback, element: undefined, disconnected: false }
        observers.push(this.entry)
      }
      observe(element: Element) {
        this.entry.element = element
      }
      disconnect() {
        this.entry.disconnected = true
      }
    },
  )
})

afterEach(() => {
  // Unmount first, so that no mounted component reacts to the resets below.
  cleanup()
  vi.unstubAllGlobals()
  progress().getState().reset()
  motion().getState().setReduceMotion(false)
})

describe('PandaFinder (PD-058)', () => {
  it('shows nothing once every main level is done', () => {
    renderMap(undefined)
    expect(screen.queryByRole('button', { name: 'Zu meinem Panda' })).toBeNull()
  })

  it('brings the station into view and moves the focus to its link', () => {
    const { scrollIntoView } = renderMap('lesson:L10-erste-schritte')
    fireEvent.click(screen.getByRole('button', { name: 'Zu meinem Panda' }))
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'center', behavior: 'smooth' })
    expect(screen.getByRole('link', { name: 'Erste Schritte' })).toHaveFocus()
  })

  it('jumps instead of gliding with „Bewegung reduzieren“', () => {
    act(() => {
      motion().getState().setReduceMotion(true)
    })
    const { scrollIntoView } = renderMap('lesson:L10-erste-schritte')
    fireEvent.click(screen.getByRole('button', { name: 'Zu meinem Panda' }))
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'center', behavior: 'auto' })
  })

  it('a returning learner sees the panda’s station on opening, a new one the start of the map', async () => {
    const fresh = renderMap('lesson:L10-erste-schritte', { top: 1500, bottom: 1600 })
    await act(async () => {
      await new Promise((resolve) => requestAnimationFrame(resolve))
    })
    expect(fresh.scrollIntoView).not.toHaveBeenCalled()
    fresh.unmount()

    act(() => {
      progress().getState().markStarted('L10-erste-schritte', 1)
    })
    const back = renderMap('level:L10-erste-schritte', { top: 1500, bottom: 1600 })
    await act(async () => {
      await new Promise((resolve) => requestAnimationFrame(resolve))
    })
    expect(back.scrollIntoView).toHaveBeenCalledWith({ block: 'center', behavior: 'smooth' })
  })

  it('watches the station while the map is open and stops when it closes', () => {
    const { station, unmount } = renderMap('level:L10-erste-schritte')
    const observer = observers.at(-1)!
    expect(observer.element).toBe(station)
    act(() => {
      observer.callback(
        [{ isIntersecting: false, boundingClientRect: { top: -200 } } as IntersectionObserverEntry],
        {} as IntersectionObserver,
      )
    })
    // Still reachable while the station is out of sight.
    expect(screen.getByRole('button', { name: 'Zu meinem Panda' })).toBeInTheDocument()
    unmount()
    expect(observer.disconnected).toBe(true)
  })
})
