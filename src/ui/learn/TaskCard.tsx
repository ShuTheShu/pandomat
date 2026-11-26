// The task of a level: a line from the panda, the exact task, the way back to the introduction of
// the level (ADR-046) and the hints. Hints are an obvious button ("Tipp anzeigen"), revealed one at a time so learners can try
// on their own first (owner feedback on M5); every built-in level has staged hints (ADR-035).
import { t, tPlural } from '../../i18n'
import { demo, useLevelSession, type LevelSessionStoreApi } from '../../state/hooks'
import { lessonFor } from '../../state/lessons'
import { formatRoute } from '../../state/navigation'
import { SPRITE_URLS } from '../../render/sprite-urls'
import { Icon } from '../icons'
import type { Level } from '../../core/types'
import { StageIntro } from './StageIntro'

/** The panda's line above the task (ADR-035). */
export function PandaSays({ level }: { readonly level: Level }) {
  if (level.metadata.story === undefined) return null
  return (
    <p className="panda-says">
      <img src={SPRITE_URLS['panda-south']} alt="" width="44" height="44" />
      <span>
        <span className="visually-hidden">{t('learn.pandaSays')} </span>
        {level.metadata.story}
      </span>
    </p>
  )
}

export function TaskCard({
  level,
  session,
  withStory = true,
}: {
  readonly level: Level
  readonly session: LevelSessionStoreApi
  /** Narrow screens show the panda's line above the world instead (world visible at once). */
  readonly withStory?: boolean
}) {
  const hintsShown = useLevelSession(session, (s) => s.hintsShown)
  const hints = level.hints ?? []
  const lesson = lessonFor(level.id)
  return (
    <section className="task-card" aria-labelledby="task-heading">
      {withStory && <PandaSays level={level} />}
      <h2 id="task-heading">{t('learn.taskHeading')}</h2>
      <p className="task-description">{level.metadata.description}</p>
      {lesson === undefined ? (
        // Own levels: the before/after of an acceptor stage stays in the task.
        <StageIntro level={level} />
      ) : (
        // New concepts and controls have a page of their own (ADR-046); the demo shows them once
        // before learners try them (ADR-045).
        <p className="lesson-links">
          <a className="button" href={formatRoute({ area: 'lesson', levelId: level.id })}>
            <Icon name="book" />
            <span>{t('lesson.again')}</span>
          </a>
          {level.guide !== undefined && (
            <button
              type="button"
              className="button"
              onClick={() => {
                demo().getState().start(level.id)
              }}
            >
              <Icon name="play" />
              <span>{t('demo.watch')}</span>
            </button>
          )}
        </p>
      )}
      {hints.length > 0 && (
        <div className="hints" aria-live="polite">
          {hintsShown > 0 && (
            <ol className="hint-list">
              {hints.slice(0, hintsShown).map((hint, i) => (
                <li key={`${String(i)}-${hint}`} className="hint">
                  <Icon name="hint" />
                  <span>
                    <strong>{t('learn.hintLabel', { n: i + 1 })}</strong> {hint}
                  </span>
                </li>
              ))}
            </ol>
          )}
          {hintsShown < hints.length ? (
            <button
              type="button"
              className="button hint-button"
              onClick={() => {
                session.getState().revealHint()
              }}
            >
              <Icon name="hint" />
              {hintsShown === 0
                ? tPlural('learn.showFirstHint', hints.length)
                : t('learn.showHint', { n: hintsShown + 1, total: hints.length })}
            </button>
          ) : (
            <p className="muted">{t('learn.allHintsShown')}</p>
          )}
        </div>
      )}
    </section>
  )
}
