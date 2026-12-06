// "Lernen": built-in learning path as a garden path map and custom levels with local progress
// (PD-004, PD-008, ADR-035). Two path cards choose which of the two paths the map shows (PD-078).
import { useState } from 'react'
import { levelMode, type Level } from '../../core/types'
import { t, type MessageKey } from '../../i18n'
import { navigationStore, onboarding, useLevelLibrary, useProgress } from '../../state/hooks'
import { LEARN_PATHS, levelsOfPath } from '../../state/learn-path'
import { solvability } from '../../state/level-library'
import { formatRoute } from '../../state/navigation'
import { newVersionAvailable, statusOf, type ProgressState, type ProgressStatus } from '../../state/progress'
import { Icon } from '../icons'
import { PathMap } from './PathMap'
import { pathProgress, suggestion, type PathProgress } from './suggestion'
import '../styles/levels.css'

/**
 * The path chosen on a card, for this visit of the app only (PD-078): coming back from a level of
 * path 2 shows path 2 again. Without a choice the map shows the path where the panda waits.
 */
let chosenPath: string | undefined

/** Forget the choice (tests). */
export function resetChosenPath(): void {
  chosenPath = undefined
}

function PathCard({
  entry,
  pressed,
  hint,
  onPick,
}: {
  readonly entry: PathProgress
  readonly pressed: boolean
  /** „Am besten nach Pfad 1“ while the path before is not done. */
  readonly hint: number | undefined
  readonly onPick: () => void
}) {
  const { path, number, done, total, complete } = entry
  const main = levelsOfPath(path, true).length
  const percent = total === 0 ? 0 : Math.round((done / total) * 100)
  return (
    <button
      type="button"
      className={`path-card${complete ? ' is-done' : ''}`}
      aria-pressed={pressed}
      onClick={onPick}
    >
      <span className="path-card-top">
        <span className="path-card-eyebrow">{t('learn.pathCard.eyebrow', { n: number })}</span>
        {complete && <span className="path-card-badge is-done">{t('learn.pathCard.done')}</span>}
        {hint !== undefined && (
          <span className="path-card-badge is-hint">{t('learn.pathCard.hint', { n: hint })}</span>
        )}
      </span>
      <span className="path-card-title">{path.title}</span>
      <span className="path-card-text">{path.intro}</span>
      <span className="path-card-meta">
        {t('learn.pathCard.meta', { chapters: path.chapters.length, levels: main, knobel: total - main })}
      </span>
      <span className="path-bar" aria-hidden="true">
        <span className="path-bar-fill" style={{ width: `${String(percent)}%` }} />
      </span>
      <span className="path-card-progress">{t('learn.pathCard.progress', { done, total })}</span>
    </button>
  )
}

const STATUS_LABELS = {
  notStarted: 'learn.status.notStarted',
  inProgress: 'learn.status.inProgress',
  completed: 'learn.status.completed',
} as const satisfies Record<ProgressStatus, MessageKey>

function LevelCard({ level, progress }: { level: Level; progress: ProgressState }) {
  const status = statusOf(progress, level.id, level.revision)
  const library = useLevelLibrary((s) => s)
  return (
    <li className={`level-card status-${status}`}>
      <div className="level-card-head">
        <h3>
          <a href={formatRoute({ area: 'level', levelId: level.id, view: 'task' })}>{level.metadata.title}</a>
        </h3>
      </div>
      <p className="muted">{level.metadata.description}</p>
      <p className="level-meta">
        <span className={`progress-status status-${status}`}>{t(STATUS_LABELS[status])}</span>
        <span>{t('learn.difficulty', { n: level.metadata.difficulty })}</span>
        {solvability(library, level.id) === 'unconfirmed' && (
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
  const paths = pathProgress(builtIn, progress)
  const [shown, setShown] = useState(
    () => chosenPath ?? suggestion(builtIn, progress)?.path.id ?? LEARN_PATHS[0]?.id,
  )
  const current = paths.find((p) => p.path.id === shown) ?? paths[0]
  return (
    <main className="levels-page" id="main">
      <h1>{t('learn.heading')}</h1>
      <p>{t('learn.intro')}</p>
      <div className="level-actions">
        <button
          type="button"
          className="button"
          onClick={() => {
            onboarding().getState().start()
            // The introduction is shown in the first program level (ADR-035).
            const first = builtIn.find((l) => levelMode(l) === 'program')
            if (first !== undefined)
              navigationStore().getState().navigate({ area: 'level', levelId: first.id, view: 'task' })
          }}
        >
          {t('learn.restartIntro')}
        </button>
      </div>
      <div className="path-cards" role="group" aria-label={t('learn.pathChoice')}>
        {paths.map((entry, i) => {
          const before = paths[i - 1]
          return (
            <PathCard
              key={entry.path.id}
              entry={entry}
              pressed={entry.path.id === current?.path.id}
              hint={before !== undefined && !before.complete ? before.number : undefined}
              onPick={() => {
                chosenPath = entry.path.id
                setShown(entry.path.id)
              }}
            />
          )
        })}
      </div>
      {current !== undefined && (
        <section aria-labelledby="path-heading" className="path-section">
          <h2 id="path-heading">
            {t('learn.pathHeading', { n: current.number, title: current.path.title })}
          </h2>
          <p className="muted">{t('learn.pathProgress', { done: current.done, total: current.total })}</p>
          {/* Introductions and levels are different kinds of pages (tester feedback, ADR-102). */}
          <ul className="path-legend" aria-label={t('learn.legend.label')}>
            <li>
              <span className="path-legend-mark is-lesson" aria-hidden="true">
                <Icon name="book" />
              </span>
              {t('learn.legend.lesson')}
            </li>
            <li>
              <span className="path-legend-mark" aria-hidden="true">
                1
              </span>
              {t('learn.legend.level')}
            </li>
            <li>
              <span className="path-legend-mark is-optional" aria-hidden="true">
                <Icon name="puzzle" />
              </span>
              {t('learn.legend.optional')}
            </li>
          </ul>
          <PathMap path={current.path} />
        </section>
      )}
      <section aria-labelledby="custom-heading">
        <h2 id="custom-heading">{t('learn.customHeading')}</h2>
        {custom.length === 0 ? (
          <p className="muted">
            {t('learn.noCustom')} <a href={formatRoute({ area: 'create' })}>{t('learn.toCreate')}</a>
          </p>
        ) : (
          <ul className="level-list">
            {custom.map((level) => (
              <LevelCard key={level.id} level={level} progress={progress} />
            ))}
          </ul>
        )}
      </section>
    </main>
  )
}
