// "Lernen": built-in learning path and custom levels with local progress (PD-004, PD-008).
import type { Level } from '../../core/types'
import { t, type MessageKey } from '../../i18n'
import { navigationStore, onboarding, useLevelLibrary, useProgress } from '../../state/hooks'
import { solvability } from '../../state/level-library'
import { formatRoute } from '../../state/navigation'
import { newVersionAvailable, statusOf, type ProgressState, type ProgressStatus } from '../../state/progress'
import '../styles/levels.css'

const STATUS_LABELS = {
  notStarted: 'learn.status.notStarted',
  inProgress: 'learn.status.inProgress',
  completed: 'learn.status.completed',
} as const satisfies Record<ProgressStatus, MessageKey>

function LevelCard({
  level,
  number,
  progress,
  custom,
}: {
  level: Level
  number?: number
  progress: ProgressState
  custom: boolean
}) {
  const status = statusOf(progress, level.id, level.revision)
  const library = useLevelLibrary((s) => s)
  return (
    <li className={`level-card status-${status}`}>
      <div className="level-card-head">
        {number !== undefined && <span className="level-number">{number}</span>}
        <h3>
          <a href={formatRoute({ area: 'level', levelId: level.id, view: 'task' })}>{level.metadata.title}</a>
        </h3>
      </div>
      <p className="muted">{level.metadata.description}</p>
      <p className="level-meta">
        <span className={`progress-status status-${status}`}>{t(STATUS_LABELS[status])}</span>
        <span>{t('learn.difficulty', { n: level.metadata.difficulty })}</span>
        {custom && solvability(library, level.id) === 'unconfirmed' && (
          <span className="badge warning-badge">{t('learn.unconfirmed')}</span>
        )}
      </p>
      {newVersionAvailable(progress, level.id, level.revision) && (
        <p className="notice">{t('learn.newVersion')}</p>
      )}
    </li>
  )
}

export function LevelListPage() {
  const builtIn = useLevelLibrary((s) => s.builtIn)
  const custom = useLevelLibrary((s) => s.custom)
  const progress = useProgress((s) => s)
  const done = builtIn.filter((l) => statusOf(progress, l.id, l.revision) === 'completed').length
  return (
    <main className="levels-page" id="main">
      <h1>{t('learn.heading')}</h1>
      <p>{t('learn.intro')}</p>
      <p className="notice">{t('learn.storageNotice')}</p>
      <div className="level-actions">
        <button
          type="button"
          className="button"
          onClick={() => {
            onboarding().getState().start()
            const first = builtIn[0]
            if (first !== undefined)
              navigationStore().getState().navigate({ area: 'level', levelId: first.id, view: 'task' })
          }}
        >
          {t('learn.restartIntro')}
        </button>
      </div>
      <section aria-labelledby="path-heading">
        <h2 id="path-heading">{t('learn.pathHeading')}</h2>
        <p className="muted">{t('learn.pathProgress', { done, total: builtIn.length })}</p>
        <ol className="level-list">
          {builtIn.map((level, i) => (
            <LevelCard key={level.id} level={level} number={i + 1} progress={progress} custom={false} />
          ))}
        </ol>
      </section>
      <section aria-labelledby="custom-heading">
        <h2 id="custom-heading">{t('learn.customHeading')}</h2>
        {custom.length === 0 ? (
          <p className="muted">
            {t('learn.noCustom')} <a href={formatRoute({ area: 'create' })}>{t('learn.toCreate')}</a>
          </p>
        ) : (
          <ul className="level-list">
            {custom.map((level) => (
              <LevelCard key={level.id} level={level} progress={progress} custom />
            ))}
          </ul>
        )}
      </section>
    </main>
  )
}
