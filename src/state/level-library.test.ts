// Custom levels in the library (PD-003, PD-008, PD-034): predict levels are solvable by construction
// while every question has an answer; an imported level replaces its local version in place.
import { describe, expect, it } from 'vitest'
import references from '../../fixtures/levels/seed-reference-automata.json'
import { BUILTIN_LEVELS } from '../content/levels'
import type { Automaton } from '../core/types'
import { createLevelLibrary, solvability } from './level-library'
import { createProgressStore } from './progress'

const predict = BUILTIN_LEVELS.find((l) => l.id === 'L54-was-passiert')!

function setup() {
  let n = 0
  return createLevelLibrary({ progress: createProgressStore(), newId: () => `custom-${String(++n)}` })
}

describe('solvability of custom levels without a program to build (PD-034)', () => {
  it('a copied predict level is confirmed without a reference solution', () => {
    const library = setup()
    const id = library.getState().copyAsCustom(predict.id)
    expect(solvability(library.getState(), id)).toBe('confirmed')
  })

  it('is unconfirmed while a question has no answer or the level has errors', () => {
    const library = setup()
    const id = library.getState().copyAsCustom(predict.id)
    const copy = library.getState().custom.find((l) => l.id === id)
    if (copy?.task?.type !== 'predict') throw new Error('predict copy missing')
    const first = copy.task.questions[0]!
    // „Wo steht der Panda nach Schritt 30?“: the run is over long before.
    library.getState().putCustom({
      ...copy,
      task: { ...copy.task, questions: [{ ...first, kind: 'stateAfter', step: 30 }] },
    })
    expect(solvability(library.getState(), id)).toBe('unconfirmed')
    // A question about a world the level does not have is an error of the level itself.
    library.getState().putCustom({
      ...copy,
      task: { ...copy.task, questions: [{ ...first, testCaseId: 'missing' }] },
    })
    expect(solvability(library.getState(), id)).toBe('unconfirmed')
  })
})

describe('solvability of custom levels to build (REF-05)', () => {
  it('checks every new reference solution of a level again', () => {
    const library = setup()
    const id = library.getState().copyAsCustom('L01-vor-dem-felsen')
    const solution = (references.solutions as { levelId: string; automaton?: Automaton }[]).find(
      (r) => r.levelId === 'L01-vor-dem-felsen',
    )?.automaton
    if (solution === undefined) throw new Error('no reference for L01')
    const stopAtOnce: Automaton = {
      startStateId: 's1',
      states: [{ id: 's1', name: 'Zustand 1', selectedSensors: [] }],
      transitions: [{ id: 't1', from: 's1', to: 'STOP', conditions: {}, actions: [] }],
    }
    library.getState().setReference(id, stopAtOnce)
    expect(solvability(library.getState(), id)).toBe('unconfirmed')
    library.getState().setReference(id, solution)
    expect(solvability(library.getState(), id)).toBe('confirmed')
    library.getState().setReference(id, stopAtOnce)
    expect(solvability(library.getState(), id)).toBe('unconfirmed')
  })
})

describe('putCustom (import)', () => {
  it('replaces a custom level with the same id in place and keeps the order', () => {
    const library = setup()
    const first = library.getState().createCustom()
    const second = library.getState().createCustom()
    const level = library.getState().custom[0]!
    library.getState().putCustom({ ...level, metadata: { ...level.metadata, title: 'Importiert' } })
    expect(library.getState().custom.map((l) => [l.id, l.metadata.title])).toEqual([
      [first, 'Importiert'],
      [second, library.getState().custom[1]?.metadata.title],
    ])
  })
})
