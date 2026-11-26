// ADR-028 load test: 100 000 steps on a 20×20 world with a blossom-heavy world, then exact rewind.
import { describe, expect, it } from 'vitest'
import { canonicalJson, canonicalWorld } from '../../src/core/canonical'
import { LIMITS } from '../../src/core/limits'
import type { Automaton, Cell, World } from '../../src/core/types'
import { CHECKPOINT_INTERVAL } from '../../src/simulation/history'
import { createRun, snapshotAt, start, stepBack, stepForward, type Run } from '../../src/simulation/run'

const size = LIMITS.worldMaxSize
const blossoms: Cell[] = []
for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if ((x + y) % 2 === 0) blossoms.push({ x, y })

const world: World = {
  width: size,
  height: size,
  topology: 'torus',
  panda: { x: 0, y: 0, direction: 'east' },
  rocks: [],
  bonsais: [],
  blossoms,
}

/** Toggles the blossom under the panda and walks on – changes the blossom layer every step, forever. */
const toggler: Automaton = {
  startStateId: 'S0',
  states: [
    { id: 'S0', name: 'Umschalten', selectedSensors: ['onBlossom'] },
    { id: 'S1', name: 'Weitergehen', selectedSensors: [] },
  ],
  transitions: [
    { id: 'pick', from: 'S0', to: 'S1', conditions: { onBlossom: true }, actions: ['pickBlossom'] },
    { id: 'place', from: 'S0', to: 'S1', conditions: { onBlossom: false }, actions: ['placeBlossom'] },
    { id: 'walk', from: 'S1', to: 'S0', conditions: {}, actions: ['move'] },
  ],
}

describe('long runs (ADR-028, PD-007)', () => {
  it('runs 100 000 steps on 20×20 to the step limit and rewinds exactly', () => {
    const created = createRun({ automaton: toggler, initialWorld: world, maxSteps: LIMITS.maxStepsMax })
    if (!created.ok) throw new Error('invalid setup')
    const t0 = performance.now()
    let run: Run = start(created.run)
    while (run.snapshot.status === 'running') run = stepForward(run)
    const elapsed = performance.now() - t0
    expect(run.snapshot).toMatchObject({ status: 'stepLimitExceeded', step: LIMITS.maxStepsMax })
    expect(run.history.branch.checkpoints).toHaveLength(LIMITS.maxStepsMax / CHECKPOINT_INTERVAL + 1)

    const canonical = (w: World) => canonicalJson(canonicalWorld(w))
    expect(canonical(snapshotAt(run, 0).world)).toBe(canonical(world))
    const back = stepBack(run)
    expect(back.snapshot.step).toBe(LIMITS.maxStepsMax - 1)
    // Replaying one step forward from the rewound snapshot reproduces the final world exactly.
    expect(canonical(stepForward(back).snapshot.world)).toBe(canonical(run.snapshot.world))
    console.info(`100000 steps on 20x20: ${Math.round(elapsed)} ms`)
  }, 60_000)
})
