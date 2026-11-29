// ADR-125: the diagram fits its measured content between a readable minimum and FIT_MAX_ZOOM.
import { describe, expect, it } from 'vitest'
import {
  FIT_MAX_ZOOM,
  FIT_MIN_ZOOM,
  FIT_PADDING,
  fitViewport,
  type Bounds,
  type Viewport,
} from './diagram-fit'

const canvas = { width: 800, height: 600 }

/** Where a diagram point lands on the screen. */
const screen = (v: Viewport, x: number, y: number) => ({ x: x * v.zoom + v.x, y: y * v.zoom + v.y })

function fitted(bounds: Bounds, minZoom = FIT_MIN_ZOOM): Viewport {
  const v = fitViewport(bounds, canvas, minZoom)
  if (v === undefined) throw new Error('expected a viewport')
  return v
}

describe('fitViewport (ADR-125)', () => {
  it('centres content that fits, at the largest zoom that keeps the padding', () => {
    const bounds = { x: 100, y: 50, width: 376, height: 100 }
    const v = fitted(bounds)
    // The width limits: (800 - 2 × 24) / 376 = 2, capped at the maximum zoom.
    expect(v.zoom).toBe(FIT_MAX_ZOOM)
    const topLeft = screen(v, bounds.x, bounds.y)
    const bottomRight = screen(v, bounds.x + bounds.width, bounds.y + bounds.height)
    expect(topLeft.x).toBeCloseTo(canvas.width - bottomRight.x)
    expect(topLeft.y).toBeCloseTo(canvas.height - bottomRight.y)
  })

  it('shrinks large content down to the zoom that fits, keeping the padding on the tighter side', () => {
    const bounds = { x: -200, y: 0, width: 1000, height: 400 }
    const v = fitted(bounds)
    expect(v.zoom).toBeCloseTo((canvas.width - 2 * FIT_PADDING) / bounds.width)
    expect(screen(v, bounds.x, 0).x).toBeCloseTo(FIT_PADDING)
    expect(screen(v, bounds.x + bounds.width, 0).x).toBeCloseTo(canvas.width - FIT_PADDING)
  })

  it('never goes below the minimum zoom; content too large starts at its top left corner', () => {
    const bounds = { x: 40, y: 30, width: 3000, height: 2000 }
    const v = fitted(bounds)
    expect(v.zoom).toBe(FIT_MIN_ZOOM)
    expect(screen(v, bounds.x, bounds.y)).toEqual({ x: FIT_PADDING, y: FIT_PADDING })
    // „Ganzes Diagramm zeigen“ allows a smaller zoom and shows everything.
    const all = fitted(bounds, 0.2)
    expect(all.zoom).toBeCloseTo(Math.min(752 / 3000, 552 / 2000))
    expect(all.zoom).toBeGreaterThan(0.2)
  })

  it('has nothing to fit without content or without room', () => {
    expect(fitViewport({ x: 0, y: 0, width: 0, height: 10 }, canvas, FIT_MIN_ZOOM)).toBeUndefined()
    expect(
      fitViewport({ x: 0, y: 0, width: 10, height: 10 }, { width: 40, height: 600 }, 0.2),
    ).toBeUndefined()
  })
})
