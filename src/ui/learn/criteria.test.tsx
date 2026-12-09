import { describe, expect, it } from 'vitest'
import type { Diagnostic } from '../../core/diagnostics'
import type { SuccessCriterion } from '../../core/types'
import { actionErrorText, criterionText, unmetGoalTexts } from './criteria'

const halted: SuccessCriterion = { type: 'haltedNormally' }
const blossom = (x: number): SuccessCriterion => ({ type: 'blossomAt', x, y: 1 })

describe('goals and run errors in words (PD-055)', () => {
  it('names the goal cell, since the garden marks none', () => {
    expect(
      unmetGoalTexts([{ type: 'pandaAt', x: 2, y: 1 }], [halted, { type: 'pandaAt', x: 2, y: 1 }]),
    ).toEqual([{ text: 'Der Panda soll auf Feld (2 | 1) stehen.' }])
  })

  it('groups unmet goals of the same type and counts them', () => {
    const all = [halted, blossom(0), blossom(1), blossom(2)]
    expect(unmetGoalTexts([halted, blossom(1), blossom(2)], all)).toEqual([
      { text: 'Programm endet normal (Stopp erreicht)' },
      { text: 'Auf 2 Feldern fehlt noch Bambus: (1 | 1), (2 | 1).' },
    ])
    expect(unmetGoalTexts([blossom(1)], [blossom(1)])[0]?.text).toBe('Auf Feld (1 | 1) soll Bambus wachsen.')
  })

  it('says a failed action relative to the panda, the cell only for screen readers', () => {
    const d: Diagnostic = {
      code: 'BLOCKED_BY_ROCK',
      severity: 'error',
      target: { kind: 'transition', id: 't1' },
      params: { x: 3, y: 1, step: 2, transitionId: 't1', actionIndex: 0 },
    }
    expect(actionErrorText(d, 'Schritt 2')).toEqual({
      text: 'Schritt 2: Vor dem Panda liegt ein Felsen. Er kann nicht vorwärts gehen.',
      where: '(Feld 3 | 1)',
    })
    expect(actionErrorText({ ...d, code: 'STOP_UNREACHABLE' }, undefined)).toBeUndefined()
  })
})

describe('criterionText: every kind of goal in words (task card, level editor)', () => {
  it.each([
    [{ type: 'haltedNormally' }, 'Programm endet normal (Stopp erreicht)'],
    [{ type: 'noBlossomsRemaining' }, 'Kein Bambus mehr im Garten'],
    [{ type: 'noBlossomsRemaining', kind: 'white' }, 'Kein goldener Bambus mehr im Garten'],
    [{ type: 'pandaAt', x: 1, y: 2 }, 'Panda steht auf Feld (1 | 2)'],
    [{ type: 'blossomAt', x: 0, y: 3 }, 'Bambus wächst auf Feld (0 | 3)'],
    [{ type: 'blossomAt', x: 0, y: 3, kind: 'pink' }, 'Ein grüner Bambus wächst auf Feld (0 | 3)'],
    [{ type: 'bonsaiAt', x: 4, y: 0 }, 'Bonsai steht auf Feld (4 | 0)'],
    [{ type: 'noBlossomAt', x: 5, y: 1 }, 'Kein Bambus auf Feld (5 | 1)'],
    [{ type: 'pandaFacing', direction: 'west' }, 'Panda schaut nach links'],
  ] satisfies [SuccessCriterion, string][])('%o', (criterion, text) => {
    expect(criterionText(criterion)).toBe(text)
  })
})

describe('unmet goals by kind (PD-055)', () => {
  const bonsai = (x: number): SuccessCriterion => ({ type: 'bonsaiAt', x, y: 0 })
  const white = (x: number): SuccessCriterion => ({ type: 'blossomAt', x, y: 2, kind: 'white' })

  it('speaks of the bonsai when there is one goal of its kind, and counts several', () => {
    expect(unmetGoalTexts([bonsai(1)], [bonsai(1)])).toEqual([
      { text: 'Der Bonsai soll auf Feld (1 | 0) stehen.' },
    ])
    expect(unmetGoalTexts([bonsai(1)], [bonsai(1), bonsai(2)])).toEqual([
      { text: 'Auf einem Feld fehlt noch ein Bonsai: (1 | 0).' },
    ])
  })

  it('keeps bamboo of a kind apart from plain bamboo', () => {
    const all = [blossom(0), white(1), white(2)]
    expect(unmetGoalTexts([blossom(0), white(1), white(2)], all)).toEqual([
      { text: 'Auf Feld (0 | 1) soll Bambus wachsen.' },
      { text: 'Auf 2 Feldern fehlt noch goldener Bambus: (1 | 2), (2 | 2).' },
    ])
    expect(unmetGoalTexts([white(1)], [white(1)])).toEqual([
      { text: 'Auf Feld (1 | 2) soll goldener Bambus wachsen.' },
    ])
  })

  it('names bamboo that should not be there, one square or several (ADR-149)', () => {
    const empty = (x: number): SuccessCriterion => ({ type: 'noBlossomAt', x, y: 2 })
    expect(unmetGoalTexts([empty(3)], [empty(3)])).toEqual([
      { text: 'Auf Feld (3 | 2) soll kein Bambus wachsen.' },
    ])
    expect(unmetGoalTexts([empty(3)], [empty(3), empty(4)])).toEqual([
      { text: 'Auf einem Feld wächst noch Bambus, der dort nicht hingehört: (3 | 2).' },
    ])
    expect(unmetGoalTexts([empty(3), empty(4), blossom(0)], [empty(3), empty(4), blossom(0)])).toEqual([
      { text: 'Auf 2 Feldern wächst noch Bambus, der dort nicht hingehört: (3 | 2), (4 | 2).' },
      { text: 'Auf Feld (0 | 1) soll Bambus wachsen.' },
    ])
  })

  it('keeps the usual text for goals without a cell', () => {
    expect(unmetGoalTexts([{ type: 'pandaFacing', direction: 'north' }], [])).toEqual([
      { text: 'Panda schaut nach oben' },
    ])
  })
})

describe('actionErrorText without a moment or a cell', () => {
  it('gives only the sentence about the panda', () => {
    const d: Diagnostic = {
      code: 'NO_BLOSSOM_HERE',
      severity: 'error',
      target: { kind: 'world' },
      params: {},
    }
    expect(actionErrorText(d, undefined)).toEqual({
      text: 'Unter dem Panda wächst kein Bambus. Er kann hier nichts ernten.',
    })
  })
})
