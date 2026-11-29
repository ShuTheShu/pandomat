import { describe, expect, it } from 'vitest'
import { prng, randomAutomaton, randomWorld } from '../../tests/support/prng'
import { canonicalJson, canonicalWorld } from '../core/canonical'
import { codesOf } from '../core/diagnostics'
import type { Automaton, World } from '../core/types'
import { runToCompletion } from './headless'
import {
  createRun,
  isTerminal,
  jumpTo,
  pause,
  reset,
  snapshotAt,
  start,
  stepBack,
  stepForward,
  stop,
  type Run,
  type RunConfig,
} from './run'

const world: World = {
  width: 6,
  height: 3,
  topology: 'torus',
  panda: { x: 0, y: 1, direction: 'east' },
  rocks: [{ x: 4, y: 1 }],
  bonsais: [],
  blossoms: [],
}

/** Walks east until a rock is ahead, then stops: halts after 3 steps in `world`. */
const walker: Automaton = {
  startStateId: 'S0',
  states: [{ id: 'S0', name: 'Gehen', selectedSensors: ['rockFront'] }],
  transitions: [
    { id: 'go', from: 'S0', to: 'S0', conditions: { rockFront: false }, actions: ['move'] },
    { id: 'halt', from: 'S0', to: 'STOP', conditions: { rockFront: true }, actions: [] },
  ],
}

function created(config: RunConfig): Run {
  const result = createRun(config)
  if (!result.ok) throw new Error(JSON.stringify(result.errors))
  return result.run
}

const canonical = (w: World) => canonicalJson(canonicalWorld(w))

describe('createRun', () => {
  it('rejects invalid automata, worlds and step limits (PD-006, PD-007)', () => {
    const invalid = createRun({
      automaton: { ...walker, startStateId: 'S9' },
      initialWorld: { ...world, rocks: [{ x: 0, y: 1 }] },
      maxSteps: 0,
    })
    expect(invalid.ok).toBe(false)
    if (!invalid.ok)
      expect(codesOf(invalid.errors)).toEqual(['LIMIT_EXCEEDED', 'OVERLAP_PANDA_ROCK', 'START_STATE_UNKNOWN'])
  })

  it('starts ready at step 0 and is detached from later edits of the source documents', () => {
    const source = structuredClone(world) as { -readonly [K in keyof World]: World[K] }
    const run = created({ automaton: walker, initialWorld: source, maxSteps: 10 })
    source.rocks = []
    expect(run.snapshot).toMatchObject({ step: 0, stateId: 'S0', status: 'ready' })
    expect(run.config.initialWorld.rocks).toEqual([{ x: 4, y: 1 }])
  })
})

