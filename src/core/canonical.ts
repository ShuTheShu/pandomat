// Canonical serialization (ADR-020). Hashing itself lives in persistence (Web Crypto).
import { SENSORS, type Automaton, type Cell, type Level, type World } from './types'

/**
 * Canonical JSON: object keys sorted by code point, no whitespace, integers only, `undefined`
 * properties omitted. Equivalent to RFC 8785 (JCS) for this integer-only subset.
 */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return JSON.stringify(value)
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value))
      throw new Error(`canonicalJson: only safe integers are allowed, got ${value}`)
    return String(value)
  }
  if (Array.isArray(value)) return `[${value.map((v: unknown) => canonicalJson(v)).join(',')}]`
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',')}}`
  }
  throw new Error(`canonicalJson: unsupported value of type ${typeof value}`)
}

const byRowThenColumn = (a: Cell, b: Cell): number => a.y - b.y || a.x - b.x
const byId = <T extends { readonly id: string }>(a: T, b: T): number =>
  a.id < b.id ? -1 : a.id > b.id ? 1 : 0

/** Sorts the object layers by (y, x); decoration order is meaningful and kept. */
export function canonicalWorld(world: World): World {
  return {
    ...world,
    rocks: [...world.rocks].sort(byRowThenColumn),
    bonsais: [...world.bonsais].sort(byRowThenColumn),
    // The standard kind is omitted, so worlds without white blossoms keep their hashes (PD-012).
    blossoms: [...world.blossoms]
      .sort(byRowThenColumn)
      .map((b) => (b.kind === 'pink' ? { x: b.x, y: b.y } : b)),
  }
}

/**
 * Sorts states and transitions by id and sensors in canonical order. With `semantic`, state names
 * are dropped so that renaming does not invalidate results (ADR-020).
 */
export function canonicalAutomaton(automaton: Automaton, options: { semantic?: boolean } = {}): Automaton {
  // `kind: 'mealy'` is the default and omitted; `accepting: false` is kept, because in an acceptor it
  // means "decided: no" (PD-012). Mealy automata without the new fields keep their hashes.
  return {
    ...(automaton.kind === 'acceptor' ? { kind: 'acceptor' as const } : {}),
    startStateId: automaton.startStateId,
    states: [...automaton.states].sort(byId).map((s) => ({
      id: s.id,
      name: options.semantic === true ? '' : s.name,
      selectedSensors: SENSORS.filter((sensor) => s.selectedSensors.includes(sensor)),
      ...(s.accepting === undefined ? {} : { accepting: s.accepting }),
    })),
    transitions: [...automaton.transitions].sort(byId),
  }
}

export function canonicalLevel(level: Level): Level {
  return { ...level, testCases: level.testCases.map((tc) => ({ ...tc, world: canonicalWorld(tc.world) })) }
}

export function worldsEqual(a: World, b: World): boolean {
  return canonicalJson(canonicalWorld(a)) === canonicalJson(canonicalWorld(b))
}
