// „Zustandstabelle“ (state table, PD-083): the sets of states of an acceptor, one row
// per set, as the learner fills it in before building the automaton with one rule per symbol. A row
// says, for every symbol, which set the runs reach, and whether a Ja-state is in the set. The
// columns have the order of the rule table, bamboo first and the gap last (PD-095). The rows are the
// sets reachable from the start set, in a fixed order: the start set first, then each new set in the
// order of the rows and of the columns that first reach it (breadth first). That order numbers the
// cells of the learner's answers, so it never depends on the order of filling in.
import { tableSymbolOrder } from './acceptor'
import { setAnswer } from './answers'
import { jumpClosure, ordered, readSymbol, rulesFor, setVerdict, startSet } from './nfa'
import type { Automaton, Level, WordSymbol } from './types'

/** At most this many rows: a table must fit on a phone and be filled in by hand. */
export const STATE_TABLE_ROWS_MAX = 8

export interface StateTableRow {
  /** The set of states, ids in program order; empty for „Kein Zustand“. */
  readonly set: readonly string[]
  /** For every symbol of the alphabet: the row reached by reading it. */
  readonly next: readonly number[]
  /** A Ja-state is in the set: the state built from this row says Ja at the end of the word. */
  readonly accepting: boolean
}

export interface StateTable {
  /** The symbols in the order of the columns: bamboo first, the gap last (PD-095). */
  readonly alphabet: readonly WordSymbol[]
  readonly rows: readonly StateTableRow[]
}

const keyOf = (set: readonly string[]): string => set.join(',')

/**
 * The full table of `program` over `symbols` (in any order; the columns are ordered by
 * `tableSymbolOrder`), or `undefined` if it would have more than `rowsMax` rows (then the level is
 * too big to fill in by hand).
 */
export function stateTable(
  program: Automaton,
  symbols: readonly WordSymbol[],
  rowsMax: number = STATE_TABLE_ROWS_MAX,
): StateTable | undefined {
  const alphabet = tableSymbolOrder(symbols)
  const sets: string[][] = [[...startSet(program).states]]
  const index = new Map<string, number>([[keyOf(sets[0] ?? []), 0]])
  const next: number[][] = []
  // An array iterator also visits the rows pushed while it runs.
  for (const from of sets) {
    next.push(
      alphabet.map((symbol) => {
        const to = ordered(program, readSymbol(program, from, symbol).to)
        const key = keyOf(to)
        const known = index.get(key)
        if (known !== undefined) return known
        index.set(key, sets.length)
        sets.push(to)
        return sets.length - 1
      }),
    )
    if (sets.length > rowsMax) return undefined
  }
  return {
    alphabet,
    rows: sets.map((set, i) => ({
      set,
      next: next[i] ?? [],
      accepting: setVerdict(program, set) === 'accept',
    })),
  }
}

/** The answer id of the cell „row, symbol“ (the set reached) and of the row's Ja column. */
export const tableCellId = (row: number, symbol: WordSymbol): string => `r${String(row)}-${symbol}`
export const tableEndId = (row: number): string => `r${String(row)}-end`

/** Answer of the Ja column: the same words as a verdict question. */
export const TABLE_YES = 'accept'
export const TABLE_NO = 'reject'

/** The expected answer of every cell, by answer id (sets in the answer form of `statesAfter`). */
export function tableAnswers(table: StateTable): ReadonlyMap<string, string> {
  const answers = new Map<string, string>()
  table.rows.forEach((row, i) => {
    table.alphabet.forEach((symbol, s) => {
      answers.set(tableCellId(i, symbol), setAnswer(table.rows[row.next[s] ?? 0]?.set ?? []))
    })
    answers.set(tableEndId(i), row.accepting ? TABLE_YES : TABLE_NO)
  })
  return answers
}

export interface TableProgress {
  /** Rows the learner has reached: the start row, and every row a correct cell leads to. */
  readonly shown: readonly number[]
  /** Answer ids of the shown rows whose answer is correct. */
  readonly correct: ReadonlySet<string>
  /** Every row shown and every cell of it correct: the table is complete (the level is solved). */
  readonly complete: boolean
}

