// Texts about the runs of a nondeterministic acceptor (PD-079): the state line, the step log, the
// choice and the verdict. „Lauf“ keeps its meaning; with several runs the texts say „die Läufe“.
import { isEndOfWord, readWord, WORD_SYMBOLS } from '../../core/acceptor'
import { readSensor } from '../../core/sensors'
import type { Choice } from '../../core/nfa'
import type { Automaton, WordSymbol } from '../../core/types'
import { t } from '../../i18n'
import type { Run } from '../../state/simulation'
import { chosenStops, recordAt, runToYes, runViewOf } from '../../state/runs'
import { symbolLabel } from '../program/acceptor-labels'
import { stateName } from '../program/labels'

const JOINERS = { and: 'runs.and', or: 'runs.or', orWith: 'runs.choice.orWith' } as const

/** „A“, „A und B“, „A, B und C“ (or with „oder“, or „A oder mit B“ in a choice). */
export function listText(items: readonly string[], joiner: keyof typeof JOINERS = 'and'): string {
  if (items.length <= 1) return items.join('')
  const first = items.slice(0, -1).join(', ')
  const last = items.at(-1) ?? ''
  return t(JOINERS[joiner], { first, last })
}

/** A run as „A → B → C“. */
export const pathText = (a: Automaton, states: readonly string[]): string =>
  states.map((s) => stateName(a, s)).join(' → ')

const names = (a: Automaton, states: readonly string[]): string[] => states.map((s) => stateName(a, s))

function symbolOf(run: Run, symbol: string | boolean | undefined): string {
  const s = WORD_SYMBOLS.find((x) => x === symbol) ?? 'none'
  return symbolLabel(s, run.config.acceptor?.alphabet ?? ['none', 'pink'])
}

/** The symbol under the panda, or undefined at the end of the word. */
function symbolUnder(run: Run): WordSymbol | undefined {
  const world = run.snapshot.world
  if (isEndOfWord(world)) return undefined
  return WORD_SYMBOLS.find((s) => s === readSensor(world, 'blossomKind')) ?? 'none'
}

/** The state line under the bed: „Zustände: A, C“ or „Zustand: A · Lauf: A, A, B“. */
export function stateLineText(run: Run): string | undefined {
  const view = runViewOf(run.config)
  const a = run.config.automaton
  const { snapshot } = run
  if (view === 'all') {
    const states = snapshot.stateIds ?? []
    return states.length === 0
      ? t('runs.stateLine.none')
      : t('runs.stateLine.set', { states: names(a, states).join(', ') })
  }
  if (view !== 'choose') return undefined
  const path = names(
    a,
    chosenStops(run).map((s) => s.state),
  ).join(', ')
  return snapshot.haltReason === 'runOver'
    ? t('runs.stateLine.chosenOver', { run: path })
    : t('runs.stateLine.chosen', { state: stateName(a, snapshot.stateId), run: path })
}

