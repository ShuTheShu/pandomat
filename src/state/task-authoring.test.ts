// Authoring checks of „Level erstellen“ for the further task types (PD-034, diagnostics §5).
import { describe, expect, it } from 'vitest'
import references from '../../fixtures/levels/seed-reference-automata.json'
import { codesOf } from '../core/diagnostics'
import type { Automaton, Level } from '../core/types'
import { BUILTIN_LEVELS } from '../content/levels'
import type { ProjectDocument } from '../persistence/documents'
import { authoringDiagnostics, distinguishAnswer, programChoices, questionAnswer } from './task-authoring'

const level = (id: string): Level => {
  const found = BUILTIN_LEVELS.find((l) => l.id === id)
  if (found === undefined) throw new Error(`no level ${id}`)
  return found
}
const reference = (id: string): Automaton => {
  const found = (references.solutions as { levelId: string; automaton?: Automaton }[]).find(
    (s) => s.levelId === id,
  )
  if (found?.automaton === undefined) throw new Error(`no reference for ${id}`)
  return found.automaton
}

describe('authoringDiagnostics', () => {
  it('built-in levels have none: their start programs do not solve them, every question has an answer', () => {
    for (const id of ['L03-zwei-blueten', 'L57-ergaenze-bonsai', 'L54-was-passiert', 'L55-hoert-er-auf']) {
      expect(authoringDiagnostics(level(id)), id).toEqual([])
    }
  })

  it('warns when the start program of a „Finde den Fehler“ level already solves it', () => {
    const fix = level('L03-zwei-blueten')
    const start = fix.start
    if (start === undefined) throw new Error('L03 has a start program')
    const solved: Level = { ...fix, start: { ...start, automaton: reference(fix.id) } }
    expect(codesOf(authoringDiagnostics(solved))).toEqual(['START_ALREADY_SOLVES'])
    // A start that continues from another level is the learner's own program: never a warning.
    expect(authoringDiagnostics({ ...solved, start: { ...solved.start!, purpose: 'continue' } })).toEqual([])
  })

  it('reports a question without a defined answer (QUESTION_UNDEFINED)', () => {
    const predict = level('L54-was-passiert')
    if (predict.task?.type !== 'predict') throw new Error('L54 is a predict level')
    const first = predict.task.questions[0]!
    // „Wo steht der Panda nach Schritt 30?“ has no answer when the run is over long before.
    const late: Level = {
      ...predict,
      task: { ...predict.task, questions: [{ ...first, id: 'late', kind: 'stateAfter', step: 30 }] },
    }
    expect(codesOf(authoringDiagnostics(late))).toContain('QUESTION_UNDEFINED')
  })

  it('runs once per level object and again for a changed level', () => {
    const fix = level('L03-zwei-blueten')
    expect(authoringDiagnostics(fix)).toBe(authoringDiagnostics(fix))
    const changed: Level = { ...fix, metadata: { ...fix.metadata, title: 'Anders' } }
    expect(authoringDiagnostics(changed)).not.toBe(authoringDiagnostics(fix))
  })

  it('checks nothing while the level itself has errors', () => {
    const broken: Level = { ...level('L03-zwei-blueten'), testCases: [] }
    expect(authoringDiagnostics(broken)).toEqual([])
  })
})

describe('questionAnswer', () => {
  it('shows the author the answer the given program gives right now', () => {
    const predict = level('L54-was-passiert')
    if (predict.task?.type !== 'predict') throw new Error('L54 is a predict level')
    const endCell = predict.task.questions.find((q) => q.kind === 'endCell')!
    // A program that stops at once ends where the panda starts in the main world (3,1).
    const stopAtOnce: Automaton = {
      startStateId: 's1',
      states: [{ id: 's1', name: 'Zustand 1', selectedSensors: [] }],
      transitions: [{ id: 't1', from: 's1', to: 'STOP', conditions: {}, actions: [] }],
    }
    const changed: Level = { ...predict, task: { ...predict.task, program: stopAtOnce } }
    expect(questionAnswer(changed, endCell)).toEqual({ ok: true, answer: '3,1' })
    expect(questionAnswer(changed, { ...endCell, testCaseId: 'missing' }).ok).toBe(false)
  })
})

describe('distinguishAnswer and programChoices', () => {
  it('gives the answer of a distinguish level only', () => {
    expect(distinguishAnswer(level('L63-gleich-oder-verschieden'))).toBeDefined()
    expect(distinguishAnswer(level('L03-zwei-blueten'))).toBeUndefined()
  })

  it('offers saved programs of the level kind only', () => {
    const mealy = reference('L03-zwei-blueten')
    const hasReference = (id: string) =>
      (references.solutions as { levelId: string; automaton?: Automaton }[]).some(
        (s) => s.levelId === id && s.automaton !== undefined,
      )
    const acceptorLevel = BUILTIN_LEVELS.find((l) => l.mode === 'acceptor' && hasReference(l.id))!
    const acceptor = reference(acceptorLevel.id)
    const project = (id: string, automaton: Automaton): ProjectDocument => ({
      format: 'pandomat-project',
      schemaVersion: 1,
      id,
      title: id,
      automaton,
    })
    const projects = [project('p-mealy', mealy), project('p-acceptor', acceptor)]
    expect(programChoices(projects, level('L03-zwei-blueten')).map((c) => c.id)).toEqual(['p-mealy'])
    expect(programChoices(projects, acceptorLevel).map((c) => c.id)).toEqual(['p-acceptor'])
  })
})
