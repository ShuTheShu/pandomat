// fixtures/golden/engine-cases.json: actions and sensors (game-semantics §1–§4, ADR-005, ADR-006, ADR-007).
import { describe, expect, it } from 'vitest'
import { applyActions } from '../../src/core/actions'
import { canonicalJson, canonicalWorld } from '../../src/core/canonical'
import { readSensors } from '../../src/core/sensors'
import { validateWorld } from '../../src/core/world'
import { engineCases } from './fixtures'

const canonical = (w: Parameters<typeof canonicalWorld>[0]) => canonicalJson(canonicalWorld(w))

describe('engine golden cases', () => {
  const cases = engineCases()

  it('contains the documented number of cases', () => {
    expect(cases).toHaveLength(31)
  })

  it.each(cases.map((c) => [c.id, c] as const))('%s', (_id, c) => {
    expect(validateWorld(c.initial)).toEqual([])
    if (c.operation.type === 'readSensors') {
      expect(readSensors(c.initial, c.operation.ids)).toEqual(c.expected.values)
      return
    }
    const result = applyActions(c.initial, c.operation.actions)
    expect(result.ok ? 'success' : 'error').toBe(c.expected.outcome)
    if (!result.ok) {
      expect(result.failure.code).toBe(c.expected.errorCode)
      // Full rollback: the world handed in is the world that remains (ADR-007).
      expect(canonical(c.initial)).toBe(canonical(c.expected.world ?? c.initial))
    } else if (c.expected.world !== undefined) {
      expect(canonical(result.world)).toBe(canonical(c.expected.world))
    }
  })
})
