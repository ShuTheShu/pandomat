// „Lauf finden“ as a table (PD-097): the learner writes runs into the Lauf-Tabelle, one row per run
// and one step at a time, instead of playing them in the debugger. Every step is checked against the
// automaton before it is written, so a row holds only moves the automaton can make. „Finde einen
// Lauf zum Ja“ needs one row that reads the whole word and ends in a Ja-state; „Finde alle Läufe“
// (PD-088) needs every run of the word once. The runs are those of `runsOf` (`nfa.ts`): a run stops
// when its state has no rule for the next symbol and no jump; at the end of the word it may still
// jump, and ending there is a run of its own.
import { findState } from './automaton'
import { isJump, jumpsFrom, runsOf, rulesFor, type RunPath } from './nfa'
import type { Automaton, Level, Word, WordSymbol } from './types'

/** The answer id of row `n` (1, 2, …) of word `wordId`. */
export const runRowId = (wordId: string, n: number): string => `run-${wordId}-${String(n)}`

/** One step a row can take: read the next symbol into a state, jump to a state, stop, or end. */
export type RunChoice =
  | { readonly kind: 'read'; readonly to: string }
  | { readonly kind: 'jump'; readonly to: string }
  /** „hört auf“: no rule for the next symbol and no jump left – the run is over. */
  | { readonly kind: 'over' }
  /** „Lauf endet hier“: the word is read, and the run takes no further jump. */
  | { readonly kind: 'end' }

const OVER = '!'
const END = '.'
const JUMP = '>'

/** A row as an answer: the start state, then one token per step („a,a,>b,b“, „a,>b,!“). */
export function rowAnswer(start: string, choices: readonly RunChoice[]): string {
  return [start, ...choices.map(tokenOf)].join(',')
}

function tokenOf(choice: RunChoice): string {
  switch (choice.kind) {
    case 'read':
      return choice.to
    case 'jump':
      return `${JUMP}${choice.to}`
    case 'over':
      return OVER
    case 'end':
      return END
  }
}

function choiceOf(token: string): RunChoice {
  if (token === OVER) return { kind: 'over' }
  if (token === END) return { kind: 'end' }
  if (token.startsWith(JUMP)) return { kind: 'jump', to: token.slice(JUMP.length) }
  return { kind: 'read', to: token }
}

/** The steps of a row after its start state. */
export const rowChoices = (row: string): RunChoice[] => row.split(',').slice(1).map(choiceOf)

/** Where a row stands: its state, how many symbols it has read, and whether it is finished. */
export interface RowPosition {
  readonly state: string
  /** Symbols read so far (0 … word length). */
  readonly position: number
  /** States the run was in since its last symbol: it never jumps back to one of them. */
  readonly here: readonly string[]
  /** The states of the row per column (position 0 … word length), more than one after a jump. */
  readonly cells: readonly (readonly string[])[]
  /** `accept`/`reject`: the run read the whole word; `over`: it stopped early. Missing: open. */
  readonly outcome?: 'accept' | 'reject' | 'over'
}

/** The jumps the run may still take where it stands. */
function openJumps(a: Automaton, state: string, here: readonly string[]): string[] {
  return jumpsFrom(a, state)
    .map((t) => t.to)
    .filter((to) => !here.includes(to))
}

const verdictIn = (a: Automaton, state: string): 'accept' | 'reject' =>
  findState(a, state)?.accepting === true ? 'accept' : 'reject'

/**
 * The position of a row of `word`. A row is finished by „hört auf“ or „Lauf endet hier“, or when it
 * has read the whole word and cannot jump any more.
 */
export function rowPosition(a: Automaton, word: Word, row: string): RowPosition {
  const start = row.split(',')[0] ?? a.startStateId
  let state = start
  let position = 0
  let here = [start]
  const cells: string[][] = Array.from({ length: word.length + 1 }, () => [])
  cells[0]?.push(start)
  let outcome: RowPosition['outcome']
  for (const choice of rowChoices(row)) {
    if (choice.kind === 'over') outcome = 'over'
    else if (choice.kind === 'end') outcome = verdictIn(a, state)
    else {
      state = choice.to
      if (choice.kind === 'read') {
        position += 1
        here = [state]
      } else here = [...here, state]
      cells[position]?.push(state)
    }
  }
  if (outcome === undefined && position === word.length && openJumps(a, state, here).length === 0)
    outcome = verdictIn(a, state)
  return { state, position, here, cells, ...(outcome === undefined ? {} : { outcome }) }
}

