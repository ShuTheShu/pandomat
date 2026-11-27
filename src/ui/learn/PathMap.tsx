// The learning path as a garden path (owner decision 26.11.2026, ADR-035): chapters with a winding
// way of level stations; optional "Knobel" levels branch off beside their main level. Everything is
// computed from learn-path.json. Semantically it is an ordered list of links per chapter; the way
// itself is decoration (aria-hidden). Introductions are book stations right before their level
// (ADR-048): read them, or skip them by going to the level station directly.
import type { Level } from '../../core/types'
import { t, type MessageKey } from '../../i18n'
import { useLevelLibrary, useProgress } from '../../state/hooks'
import { LEARN_PATH } from '../../state/learn-path'
import { lessonDone, lessonFor, lessonSeen, levelsWithLesson } from '../../state/lessons'
import { formatRoute } from '../../state/navigation'
import { findLevel } from '../../state/level-library'
import { newVersionAvailable, statusOf, type ProgressState, type ProgressStatus } from '../../state/progress'
import { usePandaSprite } from '../panda-sprite'
import { Icon } from '../icons'
import { taskTypeIcon, taskTypeLabel } from './StartBanner'
import {
  connectorPath,
  layoutPath,
  NODE_Y,
  PATH_COLUMNS,
  type Connector,
  type Decoration,
  type NodePlacement,
} from './path-layout'

const STATUS_LABELS = {
  notStarted: 'learn.status.notStarted',
  inProgress: 'learn.status.inProgress',
  completed: 'learn.status.completed',
} as const satisfies Record<ProgressStatus, MessageKey>

const LAYOUT = layoutPath(LEARN_PATH, new Set(levelsWithLesson()))

/**
 * Small garden scenery beside the way (decoration only, ADR-038, PD-044): soft colours, no motion,
 * nothing that looks like a station or a v1 object.
 */
