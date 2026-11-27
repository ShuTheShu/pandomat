// Seeded pseudo-random generator for reproducible property tests (never used in production code).
import type { ActionId, Automaton, Direction, SensorId, World } from '../../src/core/types'
import { ACTIONS, DIRECTIONS, SENSORS } from '../../src/core/types'
import { sensorAssignments } from '../../src/core/automaton'

export interface Prng {
  next(): number
  int(maxExclusive: number): number
  pick<T>(items: readonly T[]): T
  bool(): boolean
}

/** mulberry32 */
export function prng(seed: number): Prng {
  let a = seed >>> 0
  const next = (): number => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const int = (max: number): number => Math.floor(next() * max)
  return {
    next,
    int,
    pick: <T>(items: readonly T[]): T => {
      const item = items[int(items.length)]
      if (item === undefined) throw new Error('pick from empty list')
      return item
    },
    bool: () => next() < 0.5,
  }
}

/** A valid random world (no forbidden overlaps), 3..maxSize per side. */
export function randomWorld(r: Prng, maxSize = 8): World {
  const width = 3 + r.int(maxSize - 2)
  const height = 3 + r.int(maxSize - 2)
  const cells = [...Array(width * height).keys()].map((i) => ({ x: i % width, y: Math.floor(i / width) }))
  // Fisher–Yates shuffle.
  for (let i = cells.length - 1; i > 0; i--) {
    const j = r.int(i + 1)
    const a = cells[i]
    const b = cells[j]
    if (a === undefined || b === undefined) throw new Error('shuffle index out of range')
    cells[i] = b
    cells[j] = a
  }
  const [panda, ...rest] = cells
  if (panda === undefined) throw new Error('empty grid')
  const take = (n: number) => rest.splice(0, n)
  const rocks = take(r.int(Math.floor(cells.length / 5) + 1))
  const bonsais = take(r.int(Math.floor(cells.length / 6) + 1))
  // Blossoms may lie under panda or bonsais, never under rocks.
  const blossomCandidates = [panda, ...bonsais, ...rest]
  const blossoms = blossomCandidates
    .filter(() => r.next() < 0.3)
    .map((b) => (r.next() < 0.3 ? { ...b, kind: 'white' as const } : b))
  const direction: Direction = r.pick(DIRECTIONS)
  return { width, height, topology: 'torus', panda: { ...panda, direction }, rocks, bonsais, blossoms }
}

/** A random, structurally valid and complete automaton (every assignment covered exactly once). */
export function randomAutomaton(r: Prng, stateCount = 3): Automaton {
  const ids = [...Array(stateCount).keys()].map((i) => `S${i}`)
  const states = ids.map((id) => {
    const picked: SensorId[] = SENSORS.filter(() => r.next() < 0.4)
    // "Auf Bambus" and "Bambus?" never together; with "Bambus?" (3 answers) at most three yes/no
    // sensors, so a state never needs more than 32 rules.
    const selectedSensors = picked.includes('blossomKind')
      ? [...picked.filter((s) => s !== 'onBlossom').slice(0, 3), 'blossomKind' as const]
      : picked
    return { id, name: id, selectedSensors: [...new Set(selectedSensors)] }
  })
  const transitions = states.flatMap((s) => {
    const combos = sensorAssignments(s.selectedSensors)
    return combos.map((conditions, i) => ({
      id: `${s.id}-t${i}`,
      from: s.id,
      to: r.next() < 0.05 ? 'STOP' : r.pick(ids),
      conditions,
      actions: [...Array(r.int(2)).keys()].map((): ActionId => r.pick(ACTIONS)),
    }))
  })
  return { startStateId: 'S0', states, transitions }
}
