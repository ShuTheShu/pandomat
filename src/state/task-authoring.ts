// Authoring the further task types in „Level erstellen“ (PD-034, concept §5.5): checks that need runs
// of the given programs, the live answers of questions, and the programs an author can take over.
// The UI must not import the simulation layer (ADR-019), so it asks here.
import { isAcceptor } from '../core/automaton'
import { warning, type Diagnostic } from '../core/diagnostics'
import { levelMode, type Automaton, type Level, type Question } from '../core/types'
import type { ProjectDocument } from '../persistence/documents'
import { distinguishSolution, type DistinguishAnswer } from '../simulation/distinguish'
import { checkLevel } from '../simulation/level-checker'
import { expectedAnswer, undefinedQuestions, type ExpectedAnswer } from '../simulation/prediction'
import { validateLevel } from '../core/level'

/** Levels are immutable values: the runs behind a level's diagnostics are done once per level. */
const authoring = new WeakMap<Level, readonly Diagnostic[]>()

/**
 * Diagnostics beyond `validateLevel`: questions without a defined answer (`QUESTION_UNDEFINED`) and a
 * start program of a „Finde den Fehler“ or „Ergänze das Programm“ level that already solves it. The
 * level editor asks on every render; the result is computed once per level object.
 */
export function authoringDiagnostics(level: Level): readonly Diagnostic[] {
  let diagnostics = authoring.get(level)
  if (diagnostics === undefined) {
    diagnostics = computeAuthoringDiagnostics(level)
    authoring.set(level, diagnostics)
  }
  return diagnostics
}

function computeAuthoringDiagnostics(level: Level): Diagnostic[] {
  if (validateLevel(level).errors.length > 0) return []
  const start = level.start
  const solves =
    start !== undefined && start.purpose !== 'continue'
      ? (() => {
          const check = checkLevel(level, start.automaton)
          return check.ok && check.check.completed
        })()
      : false
  return [
    ...undefinedQuestions(level),
    ...(solves ? [warning('START_ALREADY_SOLVES', { kind: 'level', id: level.id })] : []),
  ]
}

/** The answer the question has right now (shown live to the author). */
export function questionAnswer(level: Level, question: Question): ExpectedAnswer {
  return expectedAnswer(level, question)
}

/** The shortest distinguishing word or „same“; undefined while the level is not valid. */
export function distinguishAnswer(level: Level): DistinguishAnswer | undefined {
  if (level.task?.type !== 'distinguish' || validateLevel(level).errors.length > 0) return undefined
  return distinguishSolution(level)
}

export interface ProgramChoice {
  readonly id: string
  readonly title: string
  readonly automaton: Automaton
}

/** Saved programs of the level's kind (sandbox projects and level projects) an author can take over. */
export function programChoices(projects: readonly ProjectDocument[], level: Level): ProgramChoice[] {
  const acceptor = levelMode(level) === 'acceptor'
  return projects
    .filter((p) => isAcceptor(p.automaton) === acceptor)
    .map((p) => ({ id: p.id, title: p.title, automaton: p.automaton }))
}
