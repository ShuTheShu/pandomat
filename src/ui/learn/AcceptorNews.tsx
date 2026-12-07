// "Neu in diesem Level" for acceptors (PD-076): a level of the path that introduces a view of the
// rules (L34 „Mit Zeichen“, L36 „Kurz“) or whose level rule differs from the acceptor level before
// it (L39 „Ohne Falle“, L43 „Mit Falle“ again) says so in one short paragraph each.
import { acceptorContextOf } from '../../core/level'
import { judgesByHand, showsPattern, type AcceptorTrap, type Level } from '../../core/types'
import { t, type MessageKey } from '../../i18n'
import { newViewAt, previousAcceptorTrap } from '../../state/learn-path'
import type { RuleView } from '../../state/rule-views'
import '../styles/acceptor.css'

const VIEW_NEWS = {
  sensors: undefined,
  symbols: 'acceptor.news.symbols',
  short: 'acceptor.news.short',
} as const satisfies Record<RuleView, MessageKey | undefined>

const RULE_NEWS = {
  required: 'acceptor.news.required',
  optional: 'acceptor.news.optional',
} as const satisfies Record<AcceptorTrap, MessageKey>

export function AcceptorNews({
  level,
  inLesson = false,
}: {
  readonly level: Level
  /** On the introduction page, whose title already says "Neu in diesem Level" (ADR-046). */
  readonly inLesson?: boolean
}) {
  const context = acceptorContextOf(level)
  // Judging words by hand (L61) and patterns (PD-081) show no rules, so no news about them either.
  if (context === undefined || judgesByHand(level) || showsPattern(level)) return null
  const view = newViewAt(level.id)
  const viewText = view === undefined ? undefined : VIEW_NEWS[view]
  const previous = previousAcceptorTrap(level.id)
  const ruleChanged = previous !== undefined && previous !== context.trap
  if (viewText === undefined && !ruleChanged) return null
  return (
    <section className="stage-intro" aria-labelledby="acceptor-news-heading">
      <h3 id="acceptor-news-heading">
        {t(inLesson ? 'acceptor.news.lessonHeading' : 'acceptor.news.heading')}
      </h3>
      {viewText !== undefined && <p>{t(viewText)}</p>}
      {ruleChanged && (
        <p>
          {/* With several runs a missing rule ends one run, not the word („✕ Nein (sofort)“ is not offered). */}
          {t(context.nondeterminism === undefined ? RULE_NEWS[context.trap] : 'acceptor.news.runs')}
        </p>
      )}
    </section>
  )
}
