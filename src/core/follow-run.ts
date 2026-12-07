// „Mitlaufen“ (follow along, PD-085): the learner fills in the Lauf-Tabelle of a given acceptor one
// column at a time – where the runs are after each symbol – and finally says whether a Ja-state is
// in the last column. Only the next column is open; everything before it stays on the screen, so
// nothing has to be kept in mind but one step. The same set semantics as the engine (`nfa.ts`):
// with one next state per symbol a column holds one state, with several it holds a set.
// A wrong cell is explained by the first mistake in it (`setMistakes`), as in the „Zustandstabelle“.
import { NO_STATE, setAnswer } from './answers'
import { findState } from './automaton'
import { ordered, readSymbol, rulesFor, setsOf, setVerdict } from './nfa'
import type { Automaton, Level, Verdict, Word, WordSymbol } from './types'

/** At most this many symbols per word: the table must fit on a phone and be filled in by hand. */
export const FOLLOW_WORD_MAX = 8
/** At most this many answers per level (cells and ends of all words); `project-v1` stores 64. */
export const FOLLOW_ANSWERS_MAX = 48

/** The answer id of column `column` (symbols read, 1 … word length) of word `wordId`. */
export const followCellId = (wordId: string, column: number): string => `f-${wordId}-${String(column)}`
/** The answer id of „Ja-Zustand dabei?“ after the last column of word `wordId`. */
export const followEndId = (wordId: string): string => `f-${wordId}-end`

/** The columns of a word: the set after 0, 1, … symbols, and the verdict at the end. */
export interface FollowColumns {
  /** Column 0 is the start set (given); the list ends early at the first empty set. */
  readonly sets: readonly (readonly string[])[]
  readonly verdict: Verdict
}

/** The sets of `word` column by column; after an empty set nothing more is read. */
export function followColumns(program: Automaton, word: Word): FollowColumns {
  const { start, steps } = setsOf(program, word)
  const sets = [start.states, ...steps.map((s) => s.to)]
  const read = sets.length - 1 === word.length
  return { sets, verdict: read ? setVerdict(program, sets.at(-1) ?? []) : 'reject' }
}

export interface FollowProgress {
  /** Columns 1 … `confirmed` are right; the next column is the open one. */
  readonly confirmed: number
  /** Columns to fill in (1 … `columns`); fewer than the word length if no state is left. */
  readonly columns: number
  /** „Ja-Zustand dabei?“ is right (it only counts once every column is). */
  readonly endRight: boolean
  /** Every column and the end are right: this word is done. */
  readonly done: boolean
}

/** How far the learner got with one word, for the answers at the last „Prüfen“. */
export function followProgress(
  columns: FollowColumns,
  wordId: string,
  checked: Readonly<Record<string, string>>,
): FollowProgress {
  const answerOf = (id: string) => (Object.hasOwn(checked, id) ? checked[id] : undefined)
  const count = columns.sets.length - 1
  let confirmed = 0
  while (confirmed < count) {
    const expected = setAnswer(columns.sets[confirmed + 1] ?? [])
    if (answerOf(followCellId(wordId, confirmed + 1)) !== expected) break
    confirmed++
  }
  const endRight = confirmed === count && answerOf(followEndId(wordId)) === columns.verdict
  return { confirmed, columns: count, endRight, done: endRight }
}

/** Why a cell is wrong: a state that is missing, or one that is too much. */
export type SetMistake =
  /** `state` belongs in the cell: `from` reads the symbol into it, or jumps there (`jump`). */
  | { readonly kind: 'missing'; readonly state: string; readonly from: string; readonly jump: boolean }
  /** `state` was in the set but has no rule for the symbol: its runs are over. */
  | { readonly kind: 'over'; readonly state: string }
  /** No rule of the set leads to `state` with this symbol. */
  | { readonly kind: 'extra'; readonly state: string }

/**
 * The mistakes in the answer `answer` for the set after reading `symbol` in the set `from`:
 * missing states first (each with the rule that reaches it), then the states that are too much.
 * Empty if the answer is right.
 */
export function setMistakes(
  program: Automaton,
  from: readonly string[],
  symbol: WordSymbol,
  answer: readonly string[],
): SetMistake[] {
  const step = readSymbol(program, from, symbol)
  const given = new Set(answer)
  const expected = new Set(step.to)
  const mistakes: SetMistake[] = []
  for (const state of step.to) {
    if (given.has(state)) continue
    const move = step.via[state]
    const jump = move !== undefined && !step.moves.includes(move)
    mistakes.push({ kind: 'missing', state, from: move?.from ?? state, jump })
  }
  for (const state of program.states.map((s) => s.id)) {
    if (!given.has(state) || expected.has(state)) continue
    const over = step.from.includes(state) && rulesFor(program, state, symbol).length === 0
    mistakes.push(over ? { kind: 'over', state } : { kind: 'extra', state })
  }
  return mistakes
}

