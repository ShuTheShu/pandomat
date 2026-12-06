// "Lernen": built-in learning path as a garden path map and custom levels with local progress
// (PD-004, PD-008, ADR-035). Path cards choose which path the map shows (PD-078) and say how hard each
// path is (PD-080).
import { useRef, useState } from 'react'
import { levelMode, type Level } from '../../core/types'
import { t, type MessageKey } from '../../i18n'
import { navigationStore, onboarding, useLevelLibrary, useProgress } from '../../state/hooks'
import { LEARN_PATHS, levelsOfPath } from '../../state/learn-path'
import { markPathNoticeSeen, pathNoticeSeen } from '../../state/path-notice'
import { solvability } from '../../state/level-library'
import { formatRoute } from '../../state/navigation'
import { SPRITE_URLS } from '../../render/sprite-urls'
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

function rememberPath(id: string): void {
  chosenPath = id
}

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
      <Difficulty level={path.difficulty} />
      <span className="path-card-text">{path.intro}</span>
      {path.difficulty === 3 && <span className="path-card-note">{t('learn.pathCard.proNote')}</span>}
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

const DIFFICULTY_LABELS = {
  1: 'learn.pathCard.difficulty.1',
  2: 'learn.pathCard.difficulty.2',
  3: 'learn.pathCard.difficulty.3',
} as const satisfies Record<1 | 2 | 3, MessageKey>

/** 1–3 bamboo stalks and the word for them (PD-080); the stalks are decoration only. */
function Difficulty({ level }: { readonly level: 1 | 2 | 3 }) {
  return (
    <span className="path-card-difficulty">
      <span className="path-card-stalks" aria-hidden="true">
        {[1, 2, 3].map((n) => (
          <img key={n} src={SPRITE_URLS.blossom} alt="" className={n <= level ? 'is-on' : undefined} />
        ))}
      </span>
      <span className="visually-hidden">{t('learn.pathCard.difficultyLabel')} </span>
      {t(DIFFICULTY_LABELS[level])}
    </span>
  )
}

/**
 * The hardest path opened before the path in front of it is done (PD-080): an honest word, no
 * lock. „Trotzdem anschauen“ hides it for good; „Zu Pfad 2“ shows the path before.
 */
function PathNotice({
  number,
  before,
  onLook,
  onBack,
}: {
  readonly number: number
  readonly before: number
  readonly onLook: () => void
  readonly onBack: () => void
}) {
  return (
    <div className="path-notice" role="group" aria-labelledby="path-notice-title">
      <h3 id="path-notice-title">{t('learn.pathNotice.title', { n: number })}</h3>
      <p>{t('learn.pathNotice.text', { before })}</p>
      <div className="path-notice-actions">
        <button type="button" className="button primary" onClick={onBack}>
          {t('learn.pathNotice.back', { before })}
        </button>
        <button type="button" className="button" onClick={onLook}>
          {t('learn.pathNotice.look')}
        </button>
      </div>
    </div>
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
  const before = current === undefined ? undefined : paths[paths.indexOf(current) - 1]
  // The flag lives in the profile's preferences; „Trotzdem anschauen“ renders again to read it.
  const [, rerender] = useState(0)
  const notice =
    current?.path.difficulty === 3 &&
    before !== undefined &&
    !before.complete &&
    !pathNoticeSeen(current.path.id)
  const heading = useRef<HTMLHeadingElement>(null)
  const pick = (id: string) => {
    rememberPath(id)
    setShown(id)
  }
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
                pick(entry.path.id)
              }}
            />
          )
        })}
      </div>
      {current !== undefined && (
        <section aria-labelledby="path-heading" className="path-section">
          <h2 id="path-heading" ref={heading} tabIndex={-1}>
            {t('learn.pathHeading', { n: current.number, title: current.path.title })}
          </h2>
          <p className="muted">{t('learn.pathProgress', { done: current.done, total: current.total })}</p>
          {notice && (
            <PathNotice
              number={current.number}
              before={before.number}
              onLook={() => {
                markPathNoticeSeen(current.path.id)
                rerender((n) => n + 1)
                heading.current?.focus()
              }}
              onBack={() => {
                pick(before.path.id)
                heading.current?.focus()
              }}
            />
          )}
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
