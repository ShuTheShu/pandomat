// Built-in learning path (PD-008). Read-only content; validity and solvability are checked by
// tests/golden/reference-levels.test.ts with the reference automata in fixtures/levels/.
import type { Level } from '../core/types'
import builtin from './levels/builtin-levels.json'

/** Built-in levels in learning-path order. Being built in is a property of origin, never of the file. */
export const BUILTIN_LEVELS: readonly Level[] = (builtin as unknown as { levels: Level[] }).levels
