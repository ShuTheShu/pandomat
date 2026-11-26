import { describe, expect, it } from 'vitest'
import { validateAutomaton } from './automaton'
import { codesOf } from './diagnostics'
import { programRulesOf, validateLevel } from './level'
import {
  addQuestion,
  createLevel,
  levelSemantics,
  removeQuestion,
  setAllowedSensors,
  setDistinguishName,
  setFromLevel,
  setLevelKind,
  setLocks,
  setMaxStates,
  setMode,
  setOfferSplit,
  setStartProgram,
  setTaskChoice,
  setTaskProgram,
  updateQuestion,
  type LevelEdit,
} from './level-commands'
import { SENSORS, type Automaton, type Level } from './types'
import { createWorld } from './world-commands'

const take = (r: LevelEdit): Level => {
  if (!r.ok) throw new Error(r.diagnostic.code)
  return r.level
}

const program: Automaton = {
  startStateId: 'S0',
  states: [
    { id: 'S0', name: 'A', selectedSensors: [] },
    { id: 'S1', name: 'B', selectedSensors: [] },
  ],
  transitions: [{ id: 't1', from: 'S0', to: 'STOP', conditions: {}, actions: ['move'] }],
}
const base = createLevel('own', 'Eigenes Level', 'Hauptgarten', createWorld(5, 5))

describe('task commands (PD-034)', () => {
  it('switches the kind of task and keeps the level valid', () => {
    const fix = setTaskChoice(base, 'fix', program)
    expect(fix.start).toEqual({ purpose: 'fix', automaton: program })
    expect(validateLevel(fix).errors).toEqual([])
    const predict = setTaskChoice(fix, 'predict', program)
    expect(predict.start).toBeUndefined()
    expect(predict.task).toEqual({
      type: 'predict',
      program,
      questions: [{ id: 'q1', kind: 'endCell', testCaseId: 'main' }],
    })
    expect(validateLevel(predict).errors).toEqual([])
    expect(setTaskChoice(predict, 'build', program).task).toBeUndefined()
  })

  it('asks for the previous level of a „Baue weiter“ level', () => {
    const cont = setTaskChoice(base, 'continue', program)
    expect(codesOf(validateLevel(cont).errors)).toEqual(['TASK_SPEC_MISMATCH'])
    expect(validateLevel(setFromLevel(cont, 'L01')).errors).toEqual([])
  })

  it('keeps locks on existing ids only and removes empty locks', () => {
    const fix = setLocks(setTaskChoice(base, 'fix', program), { lockedStates: ['S0', 'S1'] })
    const smaller: Automaton = { ...program, states: program.states.slice(0, 1) }
    expect(setStartProgram(fix, smaller).locks).toEqual({ lockedStates: ['S0'] })
    expect(setLocks(fix, {}).locks).toBeUndefined()
  })

  it('edits questions, the state limit and the split tool', () => {
    const predict = setTaskChoice(base, 'predict', program)
    const two = take(addQuestion(predict, { id: 'q2', kind: 'steps', testCaseId: 'main' }))
    const changed = updateQuestion(two, { id: 'q2', kind: 'stateAfter', testCaseId: 'main', step: 3 })
    expect(changed.task?.type === 'predict' && changed.task.questions[1]).toEqual({
      id: 'q2',
      kind: 'stateAfter',
      testCaseId: 'main',
      step: 3,
    })
    expect(removeQuestion(changed, 'q2').task).toEqual(predict.task)
    expect(take(setMaxStates(base, 2)).maxStates).toBe(2)
    expect(setMaxStates(base, 0).ok).toBe(false)
    expect(setOfferSplit(base, false).offerSplit).toBe(false)
    expect(setOfferSplit(setOfferSplit(base, false), true).offerSplit).toBeUndefined()
  })

  it('gives a distinguish level two acceptors and no example words', () => {
    const acceptor = setLevelKind(base, 'acceptor', 'Hauptgarten', createWorld(5, 5))
    const a: Automaton = {
      kind: 'acceptor',
      startStateId: 's',
      states: [{ id: 's', name: 's', selectedSensors: ['blossomKind'], accepting: true }],
      transitions: [{ id: 't', from: 's', to: 's', conditions: { blossomKind: 'any' }, actions: ['move'] }],
    }
    const level = setDistinguishName(
      setTaskProgram(setTaskChoice(acceptor, 'distinguish', a), a, 1),
      0,
      'Mia',
    )
    expect(level.acceptor?.words).toEqual([])
    expect(level.task?.type === 'distinguish' && level.task.names).toEqual(['Mia', 'B'])
    expect(validateLevel(level).errors).toEqual([])
  })

  it('needs complete acceptors in help stages 1-3, so every word gets two verdicts', () => {
    const acceptor = setLevelKind(base, 'acceptor', 'Hauptgarten', createWorld(5, 5))
    const partial: Automaton = {
      kind: 'acceptor',
      startStateId: 's',
      states: [{ id: 's', name: 's', selectedSensors: ['blossomKind'], accepting: true }],
      transitions: [{ id: 't', from: 's', to: 's', conditions: { blossomKind: 'none' }, actions: ['move'] }],
    }
    const level = setTaskChoice(acceptor, 'distinguish', partial)
    expect(level.acceptor?.stage).toBe('explicit')
    expect(codesOf(validateLevel(level).errors)).toEqual(['TASK_SPEC_MISMATCH'])
  })

  it('belongs to the level semantics, so a change needs a new revision', () => {
    expect(levelSemantics(setTaskChoice(base, 'fix', program))).not.toBe(levelSemantics(base))
    expect(levelSemantics(take(setMaxStates(base, 3)))).not.toBe(levelSemantics(base))
  })

  it('direct control and a change of kind drop the task fields', () => {
    const fix = take(setMaxStates(setTaskChoice(base, 'fix', program), 2))
    const direct = setMode(fix, 'direct')
    expect([direct.start, direct.maxStates]).toEqual([undefined, undefined])
    const acceptor = setLevelKind(fix, 'acceptor', 'Hauptgarten', createWorld(5, 5))
    expect(acceptor.start).toBeUndefined()
  })
})