/** Why a step cannot be taken. */
export type ChoiceMistake =
  /** The state has no rule for the symbol. */
  | { readonly kind: 'noRule'; readonly state: string; readonly symbol: WordSymbol }
  /** The state has rules for the symbol, but none to `to`. */
  | { readonly kind: 'wrongTarget'; readonly state: string; readonly symbol: WordSymbol; readonly to: string }
  /** The whole word is read: nothing is left to read or to stop at. */
  | { readonly kind: 'wordRead' }
  /** The state has no jump to `to` (or the run was in `to` already since its last symbol). */
  | { readonly kind: 'noJump'; readonly state: string; readonly to: string }
  /** „hört auf“, but the state has a rule for the symbol. */
  | { readonly kind: 'notOver'; readonly state: string; readonly symbol: WordSymbol }
  /** „hört auf“, but the state can still jump. */
  | { readonly kind: 'canJump'; readonly state: string }
  /** „Lauf endet hier“ before the word is read. */
  | { readonly kind: 'notEnd' }

/** The mistake of taking `choice` next in `row`, or undefined if the automaton can do that. */
export function choiceMistake(
  a: Automaton,
  word: Word,
  row: string,
  choice: RunChoice,
): ChoiceMistake | undefined {
  const { state, position, here } = rowPosition(a, word, row)
  const symbol = word[position]
  switch (choice.kind) {
    case 'read': {
      if (symbol === undefined) return { kind: 'wordRead' }
      const rules = rulesFor(a, state, symbol)
      if (rules.length === 0) return { kind: 'noRule', state, symbol }
      return rules.some((t) => t.to === choice.to)
        ? undefined
        : { kind: 'wrongTarget', state, symbol, to: choice.to }
    }
    case 'jump':
      return openJumps(a, state, here).includes(choice.to)
        ? undefined
        : { kind: 'noJump', state, to: choice.to }
    case 'over':
      if (symbol === undefined) return { kind: 'wordRead' }
      if (rulesFor(a, state, symbol).length > 0) return { kind: 'notOver', state, symbol }
      return openJumps(a, state, here).length > 0 ? { kind: 'canJump', state } : undefined
    case 'end':
      return symbol === undefined ? undefined : { kind: 'notEnd' }
  }
}

/** The row with one more step. */
export const withChoice = (row: string, choice: RunChoice): string => `${row},${tokenOf(choice)}`

/** The row one step back; the start state stays. */
export function stepBack(row: string): string {
  const tokens = row.split(',')
  return tokens.length <= 1 ? row : tokens.slice(0, -1).join(',')
}

/** A finished row as a run: the same key for the same moves, whether it ended by itself or not. */
export const rowKey = (row: string): string =>
  row
    .split(',')
    .filter((t) => t !== END)
    .join(',')

/** The key of a run of `runsOf`, in the form of `rowKey`. */
export function runKey(a: Automaton, run: RunPath): string {
  const jumps = new Set(a.transitions.filter(isJump).map((t) => t.id))
  const steps = run.moves.map((m) => (jumps.has(m.transitionId) ? `${JUMP}${m.to}` : m.to))
  return [run.states[0] ?? a.startStateId, ...steps, ...(run.over ? [OVER] : [])].join(',')
}

/** Every run of the word as a key, in program order. */
export const runKeysOf = (a: Automaton, word: Word): string[] => runsOf(a, word).runs.map((r) => runKey(a, r))

/** The rows of a word: answers `run-{word}-1`, `-2`, … up to the first missing one. */
export function rowsOf(answers: Readonly<Record<string, string>>, wordId: string): string[] {
  const rows: string[] = []
  for (let n = 1; ; n++) {
    const id = runRowId(wordId, n)
    const row = Object.hasOwn(answers, id) ? answers[id] : undefined
    if (row === undefined || row === '') return rows
    rows.push(row)
  }
}

/** How far the learner got with one word. */
export interface WordRuns {
  /** The rows written so far; the last one is the open one unless the word is done. */
  readonly rows: readonly string[]
  /** The runs the word has (`all`), or 1 for a run to Ja. */
  readonly total: number
  /** Distinct finished rows that count: every run once (`all`), or a run to Ja. */
  readonly found: number
  readonly done: boolean
  /** The last row is finished but does not count: it ends without Ja (one run), or repeats a row. */
  readonly lastProblem?:
    | { readonly kind: 'noYes'; readonly outcome: 'reject' | 'over'; readonly state: string }
    | { readonly kind: 'again'; readonly row: number }
}

