// Simulation history with checkpoints and deterministic replay (ADR-028).
//
// A History value is immutable for its users. Internally, versions that extend each other share one
// append-only branch (arrays plus a memo cache); a version only ever reads indices below its own
// length, which never change once written. Truncation (a new step after stepping back) copies into a
// fresh branch, so older History values stay valid.
import { applyActions } from '../core/actions'
import type { World } from '../core/types'
import type { StepRecord } from './step'

export const CHECKPOINT_INTERVAL = 100
export const SNAPSHOT_CACHE_SIZE = 256

interface Branch {
  readonly records: StepRecord[]
  /** checkpoints[k] is the world after step k * CHECKPOINT_INTERVAL. */
  readonly checkpoints: World[]
  readonly cache: Map<number, World>
}

export interface History {
  readonly branch: Branch
  /** Number of recorded steps; worlds exist for indices 0..length. */
  readonly length: number
}

export function createHistory(initialWorld: World): History {
  return { branch: { records: [], checkpoints: [initialWorld], cache: new Map() }, length: 0 }
}

/** Copies the first `length` steps into a new, unshared branch. */
function fork(branch: Branch, length: number): Branch {
  return {
    records: branch.records.slice(0, length),
    checkpoints: branch.checkpoints.slice(0, Math.floor(length / CHECKPOINT_INTERVAL) + 1),
    cache: new Map(),
  }
}

/** History limited to the first `length` steps (unchanged if it is already that short). */
export function truncateHistory(history: History, length: number): History {
  if (length >= history.length) return history
  return { branch: fork(history.branch, length), length }
}

/** Appends a step and the world after it. */
export function appendStep(history: History, record: StepRecord, worldAfter: World): History {
  if (record.step !== history.length + 1) {
    throw new Error(`appendStep: expected step ${history.length + 1}, got ${record.step}`)
  }
  // Another version already extended this branch beyond our length: continue on a private copy.
  const branch =
    history.branch.records.length === history.length ? history.branch : fork(history.branch, history.length)
  branch.records.push(record)
  if (record.step % CHECKPOINT_INTERVAL === 0) branch.checkpoints.push(worldAfter)
  return { branch, length: history.length + 1 }
}

export function recordAt(history: History, step: number): StepRecord | undefined {
  return step >= 1 && step <= history.length ? history.branch.records[step - 1] : undefined
}

function remember(cache: Map<number, World>, step: number, world: World): World {
  cache.delete(step)
  cache.set(step, world)
  if (cache.size > SNAPSHOT_CACHE_SIZE) {
    const oldest = cache.keys().next()
    if (!oldest.done) cache.delete(oldest.value)
  }
  return world
}

/** World after `step` steps, rebuilt from the nearest checkpoint by replaying recorded actions. */
export function worldAt(history: History, step: number): World {
  if (!Number.isInteger(step) || step < 0 || step > history.length) {
    throw new Error(`worldAt: step ${step} outside 0..${history.length}`)
  }
  const { checkpoints, records, cache } = history.branch
  const cached = cache.get(step)
  if (cached !== undefined) return remember(cache, step, cached)
  const k = Math.floor(step / CHECKPOINT_INTERVAL)
  let world = checkpoints[k]
  if (world === undefined) throw new Error(`worldAt: missing checkpoint ${k}`)
  for (let i = k * CHECKPOINT_INTERVAL + 1; i <= step; i++) {
    const record = records[i - 1]
    if (record === undefined) throw new Error(`worldAt: missing record ${i}`)
    const result = applyActions(world, record.actions)
    if (!result.ok) throw new Error(`worldAt: replay of recorded step ${i} failed (${result.failure.code})`)
    world = result.world
  }
  return remember(cache, step, world)
}