describe('sensors a level offers (PD-037, ADR-105)', () => {
  it('stores the chosen sensors in canonical order; all of them remove the field', () => {
    const level = take(setAllowedSensors(base, ['bonsaiFront', 'rockFront']))
    expect(level.allowedSensors).toEqual(['rockFront', 'bonsaiFront'])
    expect(validateLevel(level).errors).toEqual([])
    expect(take(setAllowedSensors(level, undefined)).allowedSensors).toBeUndefined()
    expect(take(setAllowedSensors(level, [...SENSORS])).allowedSensors).toBeUndefined()
  })

  it('belongs to the level semantics and only to program levels', () => {
    const level = take(setAllowedSensors(base, ['rockFront']))
    expect(levelSemantics(level)).not.toBe(levelSemantics(base))
    expect(setMode(level, 'direct').allowedSensors).toBeUndefined()
    expect(codesOf(validateLevel({ ...level, mode: 'direct' }).errors)).toContain('TASK_SPEC_MISMATCH')
  })

  it('a program selecting a withheld sensor is the error SENSOR_NOT_AVAILABLE', () => {
    const walker: Automaton = {
      startStateId: 'S0',
      states: [{ id: 'S0', name: 'Laufen', selectedSensors: ['rockFront', 'onBlossom'] }],
      transitions: [
        { id: 't1', from: 'S0', to: 'STOP', conditions: { rockFront: 'any', onBlossom: 'any' }, actions: [] },
      ],
    }
    const rules = programRulesOf(take(setAllowedSensors(base, ['rockFront'])))
    const errors = validateAutomaton(walker, undefined, rules).errors
    expect(errors.map((d) => [d.code, d.target, d.params])).toEqual([
      ['SENSOR_NOT_AVAILABLE', { kind: 'state', id: 'S0' }, { sensor: 'onBlossom' }],
    ])
    expect(validateAutomaton(walker).errors).toEqual([])
  })
})
