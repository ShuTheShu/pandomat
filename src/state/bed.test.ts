// The bed of a sandbox acceptor (PD-012, concept §5.6): the word only holds symbols of the alphabet
// and never grows beyond the word limit; the level rule is the project's own.
import { describe, expect, it } from 'vitest'
import { LIMITS } from '../core/limits'
import { bedContext, createBedStore, DEFAULT_BED } from './bed'

describe('bed store', () => {
  it('keeps only symbols of the alphabet in a word, up to the word limit', () => {
    const bed = createBedStore()
    bed.getState().setWord(['pink', 'white', 'none'])
    expect(bed.getState().word).toEqual(['pink', 'none'])
    bed.getState().setWord(Array.from({ length: LIMITS.wordLengthMax + 5 }, () => 'pink' as const))
    expect(bed.getState().word).toHaveLength(LIMITS.wordLengthMax)
  })

  it('a new alphabet always contains „Lücke“ and removes symbols that left it from the word', () => {
    const bed = createBedStore({
      ...DEFAULT_BED,
      alphabet: ['none', 'pink', 'white'],
      word: ['white', 'pink'],
    })
    bed.getState().setAlphabet(['white'])
    expect(bed.getState().alphabet).toEqual(['none', 'white'])
    expect(bed.getState().word).toEqual(['white'])
  })

  it('changes the level rule, stores it as a stage and gives it in the acceptor context (ADR-133)', () => {
    const bed = createBedStore()
    bed.getState().setTrap('optional')
    expect(bed.getState().word).toEqual(DEFAULT_BED.word)
    expect(bed.getState().stage).toBe('classic')
    expect(bedContext(bed.getState())).toEqual({ alphabet: ['none', 'pink'], trap: 'optional' })
    bed.getState().setTrap('required')
    expect(bed.getState().stage).toBe('explicit')
    expect(bedContext(createBedStore({ ...DEFAULT_BED, stage: 'acceptingStates' }).getState()).trap).toBe(
      'required',
    )
  })

  it('several next states or jumps fix „Ohne Falle“; a deterministic bed drops the field (PD-079)', () => {
    const bed = createBedStore()
    bed.getState().setNondeterminism('jumps')
    expect(bed.getState().stage).toBe('classic')
    expect(bedContext(bed.getState())).toEqual({
      alphabet: ['none', 'pink'],
      trap: 'optional',
      nondeterminism: 'jumps',
    })
    // The level rule cannot change while the automaton is nondeterministic.
    bed.getState().setTrap('required')
    expect(bed.getState().stage).toBe('classic')
    bed.getState().setNondeterminism(undefined)
    expect('nondeterminism' in bed.getState()).toBe(false)
    expect(bedContext(bed.getState())).toEqual({ alphabet: ['none', 'pink'], trap: 'optional' })
    bed.getState().setTrap('required')
    expect(bed.getState().stage).toBe('explicit')
  })
})
