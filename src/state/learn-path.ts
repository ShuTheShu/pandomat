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

import { pathEntries as entries } from '../content/learn-path'
import { BUILTIN_LEVELS } from '../content/levels'
import type { AcceptorStage } from '../core/types'

/**
 * Help stage of the acceptor level before this one on the path (PD-012, concept §3.4): a different
 * stage gets the card "Neu in diesem Level". Undefined for the first acceptor level of the path.
 */
export function previousAcceptorStage(levelId: string): AcceptorStage | undefined {
  const order = entries().map((e) => e.levelId)
  const index = order.indexOf(levelId)
  for (let i = index - 1; i >= 0; i--) {
    const stage = BUILTIN_LEVELS.find((l) => l.id === order[i])?.acceptor?.stage
    if (stage !== undefined) return stage
  }
  return undefined
}