/**
 * Which rows the learner has reached and which cells are right, for the given answers. A row
 * appears once a correct cell leads to its set (PD-083: new rows come by themselves); wrong or
 * empty cells lead nowhere. A fixpoint: a correct cell in a new row can show a further row.
 */
export function tableProgress(table: StateTable, answers: Readonly<Record<string, string>>): TableProgress {
  const expected = tableAnswers(table)
  const isRight = (id: string) => {
    const answer = Object.hasOwn(answers, id) ? answers[id] : undefined
    return answer !== undefined && answer !== '' && answer === expected.get(id)
  }
  const shown = new Set<number>([0])
  const correct = new Set<string>()
  const todo = [0]
  for (const row of todo) {
    table.alphabet.forEach((symbol, s) => {
      const id = tableCellId(row, symbol)
      if (!isRight(id)) return
      correct.add(id)
      const target = table.rows[row]?.next[s]
      if (target !== undefined && !shown.has(target)) {
        shown.add(target)
        todo.push(target)
      }
    })
    if (isRight(tableEndId(row))) correct.add(tableEndId(row))
  }
  const complete = shown.size === table.rows.length && correct.size === expected.size
  return { shown: [...shown].sort((a, b) => a - b), correct, complete }
}

/**
 * Every row is one state or none (PD-087): the table of an automaton with one next state per
 * symbol. Then a cell is one choice, and the rows are the states themselves.
 */
export const singleTable = (table: StateTable): boolean => table.rows.every((row) => row.set.length <= 1)

/** The name of a row: the names of its states joined by „+“ („A+B“), as the states of the DFA. */
export const rowName = (set: readonly string[], noState: string, nameOf: (id: string) => string): string =>
  set.length === 0 ? noState : set.map(nameOf).join('+')

// „Sprungtabelle“ (jump table, PD-098): the step before removing the jumps. One fixed row per
// state: every state a run reaches from it without reading (the state itself and the targets of its
// jumps, also of jumps in a row), then for every symbol where the rules of those states lead – the
// jumps after reading do not count, as the state built from the row reads only – and whether one of
// them is a Ja-state. Each row is the state of the automaton without jumps (ADR-148).

export interface JumpTableRow {
  readonly state: string
  /** The states reachable without reading, the row's own state included, in program order. */
  readonly reach: readonly string[]
  /** For every symbol of the table: where the reading rules of `reach` lead, in program order. */
  readonly next: readonly (readonly string[])[]
  /** A Ja-state is in `reach`: the state says Ja at the end of the word. */
  readonly accepting: boolean
}

export interface JumpTable {
  /** The symbols in the order of the columns: bamboo first, the gap last (PD-095). */
  readonly alphabet: readonly WordSymbol[]
  readonly rows: readonly JumpTableRow[]
}

/** The jump table of `program`, one row per state; `undefined` if it has more than `rowsMax` states. */
export function jumpTable(
  program: Automaton,
  symbols: readonly WordSymbol[],
  rowsMax: number = STATE_TABLE_ROWS_MAX,
): JumpTable | undefined {
  if (program.states.length > rowsMax) return undefined
  const alphabet = tableSymbolOrder(symbols)
  return {
    alphabet,
    rows: program.states.map(({ id }) => {
      const reach = jumpClosure(program, [id]).states
      return {
        state: id,
        reach,
        next: alphabet.map((symbol) =>
          ordered(
            program,
            reach.flatMap((from) => rulesFor(program, from, symbol).map((t) => t.to)),
          ),
        ),
        accepting: setVerdict(program, reach) === 'accept',
      }
    }),
  }
}

/** The answer id of the column „Ohne Lesen erreichbar“ of a row. */
export const tableReachId = (row: number): string => `r${String(row)}-reach`

/** The expected answer of every cell of the jump table, by answer id. */
export function jumpTableAnswers(table: JumpTable): ReadonlyMap<string, string> {
  const answers = new Map<string, string>()
  table.rows.forEach((row, i) => {
    answers.set(tableReachId(i), setAnswer(row.reach))
    table.alphabet.forEach((symbol, s) => {
      answers.set(tableCellId(i, symbol), setAnswer(row.next[s] ?? []))
    })
    answers.set(tableEndId(i), row.accepting ? TABLE_YES : TABLE_NO)
  })
  return answers
}

