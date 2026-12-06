// The task of a level: a line from the panda, the exact task and the way back to the introduction of
// the level (ADR-046). Tips moved into "Hilfe" (ADR-047).
import { t } from '../../i18n'
import { watchDemo } from '../../state/hooks'
import { FEATURES } from '../features'
import { lessonFor } from '../../state/lessons'
import { formatRoute } from '../../state/navigation'
import { usePandaSprite } from '../panda-sprite'
import { Icon } from '../icons'
import type { Level } from '../../core/types'
import { AcceptorNews } from './AcceptorNews'

/** The panda's line above the task (ADR-035). */
function PandaSays({ level }: { readonly level: Level }) {
  const pandaSprite = usePandaSprite()
  if (level.metadata.story === undefined) return null
  return (
    <p className="panda-says">
      <img src={pandaSprite('panda-south')} alt="" width="44" height="44" />
      <span>
        <span className="visually-hidden">{t('learn.pandaSays')} </span>
        {level.metadata.story}
      </span>
    </p>
  )
}

/** Above the world on every screen (ADR-102). */
export function TaskCard({ level }: { readonly level: Level }) {
  const lesson = lessonFor(level.id)
  return (
    <section className="task-card" aria-labelledby="task-heading">
      <PandaSays level={level} />
      <h2 id="task-heading">
        <Icon name="flag" />
        {t('learn.taskHeading')}
      </h2>
      <p className="task-description">{level.metadata.description}</p>
      {lesson === undefined ? (
        // Own levels: the before/after of an acceptor stage stays in the task.
        <AcceptorNews level={level} />
      ) : (
        // New concepts and controls have a page of their own (ADR-046); the demo shows them once
        // before learners try them (ADR-045).
        <p className="lesson-links">
          <a className="button" href={formatRoute({ area: 'lesson', levelId: level.id })}>
            <Icon name="book" />
            <span>{t('lesson.again')}</span>
          </a>
          {FEATURES.guideDemo && level.guide !== undefined && (
            <button
              type="button"
              className="button"
              onClick={() => {
                watchDemo(level.id)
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
