import { describe, expect, it } from 'vitest'
import type { Diagnostic } from '../../core/diagnostics'
import type { SuccessCriterion } from '../../core/types'
import { actionErrorText, unmetGoalTexts } from './criteria'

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