/** The task of a „Lauf finden“ level, or undefined for any other level. */
function findTask(level: Level) {
  return level.task?.type === 'findRun' ? level.task : undefined
}

export function wordRuns(level: Level, wordId: string, answers: Readonly<Record<string, string>>): WordRuns {
  const task = findTask(level)
  const word = level.acceptor?.words.find((w) => w.id === wordId)?.word ?? []
  const program = task?.program
  const all = task?.all === true
  const written = rowsOf(answers, wordId)
  const rows = written.length === 0 && program !== undefined ? [program.startStateId] : written
  if (program === undefined) return { rows, total: 1, found: 0, done: false }
  const keys = all ? new Set(runKeysOf(program, word)) : undefined
  const counted = new Set<string>()
  let lastProblem: WordRuns['lastProblem']
  rows.forEach((row, i) => {
    const position = rowPosition(program, word, row)
    if (position.outcome === undefined) return
    const key = rowKey(row)
    const last = i === rows.length - 1
    if (keys === undefined) {
      if (position.outcome === 'accept') counted.add(key)
      else if (last)
        lastProblem = {
          kind: 'noYes',
          outcome: position.outcome === 'over' ? 'over' : 'reject',
          state: position.state,
        }
      return
    }
    if (counted.has(key)) {
      if (last) lastProblem = { kind: 'again', row: rows.findIndex((r) => rowKey(r) === key) + 1 }
      return
    }
    if (keys.has(key)) counted.add(key)
  })
  const total = keys?.size ?? 1
  const found = counted.size
  return { rows, total, found, done: found >= total, ...(lastProblem === undefined ? {} : { lastProblem }) }
}

/** Every word of the level is done: the level is completed. */
export function findRunDone(level: Level, answers: Readonly<Record<string, string>>): boolean {
  const words = level.acceptor?.words ?? []
  return (
    findTask(level) !== undefined &&
    words.length > 0 &&
    words.every((w) => wordRuns(level, w.id, answers).done)
  )
}

/** The first word that is not done yet (in the order of the words), or undefined. */
export function findRunOpenWord(level: Level, answers: Readonly<Record<string, string>>): string | undefined {
  return level.acceptor?.words.find((w) => !wordRuns(level, w.id, answers).done)?.id
}

/**
 * The answers after a step of the open row: the step is written if the automaton can take it.
 * Returns the mistake instead if it cannot, and nothing changes once the word is done.
 */
export function takeChoice(
  level: Level,
  wordId: string,
  answers: Readonly<Record<string, string>>,
  choice: RunChoice,
): { readonly answers: Readonly<Record<string, string>> } | { readonly mistake: ChoiceMistake } | undefined {
  const task = findTask(level)
  const word = level.acceptor?.words.find((w) => w.id === wordId)?.word
  const runs = wordRuns(level, wordId, answers)
  const row = runs.rows.at(-1)
  if (task === undefined || word === undefined || row === undefined || runs.done) return undefined
  if (rowPosition(task.program, word, row).outcome !== undefined) return undefined
  const mistake = choiceMistake(task.program, word, row, choice)
  if (mistake !== undefined) return { mistake }
  return { answers: { ...answers, [runRowId(wordId, runs.rows.length)]: withChoice(row, choice) } }
}

/** The answers with the open row one step back (a finished row opens again). */
export function backAnswers(
  level: Level,
  wordId: string,
  answers: Readonly<Record<string, string>>,
): Readonly<Record<string, string>> {
  const runs = wordRuns(level, wordId, answers)
  const row = runs.rows.at(-1)
  if (row === undefined || runs.done) return answers
  return { ...answers, [runRowId(wordId, runs.rows.length)]: stepBack(row) }
}

/** The answers with a new row for the next run (`all`): only after a finished row that counts. */
export function nextRowAnswers(
  level: Level,
  wordId: string,
  answers: Readonly<Record<string, string>>,
): Readonly<Record<string, string>> {
  const task = findTask(level)
  const word = level.acceptor?.words.find((w) => w.id === wordId)?.word
  const runs = wordRuns(level, wordId, answers)
  const row = runs.rows.at(-1)
  if (task?.all !== true || word === undefined || row === undefined || runs.done) return answers
  if (rowPosition(task.program, word, row).outcome === undefined || runs.lastProblem !== undefined)
    return answers
  return {
    ...answers,
    [runRowId(wordId, runs.rows.length)]: row,
    [runRowId(wordId, runs.rows.length + 1)]: task.program.startStateId,
  }
}
