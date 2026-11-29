import { act, render, screen } from '@testing-library/react'
import { useRef } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { World } from '../../core/types'
import { fitWorldHeight, useFitWorldHeight } from './useFitWorldHeight'

// A 7 × 4 garden with its ghost margin (9 × 6 tiles of 64 px) and a bed of three cells (5 × 3).
const GARDEN = { width: 9 * 64, height: 6 * 64 }
const BED = { width: 5 * 64, height: 3 * 64 }

describe('fitWorldHeight', () => {
  it('fills the space left above the buttons and the debugger dock', () => {
    const height = fitWorldHeight({
      viewport: 1080,
      canvasTop: 470,
      canvasWidth: 890,
      controls: 52,
      dock: 93,
      board: GARDEN,
    })
    expect(height).toBe(1080 - 470 - 52 - 93 - 16)
  })

  it('never takes more than half of the screen', () => {
    const height = fitWorldHeight({
      viewport: 1080,
      canvasTop: 100,
      canvasWidth: 1200,
      controls: 52,
      dock: 0,
      board: GARDEN,
    })
    expect(height).toBe(540)
  })

  it('keeps a readable garden on a low screen, even if the page then scrolls', () => {
    const height = fitWorldHeight({
      viewport: 768,
      canvasTop: 630,
      canvasWidth: 690,
      controls: 52,
      dock: 93,
      board: GARDEN,
    })
    expect(height).toBe(288)
  })

  it('gives a flat bed only the height its full-size cells need', () => {
    const height = fitWorldHeight({
      viewport: 1080,
      canvasTop: 800,
      canvasWidth: 890,
      controls: 52,
      dock: 93,
      board: BED,
    })
    expect(height).toBe(3 * 64 + 16)
  })

  it('is never taller than the board at full width', () => {
    const height = fitWorldHeight({
      viewport: 1080,
      canvasTop: 300,
      canvasWidth: 336,
      controls: 52,
      dock: 0,
      board: BED,
    })
    expect(height).toBe(Math.round(((336 - 16) * 3) / 5 + 16))
  })
})

describe('useFitWorldHeight (PD-057)', () => {
  // A 7 × 4 garden: 9 × 6 tiles with its ghost margin, as in GARDEN above.
  const world: World = {
    width: 7,
    height: 4,
    topology: 'torus',
    panda: { x: 0, y: 0, direction: 'east' },
    rocks: [],
    bonsais: [],
    blossoms: [],
  }

  /** The world panel of the level stage: the canvas and the buttons below it. */
  function Panel({ enabled, canvas = true }: { readonly enabled: boolean; readonly canvas?: boolean }) {
    const ref = useRef<HTMLDivElement>(null)
    useFitWorldHeight(ref, enabled, world)
    return (
      <div ref={ref} data-testid="panel">
        {canvas && <div className="world-canvas" />}
        <div className="test-bar" />
      </div>
    )
  }

  // Layout is the browser's: jsdom measures nothing, so the rectangles are given here.
  let canvasTop = 300
  const rects: Record<string, Partial<DOMRect>> = {
    'world-canvas': { width: 890 },
    'test-bar': { height: 44 },
    'debugger is-dock': { height: 93 },
  }
  beforeEach(() => {
    canvasTop = 300
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const rect = rects[this.className] ?? {}
      return {
        top: this.className === 'world-canvas' ? canvasTop : 0,
        width: 0,
        height: 0,
        ...rect,
      } as DOMRect
    })
  })
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  const fitted = () => screen.getByTestId('panel').style.getPropertyValue('--fit-world-height')
  const expected = (top: number, dock: number) =>
    `${String(
      fitWorldHeight({
        viewport: window.innerHeight,
        canvasTop: top,
        canvasWidth: 890,
        controls: 44 + 8,
        dock,
        board: GARDEN,
      }),
    )}px`

  it('gives the canvas the height left above its buttons, and measures again on resize', () => {
    render(<Panel enabled />)
    expect(fitted()).toBe(expected(300, 0))
    canvasTop = 200
    act(() => {
      window.dispatchEvent(new Event('resize'))
    })
    expect(fitted()).toBe(expected(200, 0))
  })

  it('leaves room for the debugger dock', () => {
    render(
      <>
        <div className="debugger is-dock" />
        <Panel enabled />
      </>,
    )
    expect(fitted()).toBe(expected(300, 93))
  })

  it('sets nothing on narrow screens and removes an earlier value', () => {
    const { rerender } = render(<Panel enabled />)
    expect(fitted()).not.toBe('')
    rerender(<Panel enabled={false} />)
    expect(fitted()).toBe('')
  })

  it('waits for the canvas', () => {
    render(<Panel enabled canvas={false} />)
    expect(fitted()).toBe('')
  })

  it('measures again when the content above the world changes, and stops on unmount', () => {
    const observed: Element[] = []
    const disconnect = vi.fn()
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe(element: Element) {
          observed.push(element)
        }
        disconnect = disconnect
      },
    )
    const { unmount } = render(<Panel enabled />)
    expect(observed).toEqual([document.body])
    unmount()
    expect(disconnect).toHaveBeenCalledTimes(1)
  })
})
