import { describe, expect, it } from 'vitest'
import { canonicalJson, canonicalWorld } from '../core/canonical'
import type { World } from '../core/types'
import {
  CHECKPOINT_INTERVAL,
  SNAPSHOT_CACHE_SIZE,
  appendStep,
  createHistory,
  recordAt,
  truncateHistory,
  worldAt,
  type History,
} from './history'
import type { StepRecord } from './step'

const initial: World = {
  width: 5,
  height: 5,
  topology: 'torus',
  panda: { x: 0, y: 0, direction: 'east' },
  rocks: [],
  bonsais: [],
  blossoms: [],
}

const record = (step: number): StepRecord => ({
  step,
  fromStateId: 'S0',
  toStateId: 'S0',
  transitionId: 't',
  sensorValues: {},
  actions: ['move'],
})

/** Panda moves east once per step on a 5-wide torus. */
const expectedX = (step: number) => step % 5

function grow(history: History, from: number, to: number): History {
  let h = history
  for (let step = from; step <= to; step++) {
    const previous = worldAt(h, step - 1)
    h = appendStep(h, record(step), { ...previous, panda: { ...previous.panda, x: expectedX(step) } })
  }
  return h
}

describe('history (ADR-028)', () => {
  it('rebuilds any step across checkpoints by replay', () => {
    const h = grow(createHistory(initial), 1, 2 * CHECKPOINT_INTERVAL + 37)
    expect(h.branch.checkpoints).toHaveLength(3)
    for (const step of [0, 1, 99, 100, 101, 199, 200, 237])
      expect(worldAt(h, step).panda.x).toBe(expectedX(step))
    expect(recordAt(h, 0)).toBeUndefined()
    expect(recordAt(h, 238)).toBeUndefined()
    expect(recordAt(h, 237)?.step).toBe(237)
  })

  it('keeps at most SNAPSHOT_CACHE_SIZE cached worlds', () => {
    const h = grow(createHistory(initial), 1, SNAPSHOT_CACHE_SIZE + 50)
    for (let step = 0; step <= SNAPSHOT_CACHE_SIZE + 50; step++) worldAt(h, step)
    expect(h.branch.cache.size).toBe(SNAPSHOT_CACHE_SIZE)
    expect(worldAt(h, SNAPSHOT_CACHE_SIZE + 50).panda.x).toBe(expectedX(SNAPSHOT_CACHE_SIZE + 50))
  })

  it('older versions stay valid when a shorter version branches off', () => {
    const long = grow(createHistory(initial), 1, 150)
    const short = truncateHistory(long, 120)
    expect(truncateHistory(long, 200)).toBe(long)
    const diverged = appendStep(
      short,
      { ...record(121), actions: ['turnLeft'] },
      {
        ...worldAt(short, 120),
        panda: { ...worldAt(short, 120).panda, direction: 'north' },
      },
    )
    expect(worldAt(diverged, 121).panda.direction).toBe('north')
    expect(worldAt(long, 121).panda).toMatchObject({ x: expectedX(121), direction: 'east' })
    expect(long.length).toBe(150)
  })

  it('appending to an older version of a shared branch forks instead of overwriting', () => {
    const base = grow(createHistory(initial), 1, 3)
    const a = grow(base, 4, 5)
    const b = appendStep(
      base,
      { ...record(4), actions: ['turnRight'] },
      {
        ...worldAt(base, 3),
        panda: { ...worldAt(base, 3).panda, direction: 'south' },
      },
    )
    expect(worldAt(a, 5).panda.x).toBe(expectedX(5))
    expect(recordAt(a, 4)?.actions).toEqual(['move'])
    expect(recordAt(b, 4)?.actions).toEqual(['turnRight'])
    expect(canonicalJson(canonicalWorld(worldAt(b, 4)))).not.toBe(
      canonicalJson(canonicalWorld(worldAt(a, 4))),
    )
  })

  it('guards against inconsistent use', () => {
    const h = createHistory(initial)
    expect(() => appendStep(h, record(2), initial)).toThrow('expected step 1')
    expect(() => worldAt(h, 1)).toThrow('outside')
    expect(() => worldAt(h, -1)).toThrow('outside')
    const corrupt = appendStep(h, { ...record(1), actions: ['pickBlossom'] }, initial)
    expect(() => worldAt(corrupt, 1)).toThrow('replay of recorded step 1 failed')
  })
})