/** Why „Ja-Zustand dabei?“ is wrong: the Ja-state in the set, or none for a „Ja“. */
export type EndMistake =
  { readonly kind: 'yesState'; readonly state: string } | { readonly kind: 'noYesState' }

/** The mistake of the answer `answer` to „Ja-Zustand dabei?“ for the set `set`; undefined if right. */
export function endMistake(
  program: Automaton,
  set: readonly string[],
  answer: Verdict,
): EndMistake | undefined {
  if (setVerdict(program, set) === answer) return undefined
  const yes = set.find((id) => findState(program, id)?.accepting === true)
  return yes === undefined ? { kind: 'noYesState' } : { kind: 'yesState', state: yes }
}

/** The columns of word `wordId` of a „Mitlaufen“ level; undefined for any other level or word. */
export function followColumnsOf(level: Level, wordId: string): FollowColumns | undefined {
  const task = level.task
  const entry = level.acceptor?.words.find((w) => w.id === wordId)
  if (task?.type !== 'followRun' || entry === undefined) return undefined
  return followColumns(task.program, entry.word)
}

/** Every word of the level is done: the level is completed. */
export function followDone(level: Level, checked: Readonly<Record<string, string>>): boolean {
  const words = level.acceptor?.words ?? []
  return (
    level.task?.type === 'followRun' &&
    words.length > 0 &&
    words.every((w) => {
      const columns = followColumnsOf(level, w.id)
      return columns !== undefined && followProgress(columns, w.id, checked).done
    })
  )
}

/** The first word that is not done yet (in the order of the words), or undefined. */
export function followOpenWord(level: Level, checked: Readonly<Record<string, string>>): string | undefined {
  return level.acceptor?.words.find((w) => {
    const columns = followColumnsOf(level, w.id)
    return columns !== undefined && !followProgress(columns, w.id, checked).done
  })?.id
}

/** The open cell of a word: the next column, or the end once every column is right. */
export interface FollowOpenCell {
  readonly id: string
  /** `true`: „Ja-Zustand dabei?“; otherwise the column `column`. */
  readonly end: boolean
  readonly column: number
}

export function followOpenCell(
  level: Level,
  wordId: string,
  checked: Readonly<Record<string, string>>,
): FollowOpenCell | undefined {
  const columns = followColumnsOf(level, wordId)
  if (columns === undefined) return undefined
  const progress = followProgress(columns, wordId, checked)
  if (progress.done) return undefined
  if (progress.confirmed === progress.columns)
    return { id: followEndId(wordId), end: true, column: progress.columns }
  const column = progress.confirmed + 1
  return { id: followCellId(wordId, column), end: false, column }
}

/** The answer after ticking or unticking `stateId`: with one next state per symbol it replaces the answer. */
export function toggledSet(
  program: Automaton,
  answer: string | undefined,
  stateId: string,
  single: boolean,
): string {
  if (stateId === NO_STATE) return answer === NO_STATE ? '' : NO_STATE
  const current = answer === undefined || answer === '' || answer === NO_STATE ? [] : answer.split(',')
  if (single) return current.length === 1 && current[0] === stateId ? '' : stateId
  const next = current.includes(stateId) ? current.filter((id) => id !== stateId) : [...current, stateId]
  return next.length === 0 ? '' : ordered(program, next).join(',')
}

/**
 * „Zeig mir die Pfeile“ (PD-085): the rules and jumps the open column follows – from the states of
 * the last right column with the next symbol. Empty when the end is open or the word is done.
 */
export function followHintIds(
  level: Level,
  wordId: string,
  checked: Readonly<Record<string, string>>,
): readonly string[] {
  const open = followOpenCell(level, wordId, checked)
  const columns = followColumnsOf(level, wordId)
  const word = level.acceptor?.words.find((w) => w.id === wordId)?.word
  if (open === undefined || open.end || columns === undefined || word === undefined) return []
  if (level.task?.type !== 'followRun') return []
  const symbol = word[open.column - 1]
  if (symbol === undefined) return []
  const step = readSymbol(level.task.program, columns.sets[open.column - 1] ?? [], symbol)
  return [...step.moves, ...step.jumps].map((m) => m.transitionId)
}