function Plant({ kind }: { readonly kind: Decoration['kind'] }) {
  switch (kind) {
    case 'bush':
      return (
        <svg viewBox="0 0 40 28" width="40" height="28" focusable="false">
          <ellipse cx="20" cy="26" rx="16" ry="2.5" fill="#d9cbb0" />
          <circle cx="12" cy="17" r="8" fill="#7f9b5c" />
          <circle cx="28" cy="17" r="8" fill="#6d8a4c" />
          <circle cx="20" cy="12" r="9" fill="#8fab69" />
          <circle cx="17" cy="9" r="2" fill="#a9c286" />
        </svg>
      )
    case 'flower':
      return (
        <svg viewBox="0 0 32 32" width="32" height="32" focusable="false">
          <path
            d="M16 30V17M16 24c-4-1-6-4-6-6 3 0 5 2 6 6zM16 26c3-2 6-2 7-1-2 2-4 2-7 1z"
            fill="#6d8a4c"
            stroke="#6d8a4c"
            strokeWidth="1.5"
          />
          <g fill="#e8a3b5">
            <circle cx="16" cy="7" r="4" />
            <circle cx="21" cy="11" r="4" />
            <circle cx="19" cy="16.5" r="4" />
            <circle cx="13" cy="16.5" r="4" />
            <circle cx="11" cy="11" r="4" />
          </g>
          <circle cx="16" cy="12" r="2.6" fill="#f4d27a" />
        </svg>
      )
    case 'bamboo':
      return (
        <svg viewBox="0 0 30 40" width="30" height="40" focusable="false">
          <g stroke="#7f9b5c" strokeWidth="4" strokeLinecap="round">
            <path d="M11 38V6M19 38V12" />
          </g>
          <g stroke="#5d7a40" strokeWidth="1.5">
            <path d="M9 16h4M9 27h4M17 22h4M17 31h4" />
          </g>
          <path d="M11 10c-5-1-8-4-9-7 4 0 7 2 9 7zM19 17c4-3 8-3 10-2-3 3-6 3-10 2z" fill="#8fab69" />
        </svg>
      )
    case 'lantern':
      // A small stone lantern with a warm window.
      return (
        <svg viewBox="0 0 32 44" width="32" height="44" focusable="false">
          <ellipse cx="16" cy="42" rx="11" ry="2" fill="#d9cbb0" />
          <rect x="9" y="36" width="14" height="5" rx="1.5" fill="#b3aea4" />
          <rect x="13" y="25" width="6" height="12" fill="#c6c1b7" />
          <rect x="8" y="15" width="16" height="11" rx="2" fill="#c6c1b7" />
          <rect x="12" y="18" width="8" height="6" rx="1" fill="#f1d99a" />
          <path d="M3 16 16 7l13 9z" fill="#a9a49a" />
          <circle cx="16" cy="6" r="2" fill="#a9a49a" />
        </svg>
      )
    case 'stones':
      // Two pebbles, one with moss.
      return (
        <svg viewBox="0 0 40 24" width="40" height="24" focusable="false">
          <ellipse cx="20" cy="22" rx="17" ry="2" fill="#d9cbb0" />
          <path d="M5 21c-1-7 4-12 10-12s9 5 8 12z" fill="#c2bdb3" />
          <path d="M21 21c0-5 4-8 8-8 5 0 7 4 6 8z" fill="#b1aca2" />
          <path d="M8 12c3-3 8-3 10-1-3 0-6 1-8 3z" fill="#a9c286" />
        </svg>
      )
    case 'pond':
      // A little pond with a lily pad.
      return (
        <svg viewBox="0 0 52 28" width="52" height="28" focusable="false">
          <ellipse cx="26" cy="15" rx="24" ry="11" fill="#d3e5de" stroke="#b3cfc5" strokeWidth="2" />
          <path d="M9 12q6-3 12 0" fill="none" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M34 17m-6 0a6 3.6 0 1 0 12 0 6 3.6 0 1 0-12 0z" fill="#9fb97f" />
          <path d="M34 17l6-1.6v3.2z" fill="#d3e5de" />
          <circle cx="32.5" cy="16" r="1.8" fill="#e8a3b5" />
        </svg>
      )
    case 'cherry':
      // A small cherry tree in bloom.
      return (
        <svg viewBox="0 0 44 44" width="44" height="44" focusable="false">
          <ellipse cx="22" cy="42" rx="14" ry="2.2" fill="#d9cbb0" />
          <path
            d="M22 41V26m0 5-7-7m7 5 7-7"
            fill="none"
            stroke="#8a6a50"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <g fill="#f3cdd7">
            <circle cx="14" cy="18" r="8" />
            <circle cx="30" cy="17" r="8" />
            <circle cx="22" cy="12" r="9" />
          </g>
          <g fill="#e8a3b5">
            <circle cx="18" cy="10" r="2" />
            <circle cx="28" cy="14" r="1.6" />
            <circle cx="12" cy="19" r="1.6" />
            <circle cx="24" cy="20" r="1.8" />
          </g>
        </svg>
      )
  }
}

/** A part of the way is walked once the station it starts from is done (ADR-038). */
function walked(c: Connector, statusById: (id: string) => ProgressStatus | undefined): boolean {
  if (c.fromLevelId !== undefined) return statusById(c.fromLevelId) === 'completed'
  return c.toLevelId !== undefined && (statusById(c.toLevelId) ?? 'notStarted') !== 'notStarted'
}

/**
 * The suggested next station: the first main level not completed yet – or its introduction while
 * that is unread and the level not started (ADR-048). Stations are keyed `kind:levelId`.
 */
function suggestedStation(levels: readonly Level[], progress: ProgressState): string | undefined {
  const main = LEARN_PATH.flatMap((c) => c.levels).filter((l) => l.optional !== true)
  const next = main
    .map((entry) => levels.find((l) => l.id === entry.levelId))
    .find((level) => level !== undefined && statusOf(progress, level.id, level.revision) !== 'completed')
  if (next === undefined) return undefined
  const unread =
    lessonFor(next.id) !== undefined &&
    !lessonSeen(next.id) &&
    statusOf(progress, next.id, next.revision) === 'notStarted'
  return `${unread ? 'lesson' : 'level'}:${next.id}`
}