/** What the last step did (or how the automaton starts), as one or two sentences. */
export function stepLogText(run: Run): string | undefined {
  const view = runViewOf(run.config)
  if (view === undefined) return undefined
  const a = run.config.automaton
  const { snapshot } = run
  const record = recordAt(run.history, snapshot.step)
  if (snapshot.step === 0 || record === undefined) {
    const states = view === 'all' ? (snapshot.stateIds ?? []) : [a.startStateId]
    const start = stateName(a, a.startStateId)
    return states.length > 1
      ? t('runs.log.startJumps', { state: start, states: names(a, states).join(', ') })
      : t('runs.log.start', { state: start })
  }
  const symbol = symbolOf(run, record.sensorValues.blossomKind)
  const set = record.set
  if (set === undefined) {
    const from = stateName(a, record.fromStateId)
    const to = stateName(a, record.toStateId)
    return record.actions.length === 0
      ? t('runs.log.chosenJump', { from, to })
      : t('runs.log.chosenRead', { symbol, from, to })
  }
  const parts = set.from.map((state) => {
    const targets = set.moves.filter((m) => m.from === state).map((m) => stateName(a, m.to))
    const name = stateName(a, state)
    return targets.length === 0
      ? t('runs.log.dropped', { state: name })
      : t('runs.log.move', { from: name, to: listText(targets) })
  })
  const moves = parts.join('; ')
  // Jumps follow within the same step, as a second line (concept 10.8): the first line names the
  // states reached by reading, the second the jumps and the whole set.
  const readSet = set.to.filter((s) => set.moves.some((m) => m.to === s))
  const read =
    readSet.length === 0
      ? t('runs.log.readNone', { symbol, moves })
      : t('runs.log.read', { symbol, moves, states: names(a, readSet).join(', ') })
  if (set.jumps.length === 0) return read
  const jumps = set.jumps.map((j) => t('runs.arrow', { from: stateName(a, j.from), to: stateName(a, j.to) }))
  return [read, t('runs.log.jumps', { jumps: jumps.join(', '), states: names(a, set.to).join(', ') })].join(
    '\n',
  )
}

/** The label of one choice button. */
export function choiceLabel(a: Automaton, choice: Choice): string {
  if (choice.kind === 'end') return t('runs.choice.end')
  const to = stateName(a, choice.transition.to)
  return choice.transition.actions.length === 0
    ? t('runs.choice.jump', { state: to })
    : t('runs.choice.rule', { state: to })
}

/** The question above the choice buttons. */
export function choiceQuestion(run: Run, choices: readonly Choice[]): string {
  const a = run.config.automaton
  const symbol = symbolUnder(run)
  if (symbol === undefined) return t('runs.choice.questionEnd')
  const rules = choices.filter((c) => c.kind === 'rule' && c.transition.actions.length > 0)
  if (rules.length === choices.length) {
    const options = rules.map((c) => (c.kind === 'rule' ? stateName(a, c.transition.to) : ''))
    return t('runs.choice.question', { symbol: symbolOf(run, symbol), options: listText(options, 'orWith') })
  }
  return t('runs.choice.questionJump', {
    options: listText(
      choices.map((c) => choiceLabel(a, c)),
      'or',
    ),
  })
}

/**
 * The verdict of a nondeterministic run in words; undefined for every other run. A pattern (PD-081)
 * speaks of its places: „Kein Platz mehr im Muster – Nein.“
 */
export function runsVerdictText(run: Run, pattern = false): string | undefined {
  const view = runViewOf(run.config)
  const { snapshot } = run
  if (view === undefined || snapshot.verdict === undefined) return undefined
  const a = run.config.automaton
  if (view === 'all' && pattern) {
    if (snapshot.haltReason === 'noStateLeft') return t('runs.verdict.patternNone')
    return t(snapshot.verdict === 'accept' ? 'runs.verdict.patternYes' : 'runs.verdict.patternNo')
  }
  if (view === 'all') {
    if (snapshot.haltReason === 'noStateLeft') return t('runs.verdict.noStateLeft')
    const path = runToYes(run)
    const end = path?.at(-1)
    return path === undefined || end === undefined
      ? t('runs.verdict.allNo')
      : t('runs.verdict.allYes', { state: stateName(a, end), run: pathText(a, path) })
  }
  const state = stateName(a, snapshot.stateId)
  if (snapshot.haltReason === 'runOver') {
    return t('runs.verdict.chosenOver', { state, symbol: symbolOf(run, symbolUnder(run)) })
  }
  return snapshot.verdict === 'accept'
    ? t('runs.verdict.chosenYes', {
        state,
        run: pathText(
          a,
          chosenStops(run).map((s) => s.state),
        ),
      })
    : t('runs.verdict.chosenNo', { state })
}

/** The word of a run (the bed it reads). */
export const runWord = (run: Run) => readWord(run.config.initialWorld) ?? []
