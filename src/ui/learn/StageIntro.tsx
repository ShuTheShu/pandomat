// "Neu in diesem Level" (PD-012, concept §3.4): when the help stage of an acceptor level changes on
// the path, a small before/after shows what is now left out and why.
import { judgesByHand, type AcceptorStage, type Level } from '../../core/types'
import { t, type MessageKey } from '../../i18n'
import { previousAcceptorStage } from '../../state/learn-path'
import '../styles/acceptor.css'

const TEXT = {
  explicit: 'acceptor.newStage.explicit',
  readsForward: 'acceptor.newStage.readsForward',
  acceptingStates: 'acceptor.newStage.acceptingStates',
  classic: 'acceptor.newStage.classic',
} as const satisfies Record<AcceptorStage, MessageKey>

function BeforeAfter({ stage }: { readonly stage: AcceptorStage }) {
  if (stage === 'readsForward') {
    return (
      <p className="stage-compare" aria-hidden="true">
        <span className="stage-chip">{t('acceptor.newStage.example.withMove')}</span>
        <span className="stage-arrow">→</span>
        <span className="stage-chip">{t('acceptor.newStage.example.withoutMove')}</span>
      </p>
    )
  }
  if (stage === 'acceptingStates') {
    return (
      <p className="stage-compare" aria-hidden="true">
        <span className="stage-node">
          {t('acceptor.newStage.example.state')}{' '}
          <span className="end-flag value-yes">{t('acceptor.end.yes')}</span>
        </span>
        <span className="stage-arrow">→</span>
        <span className="stage-node is-accepting">{t('acceptor.newStage.example.state')}</span>
      </p>
    )
  }
  if (stage === 'classic') {
    return (
      <p className="stage-compare" aria-hidden="true">
        <span className="stage-chip">{t('acceptor.newStage.example.trap')}</span>
        <span className="stage-arrow">→</span>
        <span className="stage-chip">{t('acceptor.table.noRule')}</span>
      </p>
    )
  }
  return null
}

export function StageIntro({
  level,
  inLesson = false,
}: {
  readonly level: Level
  /** On the introduction page, whose title already says "Neu in diesem Level" (ADR-046). */
  readonly inLesson?: boolean
}) {
  const stage = level.acceptor?.stage
  // Judging words by hand (L61) shows no rules, so no help stage either.
  if (stage === undefined || judgesByHand(level)) return null
  const previous = previousAcceptorStage(level.id)
  if (previous === stage) return null
  return (
    <section className="stage-intro" aria-labelledby="stage-intro-heading">
      <h3 id="stage-intro-heading">
        {t(inLesson ? 'acceptor.newStage.lessonHeading' : 'acceptor.newStage.heading')}
      </h3>
      <p>{t(TEXT[stage])}</p>
      <BeforeAfter stage={stage} />
    </section>
  )
}