describe('status model (diagnostics §7)', () => {
  it('single steps from ready lead to paused, then haltedNormally at STOP', () => {
    let run = created({ automaton: walker, initialWorld: world, maxSteps: 10 })
    run = stepForward(run)
    expect(run.snapshot).toMatchObject({
      step: 1,
      status: 'paused',
      lastStep: { transitionId: 'go', sensorValues: { rockFront: false } },
    })
    run = stepForward(stepForward(stepForward(run)))
    expect(run.snapshot).toMatchObject({ step: 4, status: 'haltedNormally', stateId: 'STOP' })
    expect(stepForward(run)).toBe(run)
  })

  it('a running run stays running until it ends; pause and resume', () => {
    let run = start(created({ automaton: walker, initialWorld: world, maxSteps: 10 }))
    expect(run.snapshot.status).toBe('running')
    run = stepForward(run)
    expect(run.snapshot.status).toBe('running')
    run = pause(run)
    expect(run.snapshot.status).toBe('paused')
    expect(pause(run)).toBe(run)
    expect(start(run).snapshot.status).toBe('running')
  })

  it('manual stop is distinct from a normal halt and only allowed while running or paused', () => {
    const ready = created({ automaton: walker, initialWorld: world, maxSteps: 10 })
    expect(stop(ready)).toBe(ready)
    const stopped = stop(start(ready))
    expect(stopped.snapshot.status).toBe('stoppedByUser')
    expect(isTerminal(stopped.snapshot.status)).toBe(true)
    expect(start(stopped)).toBe(stopped)
    expect(stepForward(stopped)).toBe(stopped)
  })

  it('ends with stepLimitExceeded after maxSteps without STOP', () => {
    let run = created({ automaton: walker, initialWorld: { ...world, rocks: [] }, maxSteps: 3 })
    for (let i = 0; i < 3; i++) run = stepForward(run)
    expect(run.snapshot).toMatchObject({ step: 3, status: 'stepLimitExceeded' })
  })

  it('a runtime error keeps the world of the last successful step and records the attempted step', () => {
    const blind: Automaton = {
      ...walker,
      transitions: [{ ...walker.transitions[0]!, conditions: { rockFront: 'any' } }],
    }
    let run = created({ automaton: blind, initialWorld: world, maxSteps: 10 })
    for (let i = 0; i < 4; i++) run = stepForward(run)
    expect(run.snapshot).toMatchObject({
      step: 3,
      status: 'error',
      diagnostic: { code: 'BLOCKED_BY_ROCK', params: { step: 4, actionIndex: 0 } },
    })
    expect(run.snapshot.world.panda).toMatchObject({ x: 3, y: 1 })
  })

  it('steps back from an error or a manual stop to the previous step, paused (diagnostics §7)', () => {
    const blind: Automaton = {
      ...walker,
      transitions: [{ ...walker.transitions[0]!, conditions: { rockFront: 'any' } }],
    }
    let failed = created({ automaton: blind, initialWorld: world, maxSteps: 10 })
    for (let i = 0; i < 4; i++) failed = stepForward(failed)
    expect(failed.snapshot).toMatchObject({ step: 3, status: 'error' })
    const back = stepBack(failed)
    expect(back.snapshot).toMatchObject({ step: 2, status: 'paused', world: { panda: { x: 2 } } })
    expect(back.snapshot.diagnostic).toBeUndefined()

    let stopped = created({ automaton: walker, initialWorld: world, maxSteps: 10 })
    stopped = stop(stepForward(stepForward(stopped)))
    expect(stopped.snapshot).toMatchObject({ step: 2, status: 'stoppedByUser' })
    expect(stepBack(stopped).snapshot).toMatchObject({ step: 1, status: 'paused' })
    for (const ended of [failed, stopped]) {
      const again = reset(ended)
      expect(again.snapshot).toMatchObject({ step: 0, status: 'ready', stateId: 'S0' })
      expect(canonical(again.snapshot.world)).toBe(canonical(world))
      expect(again.history.length).toBe(0)
      expect(again.end).toBeUndefined()
    }
  })

  it('reset returns to the initial snapshot', () => {
    let run = stepForward(stepForward(created({ automaton: walker, initialWorld: world, maxSteps: 10 })))
    run = reset(run)
    expect(run.snapshot).toMatchObject({ step: 0, status: 'ready' })
    expect(run.history.length).toBe(0)
  })
})