/** Every row is there from the start; the table is complete once every cell is right. */
export function jumpTableProgress(
  table: JumpTable,
  answers: Readonly<Record<string, string>>,
): TableProgress {
  const correct = new Set<string>()
  for (const [id, expected] of jumpTableAnswers(table)) {
    const answer = Object.hasOwn(answers, id) ? answers[id] : undefined
    if (answer === expected) correct.add(id)
  }
  return {
    shown: table.rows.map((_, i) => i),
    correct,
    complete: correct.size === table.rows.length * (table.alphabet.length + 2),
  }
}

/** The table a „Zustandstabelle“ task asks for: the sets (PD-083) or, with `table: 'jumps'`, the states. */
export type TaskTable =
  | { readonly kind: 'sets'; readonly table: StateTable }
  | { readonly kind: 'jumps'; readonly table: JumpTable }

export function taskTable(level: Level): TaskTable | undefined {
  const task = level.task
  const alphabet = level.acceptor?.alphabet
  if (task?.type !== 'stateTable' || alphabet === undefined) return undefined
  if (task.table === 'jumps') {
    const table = jumpTable(task.program, alphabet)
    return table === undefined ? undefined : { kind: 'jumps', table }
  }
  const table = stateTable(task.program, alphabet)
  return table === undefined ? undefined : { kind: 'sets', table }
}

/** The learner's progress in the table of a „Zustandstabelle“ task, whatever its form. */
export const taskTableProgress = (
  table: TaskTable,
  answers: Readonly<Record<string, string>>,
): TableProgress =>
  table.kind === 'jumps' ? jumpTableProgress(table.table, answers) : tableProgress(table.table, answers)

/** What is wrong in a cell of the jump table: the first mistake is named (PD-085). */
export type JumpCellMistake =
  /** „Ohne Lesen erreichbar“ without the row's own state. */
  | { readonly kind: 'missingSelf'; readonly state: string }
  /** „Ohne Lesen erreichbar“ without the target of a jump from `from`. */
  | { readonly kind: 'missingJump'; readonly state: string; readonly from: string }
  /** „Ohne Lesen erreichbar“ with a state no jump leads to. */
  | { readonly kind: 'notReachable'; readonly state: string }
  /** A symbol column without the target of a rule of `from`. */
  | { readonly kind: 'missing'; readonly state: string; readonly from: string }
  /** A symbol column with a state that only a jump after reading reaches. */
  | { readonly kind: 'afterJump'; readonly state: string }
  /** A symbol column with a state no rule of the row leads to. */
  | { readonly kind: 'extra'; readonly state: string }

/**
 * The mistakes of `answer` (state ids) in the column `column` of row `row`: missing states first,
 * then states too many, each in program order.
 */
export function jumpCellMistakes(
  program: Automaton,
  row: JumpTableRow,
  column: WordSymbol | 'reach',
  answer: readonly string[],
): JumpCellMistake[] {
  const given = new Set(answer)
  const ids = program.states.map((s) => s.id)
  if (column === 'reach') {
    const closure = jumpClosure(program, [row.state])
    const expected = new Set(row.reach)
    return [
      ...row.reach
        .filter((id) => !given.has(id))
        .map((state): JumpCellMistake => {
          const via = closure.via[state]
          return via === undefined
            ? { kind: 'missingSelf', state }
            : { kind: 'missingJump', state, from: via.from }
        }),
      ...ids
        .filter((id) => given.has(id) && !expected.has(id))
        .map((state) => ({ kind: 'notReachable' as const, state })),
    ]
  }
  const targets = new Map<string, string>()
  for (const from of row.reach)
    for (const t of rulesFor(program, from, column)) if (!targets.has(t.to)) targets.set(t.to, from)
  const afterJump = new Set(jumpClosure(program, [...targets.keys()]).states)
  return [
    ...ordered(program, targets.keys())
      .filter((id) => !given.has(id))
      .map((state): JumpCellMistake => ({ kind: 'missing', state, from: targets.get(state) ?? state })),
    ...ids
      .filter((id) => given.has(id) && !targets.has(id))
      .map((state): JumpCellMistake =>
        afterJump.has(state) ? { kind: 'afterJump', state } : { kind: 'extra', state },
      ),
  ]
}
