import { describe, expect, it } from 'vitest'
import { actionAnimationMs } from '../../state/simulation'
import { CELEBRATION_PAUSE_MS, celebrationDelayMs } from './LevelCompleteDialog'

const run = (step: number) => ({ snapshot: { step } })
const animation = (step: number, actions: number) => ({ step, frames: Array.from({ length: actions + 1 }) })

describe('delay of „Super, geschafft!“ (PD-063)', () => {
  it('waits for the last step animation, then a short pause', () => {
    expect(celebrationDelayMs({ run: run(3), animation: animation(3, 2), speed: 'normal' }, false)).toBe(
      2 * actionAnimationMs('normal') + CELEBRATION_PAUSE_MS,
    )
  })

  it('only pauses when the final step has no animation of its own', () => {
    expect(celebrationDelayMs({ run: run(4), animation: animation(3, 1), speed: 'slow' }, false)).toBe(
      CELEBRATION_PAUSE_MS,
    )
    expect(celebrationDelayMs({ run: undefined, animation: undefined, speed: 'normal' }, false)).toBe(
      CELEBRATION_PAUSE_MS,
    )
  })

  it('opens at once with reduced motion', () => {
    expect(celebrationDelayMs({ run: run(3), animation: animation(3, 2), speed: 'slow' }, true)).toBe(0)
  })
})