describe('history and stepping back (game-semantics §7, ADR-028)', () => {
  it('steps back exactly, also from a terminal status, and discards the future on a new step', () => {
    let run = created({ automaton: walker, initialWorld: world, maxSteps: 10 })
    const forward: Run[] = [run]
    while (!isTerminal(run.snapshot.status)) forward.push((run = stepForward(run)))
    expect(run.snapshot.status).toBe('haltedNormally')
    for (let i = forward.length - 2; i >= 0; i--) {
      run = stepBack(run)
      const expected = forward[i]!.snapshot
      expect(run.snapshot.step).toBe(expected.step)
      expect(run.snapshot.status).toBe('paused')
      expect(run.snapshot.stateId).toBe(expected.stateId)
      expect(canonical(run.snapshot.world)).toBe(canonical(expected.world))
    }
    expect(stepBack(run)).toBe(run)
    expect(run.history.length).toBe(4)
    run = stepForward(run)
    expect(run.history.length).toBe(1)
  })

  it('jumpTo moves along the recorded history and clamps', () => {
    let run = created({ automaton: walker, initialWorld: world, maxSteps: 10 })
    for (let i = 0; i < 4; i++) run = stepForward(run)
    const jumped = jumpTo(run, 1)
    expect(jumped.snapshot).toMatchObject({ step: 1, status: 'paused', stateId: 'S0' })
    expect(jumpTo(jumped, 1)).toBe(jumped)
    expect(jumpTo(jumped, 99).snapshot.step).toBe(4)
    expect(jumpTo(jumped, -3).snapshot.step).toBe(0)
  })

  it('returning to the last step restores how the run ended; no step follows the end', () => {
    // Halted at STOP after 4 steps: back and forward again must not offer a step from STOP.
    let halted = created({ automaton: walker, initialWorld: world, maxSteps: 10 })
    while (!isTerminal(halted.snapshot.status)) halted = stepForward(halted)
    const end = halted.snapshot
    expect(end).toMatchObject({ step: 4, stateId: 'STOP', status: 'haltedNormally' })
    const back = jumpTo(jumpTo(halted, 2), 4)
    expect(back.snapshot).toBe(end)
    expect(stepForward(back)).toBe(back)
    expect(stepForward(start(back))).toEqual(back)
    expect(jumpTo(stepBack(halted), 99).snapshot).toBe(end)

    // Step limit: never a step maxSteps + 1 (PD-005).
    let limited = created({ automaton: walker, initialWorld: world, maxSteps: 2 })
    while (!isTerminal(limited.snapshot.status)) limited = stepForward(limited)
    expect(limited.snapshot).toMatchObject({ step: 2, status: 'stepLimitExceeded' })
    const again = jumpTo(jumpTo(limited, 0), 2)
    expect(again.snapshot.status).toBe('stepLimitExceeded')
    expect(stepForward(again).snapshot.step).toBe(2)

    // Error: the diagnostic stays visible at the last step.
    const crash: Automaton = {
      ...walker,
      transitions: [{ id: 'go', from: 'S0', to: 'S0', conditions: { rockFront: 'any' }, actions: ['move'] }],
    }
    let failed = created({ automaton: crash, initialWorld: world, maxSteps: 10 })
    while (!isTerminal(failed.snapshot.status)) failed = stepForward(failed)
    expect(failed.snapshot).toMatchObject({ step: 3, status: 'error' })
    const revisited = jumpTo(jumpTo(failed, 1), 3)
    expect(revisited.snapshot.diagnostic?.code).toBe('BLOCKED_BY_ROCK')

    // A new step from the middle replaces the recorded future and its end.
    const replayed = stepForward(jumpTo(halted, 3))
    expect(replayed.snapshot).toMatchObject({ step: 4, status: 'haltedNormally' })
    expect(reset(replayed).end).toBeUndefined()
  })

  it('snapshotAt exposes recorded steps read-only', () => {
    let run = created({ automaton: walker, initialWorld: world, maxSteps: 10 })
    run = stepForward(stepForward(run))
    expect(snapshotAt(run, 0)).toMatchObject({ step: 0, stateId: 'S0' })
    expect(snapshotAt(run, 2)).toMatchObject({ step: 2, lastStep: { step: 2, transitionId: 'go' } })
    expect(run.snapshot.step).toBe(2)
  })

  it('property: reconstructed snapshots equal the forward run for random programs (60 seeds, 250 steps)', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const r = prng(seed)
      const config = {
        automaton: randomAutomaton(r, 1 + r.int(4)),
        initialWorld: randomWorld(r),
        maxSteps: 250,
      }
      let run = created(config)
      const worlds = [canonical(run.snapshot.world)]
      const states = [run.snapshot.stateId]
      while (!isTerminal(run.snapshot.status)) {
        run = stepForward(run)
        if (run.snapshot.status !== 'error') {
          worlds.push(canonical(run.snapshot.world))
          states.push(run.snapshot.stateId)
        }
      }
      for (let step = 0; step < worlds.length; step++) {
        const snapshot = snapshotAt(run, step)
        expect(canonical(snapshot.world)).toBe(worlds[step])
        expect(snapshot.stateId).toBe(states[step])
      }
      const headless = runToCompletion(config.automaton, config.initialWorld, config.maxSteps)
      expect(headless.status).toBe(run.snapshot.status)
      expect(headless.steps).toBe(run.snapshot.step)
      expect(canonical(headless.world)).toBe(canonical(run.snapshot.world))
    }
  })
})
