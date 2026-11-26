// The task of a level: a line from the panda, the exact task and the way back to the introduction of
// the level (ADR-046). Tips moved into "Hilfe" (ADR-047).
import { t } from '../../i18n'
import { demo } from '../../state/hooks'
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
  withStory = true,
}: {
  readonly level: Level
  /** Narrow screens show the panda's line above the world instead (world visible at once). */
  readonly withStory?: boolean
}) {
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
    </section>
  )
}
