// The learning path as a garden path (owner decision 26.11.2026, ADR-035): chapters with a winding
// way of level stations; optional "Knobel" levels branch off beside their main level. Everything is
// computed from learn-path.json. Semantically it is an ordered list of links per chapter; the way
// itself is decoration (aria-hidden).
import type { Level } from '../../core/types'
import { t, type MessageKey } from '../../i18n'
import { useLevelLibrary, useProgress } from '../../state/hooks'
import { LEARN_PATH } from '../../state/learn-path'
import { findLevel } from '../../state/level-library'
import { formatRoute } from '../../state/navigation'
import { newVersionAvailable, statusOf, type ProgressState, type ProgressStatus } from '../../state/progress'
import { Icon } from '../icons'
import { connectorPath, layoutPath, NODE_Y, PATH_COLUMNS, type NodePlacement } from './path-layout'

const STATUS_LABELS = {
  notStarted: 'learn.status.notStarted',
  inProgress: 'learn.status.inProgress',
  completed: 'learn.status.completed',
} as const satisfies Record<ProgressStatus, MessageKey>

const LAYOUT = layoutPath(LEARN_PATH)

/** The first main level not completed yet: the suggested next station. */
function suggestedLevel(levels: readonly Level[], progress: ProgressState): string | undefined {
  const main = LEARN_PATH.flatMap((c) => c.levels).filter((l) => l.optional !== true)
  return main.find((entry) => {
    const level = levels.find((l) => l.id === entry.levelId)
    return level !== undefined && statusOf(progress, level.id, level.revision) !== 'completed'
  })?.levelId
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
  const status = statusOf(progress, level.id, level.revision)
  const updated = newVersionAvailable(progress, level.id, level.revision)
  return (
    <li
      className={`station status-${status}${node.optional ? ' is-optional' : ''}${suggested ? ' is-suggested' : ''}`}
      style={{ gridRow: node.row + 1, gridColumn: node.column + 1 }}
    >
      <a href={formatRoute({ area: 'level', levelId: level.id, view: 'task' })} className="station-link">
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
          <span className="visually-hidden">
            {[
              '',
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
  const suggested = suggestedLevel(library.builtIn, progress)
  return (
    <div className="path-map">
      {LAYOUT.map((chapterLayout, index) => {
        const { chapter, rows, nodes, connectors } = chapterLayout
        const headingId = `chapter-${chapter.id}`
        const done = nodes.filter((n) => {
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
              <p className="muted">{t('learn.chapterProgress', { done, total: nodes.length })}</p>
            </div>
            <div className="path-grid">
              <svg
                className="path-way"
                viewBox={`0 0 ${String(PATH_COLUMNS)} ${String(rows)}`}
                preserveAspectRatio="none"
                aria-hidden="true"
                focusable="false"
              >
                {connectors.map((c, i) => (
                  <path
                    key={i}
                    d={connectorPath(c)}
                    className={c.kind === 'branch' ? 'way-branch' : 'way-main'}
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
              </svg>
              <ol
                className="path-stations"
                style={{
                  gridTemplateRows: `repeat(${String(rows)}, var(--path-row))`,
                  ['--node-y' as string]: String(NODE_Y),
                }}
              >
                {nodes.map((node) => {
                  const level = findLevel(library, node.levelId)?.level
                  if (level === undefined) return null
                  return (
                    <Station
                      key={node.levelId}
                      node={node}
                      level={level}
                      progress={progress}
                      suggested={node.levelId === suggested}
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
