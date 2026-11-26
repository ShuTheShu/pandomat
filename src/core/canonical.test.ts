import { describe, expect, it } from 'vitest'
import { prng, randomAutomaton, randomWorld } from '../../tests/support/prng'
import { canonicalAutomaton, canonicalJson, canonicalWorld, worldsEqual } from './canonical'
import type { Automaton, World } from './types'

describe('canonicalJson (ADR-020)', () => {
  it('sorts keys, omits undefined and has no whitespace', () => {
    expect(canonicalJson({ b: 1, a: [true, null, 'x'], c: undefined, A: { z: 0, y: -2 } })).toBe(
      '{"A":{"y":-2,"z":0},"a":[true,null,"x"],"b":1}',
    )
  })

  it('rejects non-integer numbers and unsupported values', () => {
    expect(() => canonicalJson(1.5)).toThrow('safe integers')
    expect(() => canonicalJson(Number.NaN)).toThrow('safe integers')
    expect(() => canonicalJson(() => 1)).toThrow('unsupported')
  })
})

describe('canonical forms', () => {
  it('worlds are equal regardless of object order (property, 200 seeds)', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const world = randomWorld(prng(seed))
      const shuffled = {
        ...world,
        rocks: [...world.rocks].reverse(),
        blossoms: [...world.blossoms].reverse(),
      }
      expect(worldsEqual(world, shuffled)).toBe(true)
      expect(canonicalJson(canonicalWorld(world))).toBe(canonicalJson(canonicalWorld(shuffled)))
    }
  })

  it('a moved panda makes worlds unequal', () => {
    const world = randomWorld(prng(7))
    expect(worldsEqual(world, { ...world, panda: { ...world.panda, direction: 'north' } })).toBe(
      world.panda.direction === 'north',
    )
  })

  it('automaton order and, in semantic mode, state names do not matter', () => {
    const automaton = randomAutomaton(prng(42), 4)
    const permuted: Automaton = {
      ...automaton,
      states: [...automaton.states].reverse().map((s) => ({
        ...s,
        name: `Umbenannt ${s.id}`,
        selectedSensors: [...s.selectedSensors].reverse(),
      })),
      transitions: [...automaton.transitions].reverse(),
    }
    const semantic = (a: Automaton) => canonicalJson(canonicalAutomaton(a, { semantic: true }))
    expect(semantic(permuted)).toBe(semantic(automaton))
    expect(canonicalJson(canonicalAutomaton(permuted))).not.toBe(canonicalJson(canonicalAutomaton(automaton)))
  })
})

describe('canonical form of the PD-012 fields', () => {
  it('omits the standard blossom kind and the Mealy kind, keeps accepting: false', () => {
    const world: World = {
      width: 3,
      height: 3,
      topology: 'torus',
      panda: { x: 0, y: 0, direction: 'east' },
      rocks: [],
      bonsais: [],
      blossoms: [
        { x: 2, y: 0, kind: 'white' },
        { x: 1, y: 0, kind: 'pink' },
      ],
    }
    expect(canonicalWorld(world).blossoms).toEqual([
      { x: 1, y: 0 },
      { x: 2, y: 0, kind: 'white' },
    ])
    const acceptor: Automaton = {
      kind: 'acceptor',
      startStateId: 'a',
      states: [{ id: 'a', name: 'A', selectedSensors: ['blossomKind'], accepting: false }],
      transitions: [],
    }
    expect(canonicalAutomaton(acceptor)).toMatchObject({ kind: 'acceptor', states: [{ accepting: false }] })
    expect('kind' in canonicalAutomaton({ ...acceptor, kind: 'mealy', states: [] })).toBe(false)
  })
})
