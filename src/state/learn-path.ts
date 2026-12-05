// Learning path and glossary for the UI (ADR-035). The UI does not import content directly
// (ADR-019); it reads the path, branch points and glossary terms through state.
export {
  branchesOf,
  LEARN_PATH,
  nextMainLevel,
  pathEntries,
  pathEntry,
  type Chapter,
  type PathEntry,
  type PathLevel,
} from '../content/learn-path'
export { GLOSSARY, glossaryTerm, type GlossaryTerm } from '../content/glossary'
export { taskRetell } from '../content/task-retell'

import { glossaryTerm } from '../content/glossary'
import { pathEntries as entries } from '../content/learn-path'
import { BUILTIN_LEVELS } from '../content/levels'
import { ACTIONS, judgesByHand, type AcceptorStage, type ActionId, type SensorId } from '../core/types'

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
 * Help stage of the acceptor level before this one on the path (PD-012, concept §3.4): a different
 * stage gets the card "Neu in diesem Level". Undefined for the first acceptor level of the path.
 * Levels that judge words by hand (L61) have no rules to show and do not count.
 */
export function previousAcceptorStage(levelId: string): AcceptorStage | undefined {
  const order = entries().map((e) => e.levelId)
  const index = order.indexOf(levelId)
  for (let i = index - 1; i >= 0; i--) {
    const level = BUILTIN_LEVELS.find((l) => l.id === order[i])
    const stage = level === undefined || judgesByHand(level) ? undefined : level.acceptor?.stage
    if (stage !== undefined) return stage
  }
  return undefined
}

/** The glossary term whose level introduces the short view of the acceptor rules (PD-073). */
export const SHORT_RULES_TERM = 'kurze-schreibweise'

/**
 * Whether a level offers the switch between „Ausführlich“ and „Kurz“ for acceptor rules (PD-073):
 * from the level that introduces the short view on; levels off the path always offer it. Before it,
 * the rules are always written out in full.
 */
export function ruleViewsAvailableAt(levelId: string): boolean {
  const order = entries()
  const index = order.findIndex((e) => e.levelId === levelId)
  if (index < 0) return true
  const intro = order.findIndex((e) => e.concepts?.includes(SHORT_RULES_TERM))
  return intro >= 0 && index >= intro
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