/** A book station: the introduction before a level (ADR-046, ADR-048). */
function LessonStation({
  node,
  progress,
  levels,
  suggested,
}: {
  node: NodePlacement
  progress: ProgressState
  levels: readonly Level[]
  suggested: boolean
}) {
  const pandaSprite = usePandaSprite()
  const lesson = lessonFor(node.levelId)
  if (lesson === undefined) return null
  const seen = lessonSeen(node.levelId)
  const done = lessonDone(node.levelId, (id) => {
    const level = levels.find((l) => l.id === id)
    return level !== undefined && statusOf(progress, id, level.revision) === 'completed'
  })
  return (
    <li
      className={`station is-lesson${node.optional ? ' is-optional' : ''}${seen ? ' is-seen' : ''}${done ? ' is-done' : ''}${suggested ? ' is-suggested' : ''}`}
      style={{ gridRow: node.row + 1, gridColumn: node.column + 1 }}
    >
      <a href={formatRoute({ area: 'lesson', levelId: node.levelId })} className="station-link">
        {suggested && (
          <img
            className="station-panda"
            src={pandaSprite('panda-south-happy')}
            alt=""
            width="40"
            height="40"
          />
        )}
        <span className="station-mark" aria-hidden="true">
          <Icon name="book" />
        </span>
        <span className="station-title">
          <span className="visually-hidden">{t('learn.lessonStation')} </span>
          {lesson.title}
          <span className="visually-hidden">
            {[
              '',
              t(seen ? 'learn.lessonSeen' : 'learn.lessonUnseen'),
              ...(done ? [t('learn.lessonDone')] : []),
              ...(suggested ? [t('learn.suggested')] : []),
            ].join(', ')}
          </span>
        </span>
      </a>
    </li>
  )
}

function Station({
  node,
  level,
  progress,
  suggested,
}: {
  node: NodePlacement
  level: Level
  progress: ProgressState
  suggested: boolean
}) {
  const pandaSprite = usePandaSprite()
  const status = statusOf(progress, level.id, level.revision)
  const updated = newVersionAvailable(progress, level.id, level.revision)
  const typeIcon = taskTypeIcon(level)
  return (
    <li
      className={`station status-${status}${node.optional ? ' is-optional' : ''}${suggested ? ' is-suggested' : ''}`}
      style={{ gridRow: node.row + 1, gridColumn: node.column + 1 }}
    >
      <a href={formatRoute({ area: 'level', levelId: level.id, view: 'task' })} className="station-link">
        {suggested && (
          <img
            className="station-panda"
            src={pandaSprite('panda-south-happy')}
            alt=""
            width="40"
            height="40"
          />
        )}
        <span className="station-mark" aria-hidden="true">
          {status === 'completed' ? (
            <Icon name="check" />
          ) : node.optional ? (
            <Icon name="puzzle" />
          ) : (
            String(node.number)
          )}
        </span>
        {/* The name comes from the content (WCAG 2.5.3): "Level 3: Titel, Status, Schwierigkeit …". */}
        <span className="station-title">
          {node.number !== undefined && (
            <span className="visually-hidden">{t('learn.stationNumber', { n: node.number })} </span>
          )}
          {node.optional && <span className="station-badge">{t('learn.optionalBadge')}</span>}{' '}
          {level.metadata.title}
          {/* The kind of task (PD-034): an icon beside the title, its name for screen readers. */}
          {typeIcon !== undefined && (
            <span className="station-type" title={taskTypeLabel(level)} aria-hidden="true">
              <Icon name={typeIcon} />
            </span>
          )}
          <span className="visually-hidden">
            {[
              '',
              ...(typeIcon === undefined ? [] : [taskTypeLabel(level)]),
              t(STATUS_LABELS[status]),
              t('learn.difficulty', { n: level.metadata.difficulty }),
              ...(updated ? [t('learn.newVersionShort')] : []),
              ...(suggested ? [t('learn.suggested')] : []),
            ].join(', ')}
          </span>
        </span>
        {updated && (
          <span className="station-badge is-update" aria-hidden="true">
            {t('learn.newVersionShort')}
          </span>
        )}
      </a>
    </li>
  )
}

