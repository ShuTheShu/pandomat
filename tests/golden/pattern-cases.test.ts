// fixtures/golden/pattern-cases.json: patterns („Muster“, PD-081, game-semantics §5c). Both automata
// of a pattern – the position automaton the app runs and the block automaton of chapter 3 – fit
// exactly the listed words; broken patterns report the listed error. tools/validate_bundle.py checks
// the same words with Python's regular expressions.
import { describe, expect, it } from 'vitest'
import { nfaVerdict } from '../../src/core/nfa'
import { blockAutomaton, parsePatternText, patternAutomaton } from '../../src/core/pattern'
import { patternCases } from './fixtures'

const fixture = patternCases()

describe('golden pattern cases (PD-081)', () => {
  it('has the format and cases', () => {
    expect(fixture.format).toBe('pandomat-golden-pattern-cases')
    expect(fixture.cases.length).toBeGreaterThan(0)
  })

  for (const c of fixture.cases) {
    it(c.id, () => {
      const parsed = parsePatternText(c.pattern, c.alphabet)
      if (c.error !== undefined) {
        expect(parsed).toEqual({ ok: false, error: c.error })
        return
      }
      if (!parsed.ok) throw new Error(`${c.pattern}: ${parsed.error.code}`)
      for (const a of [patternAutomaton(parsed.node), blockAutomaton(parsed.node)]) {
        for (const w of c.fits ?? [])
          expect(nfaVerdict(a, w), `${c.pattern} fits ${w.join(',')}`).toBe('accept')
        for (const w of c.misses ?? [])
          expect(nfaVerdict(a, w), `${c.pattern} misses ${w.join(',')}`).toBe('reject')
      }
    })
  }
})
