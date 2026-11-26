import { describe, expect, it } from 'vitest'
import type { Automaton, Level, World } from '../core/types'
import { automatonHash, contentHash, levelHash, worldHash } from './hash'

const automaton: Automaton = {
  startStateId: 'S0',
  states: [
    { id: 'S0', name: 'Start', selectedSensors: ['onBlossom', 'rockFront'] },
    { id: 'S1', name: 'Weiter', selectedSensors: [] },
  ],
  transitions: [
    {
      id: 't1',
      from: 'S0',
      to: 'S1',
      conditions: { rockFront: true, onBlossom: 'any' },
      actions: ['turnLeft'],
    },
    { id: 't2', from: 'S0', to: 'S0', conditions: { rockFront: false, onBlossom: 'any' }, actions: ['move'] },
    { id: 't3', from: 'S1', to: 'STOP', conditions: {}, actions: [] },
  ],
}

const world: World = {
  width: 3,
  height: 3,
  topology: 'torus',
  panda: { x: 0, y: 0, direction: 'south' },
  rocks: [
    { x: 2, y: 2 },
    { x: 1, y: 2 },
  ],
  bonsais: [],
  blossoms: [],
}

describe('content hashes (ADR-020)', () => {
  it('produces the SHA-256 of the canonical bytes', async () => {
    // SHA-256("abc"), FIPS 180-2 test vector.
    expect(await contentHash('abc')).toBe(
      'sha256:ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    )
  })

  it('automaton hash ignores names and ordering but not semantics', async () => {
    const reordered: Automaton = {
      ...automaton,
      states: [...automaton.states].reverse().map((s) => ({ ...s, name: `${s.name} (umbenannt)` })),
      transitions: [...automaton.transitions].reverse(),
    }
    const changed: Automaton = {
      ...automaton,
      transitions: automaton.transitions.map((t) =>
        t.id === 't1' ? { ...t, actions: ['turnRight' as const] } : t,
      ),
    }
    expect(await automatonHash(reordered)).toBe(await automatonHash(automaton))
    expect(await automatonHash(changed)).not.toBe(await automatonHash(automaton))
  })

  it('world and level hashes are independent of object order', async () => {
    const reversed: World = { ...world, rocks: [...world.rocks].reverse() }
    expect(await worldHash(reversed)).toBe(await worldHash(world))
    const level = (w: World): Level => ({
      format: 'panda-garden-level',
      schemaVersion: 1,
      id: 'L',
      revision: 1,
      metadata: { title: 'T', description: '', difficulty: 1 },
      testCases: [
        {
          id: 'main',
          name: 'Hauptgarten',
          role: 'main',
          required: true,
          visibility: 'visible',
          world: w,
          successCriteria: { all: [{ type: 'haltedNormally' }] },
          maxSteps: 10,
        },
      ],
    })
    expect(await levelHash(level(reversed))).toBe(await levelHash(level(world)))
  })
})