export function PathMap() {
  const library = useLevelLibrary((s) => s)
  const progress = useProgress((s) => s)
  const suggested = suggestedStation(library.builtIn, progress)
  return (
    <div className="path-map">
      {LAYOUT.map((chapterLayout, index) => {
        const { chapter, rows, nodes, connectors, decorations, margins } = chapterLayout
        const statusById = (id: string): ProgressStatus | undefined => {
          const level = findLevel(library, id)?.level
          return level === undefined ? undefined : statusOf(progress, level.id, level.revision)
        }
        const headingId = `chapter-${chapter.id}`
        const levelNodes = nodes.filter((n) => n.kind === 'level')
        const done = levelNodes.filter((n) => {
          const level = findLevel(library, n.levelId)?.level
          return level !== undefined && statusOf(progress, level.id, level.revision) === 'completed'
        }).length
        return (
          <section key={chapter.id} className="path-chapter" aria-labelledby={headingId}>
            <div className="path-chapter-head">
              <h3 id={headingId}>
                <span className="chapter-number">{t('learn.chapter', { n: index + 1 })}</span> {chapter.title}
              </h3>
              <p>{chapter.intro}</p>
              <p className="muted">{t('learn.chapterProgress', { done, total: levelNodes.length })}</p>
            </div>
            <div className="path-grid">
              <svg
                className="path-way"
                viewBox={`0 0 ${String(PATH_COLUMNS)} ${String(rows)}`}
                preserveAspectRatio="none"
                aria-hidden="true"
                focusable="false"
              >
                {/* Layers: border, gravel, stepping stones; walked parts turn green. */}
                {(['edge', 'fill', 'stones'] as const).map((layer) =>
                  connectors.map((c, i) => (
                    <path
                      key={`${layer}-${String(i)}`}
                      d={connectorPath(c)}
                      className={`way-${c.kind} way-${layer}${walked(c, statusById) ? ' is-walked' : ''}`}
                      vectorEffect="non-scaling-stroke"
                    />
                  )),
                )}
              </svg>
              <div
                className="path-decor"
                aria-hidden="true"
                style={{
                  gridTemplateRows: `repeat(${String(rows)}, var(--path-row))`,
                  ['--node-y' as string]: String(NODE_Y),
                }}
              >
                {decorations.map((d) => (
                  <span
                    key={`${String(d.row)}-${String(d.column)}`}
                    className={`plant plant-${d.kind} is-${d.align}${d.column === 0 ? ' in-left' : ''}`}
                    style={{ gridRow: d.row + 1, gridColumn: d.column + 1 }}
                  >
                    <Plant kind={d.kind} />
                  </span>
                ))}
              </div>
              {/* Wide screens only (CSS container query): scenery in the margins beside the way. */}
              <div
                className="path-margins"
                aria-hidden="true"
                style={{
                  gridTemplateRows: `repeat(${String(rows)}, var(--path-row))`,
                  ['--node-y' as string]: String(NODE_Y),
                }}
              >
                {margins.map((d) => (
                  <span
                    key={`${String(d.row)}-${String(d.column)}`}
                    className={`plant plant-${d.kind} is-${d.align}`}
                    style={{ gridRow: d.row + 1, gridColumn: d.column < 0 ? 1 : 2 }}
                  >
                    <Plant kind={d.kind} />
                  </span>
                ))}
              </div>
              <ol
                className="path-stations"
                style={{
                  gridTemplateRows: `repeat(${String(rows)}, var(--path-row))`,
                  ['--node-y' as string]: String(NODE_Y),
                }}
              >
                {nodes.map((node) => {
                  const key = `${node.kind}:${node.levelId}`
                  if (node.kind === 'lesson')
                    return (
                      <LessonStation
                        key={key}
                        node={node}
                        progress={progress}
                        levels={library.builtIn}
                        suggested={key === suggested}
                      />
                    )
                  const level = findLevel(library, node.levelId)?.level
                  if (level === undefined) return null
                  return (
                    <Station
                      key={key}
                      node={node}
                      level={level}
                      progress={progress}
                      suggested={key === suggested}
                    />
                  )
                })}
              </ol>
            </div>
          </section>
        )
      })}
    </div>
  )
}
