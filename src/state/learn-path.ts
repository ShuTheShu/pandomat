// Learning path and glossary for the UI (ADR-035). The UI does not import content directly
// (ADR-019); it reads the path, branch points and glossary terms through state.
export {
  branchesOf,
  chapterRecapAt,
  LEARN_PATH,
  LEARN_PATHS,
  levelsOfPath,
  nextMainLevel,
  pathEntries,
  pathEntry,
  pathOf,
  type Chapter,
  type ChapterRecap,
  type LearnPath,
  type PathEntry,
  type PathLevel,
} from '../content/learn-path'
export { GLOSSARY, glossaryTerm, type GlossaryTerm } from '../content/glossary'
export { taskRetell } from '../content/task-retell'

import { glossaryTerm } from '../content/glossary'
import { pathEntries as entries, type PathEntry } from '../content/learn-path'
import { BUILTIN_LEVELS } from '../content/levels'
import {
  ACTIONS,
  judgesByHand,
  showsPattern,
  type AcceptorTrap,
  type ActionId,
  type Level,
  type SensorId,
} from '../core/types'
import { trapOfStage } from '../core/acceptor'
import { RULE_VIEWS, type RuleView } from './rule-views'

/**
 * Sensors offered in a level of the path (tester feedback, ADR-045): one after the other, each from
 * the level that introduces it ("Neu in diesem Level", a glossary term with `sensor`), without those
 * the level withholds (`allowedSensors`, PD-037, ADR-105). Undefined for levels outside the path
 * (own levels, copies): there the level alone decides.
 */
export function sensorsAvailableAt(levelId: string): readonly SensorId[] | undefined {
  const order = entries()
  const index = order.findIndex((e) => e.levelId === levelId)
  if (index < 0) return undefined
  const allowed = BUILTIN_LEVELS.find((l) => l.id === levelId)?.allowedSensors
  return order
    .slice(0, index + 1)
    .flatMap((e) => e.concepts ?? [])
    .map((id) => glossaryTerm(id)?.sensor)
    .filter((s): s is SensorId => s !== undefined && (allowed === undefined || allowed.includes(s)))
}

/**
 * Level rule of the acceptor level before this one on the path (PD-076): a different rule gets the
 * card "Neu in diesem Level". Undefined for the first acceptor level of the path. Levels that judge
 * words by hand (L61) or show a pattern instead of rules (PD-081) have no rules to show and do not
 * count, nor do state tables (PD-094): a table of sets needs „Ohne Falle“ for its guessing automaton,
 * but the learner fills in sets and never meets the rule.
 */
export const showsLevelRule = (level: Level): boolean =>
  !judgesByHand(level) && !showsPattern(level) && level.task?.type !== 'stateTable'

export function previousAcceptorTrap(levelId: string): AcceptorTrap | undefined {
  const order = entries().map((e) => e.levelId)
  const index = order.indexOf(levelId)
  for (let i = index - 1; i >= 0; i--) {
    const level = BUILTIN_LEVELS.find((l) => l.id === order[i])
    const spec = level === undefined || !showsLevelRule(level) ? undefined : level.acceptor
    if (spec !== undefined) return trapOfStage(spec.stage)
  }
  return undefined
}

/**
 * The glossary terms whose levels introduce a view of the acceptor rules (PD-076): „Mit Zeichen“
 * in L34, „Kurz“ in L36. „Mit Sensoren“ is there from the first acceptor level on.
 */
export const VIEW_TERMS: Readonly<Record<Exclude<RuleView, 'sensors'>, string>> = {
  symbols: 'ansicht-mit-zeichen',
  short: 'kurze-schreibweise',
}

const introducedBy = (entry: PathEntry): RuleView[] =>
  RULE_VIEWS.filter((v) => v !== 'sensors' && (entry.concepts ?? []).includes(VIEW_TERMS[v]))

/**
 * The views of acceptor rules a level offers (PD-076): on the path „Mit Sensoren“ and every view
 * introduced up to this level; levels off the path (sandbox, own levels) offer all three.
 */
export function ruleViewsAt(levelId: string): readonly RuleView[] {
  const order = entries()
  const index = order.findIndex((e) => e.levelId === levelId)
  if (index < 0) return RULE_VIEWS
  const introduced = order.slice(0, index + 1).flatMap(introducedBy)
  return RULE_VIEWS.filter((v) => v === 'sensors' || introduced.includes(v))
}

/** The view of acceptor rules this level of the path introduces, if any (L34, L36). */
export function newViewAt(levelId: string): RuleView | undefined {
  const entry = entries().find((e) => e.levelId === levelId)
  return entry === undefined ? undefined : introducedBy(entry)[0]
}

/**
 * Actions offered in a level of the path (owner feedback, ADR-049): the first direct-control level
 * only needs "Vorwärts" and "Bambus ernten"; "Bambus pflanzen" and the turns follow when a level
 * needs them. Levels without an `actions` list before them offer every action, so do levels off
 * the path.
 */
export function actionsAvailableAt(levelId: string): readonly ActionId[] {
  const order = entries()
  const index = order.findIndex((e) => e.levelId === levelId)
  if (index < 0) return ACTIONS
  const introduced = order.slice(0, index + 1).flatMap((e) => e.actions ?? [])
  // Every action has been introduced once the last list is done: from then on all of them.
  const all = ACTIONS.every((a) => introduced.includes(a))
  return all ? ACTIONS : ACTIONS.filter((a) => introduced.includes(a))
}
