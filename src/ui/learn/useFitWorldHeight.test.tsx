import { describe, expect, it } from 'vitest'
import { fitWorldHeight } from './useFitWorldHeight'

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
