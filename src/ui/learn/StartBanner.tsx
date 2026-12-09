// What kind of task a level is, below the task text (PD-034): the banner of a level with a start
// program (find the bug, complete, build on it), what may change, the state limit, and for „Baue
// weiter“ where the program came from with „Mit dem Beispielprogramm neu beginnen“ (ADR-097).
import { useState } from 'react'
import { judgesByHand, taskType, type Level } from '../../core/types'
import { t, type MessageKey } from '../../i18n'
import {
  restartWithExample,
  useLevelEntryHref,
  useLevelLibrary,
  useLevelSession,
  type LevelSessionStoreApi,
} from '../../state/hooks'
import { findLevel } from '../../state/level-library'
import { Icon } from '../icons'
import '../styles/task-types.css'

const EDIT_KIND_TEXT = {
  addStates: 'task.editKind.addStates',
  removeStates: 'task.editKind.removeStates',
  sensors: 'task.editKind.sensors',
  addRules: 'task.editKind.addRules',
  removeRules: 'task.editKind.removeRules',
  conditions: 'task.editKind.conditions',
  actions: 'task.editKind.actions',
  targets: 'task.editKind.targets',
  accepting: 'task.editKind.accepting',
  jumps: 'task.editKind.jumps',
} as const satisfies Record<string, MessageKey>

const TYPE_TEXT = {
  build: 'task.type.build',
  predict: 'task.type.predict',
  judge: 'task.type.judge',
  fix: 'task.type.fix',
  complete: 'task.type.complete',
  continue: 'task.type.continue',
  distinguish: 'task.type.distinguish',
  findRun: 'task.type.findRun',
  findAll: 'task.type.findAll',
  stateTable: 'task.type.stateTable',
  followRun: 'task.type.followRun',
} as const satisfies Record<string, MessageKey>

/** The kind of task as a label (path map, book, level page). */
/** „Was passiert?“: a program, an automaton with its runs (PD-079), a pattern (PD-081) or no program. */
function predictBanner(level: Level): MessageKey {
  if (judgesByHand(level)) return 'task.banner.judge'
  if (level.task?.type === 'predict' && level.task.pattern !== undefined) return 'task.banner.predictPattern'
  return level.acceptor === undefined ? 'task.banner.predict' : 'task.banner.predictAcceptor'
}

export function taskTypeLabel(level: Level): string {
  const purpose = level.start?.purpose
  if (taskType(level) === 'build' && purpose !== undefined) return t(TYPE_TEXT[purpose])
  if (judgesByHand(level)) return t(TYPE_TEXT.judge)
  if (level.task?.type === 'findRun' && level.task.all === true) return t(TYPE_TEXT.findAll)
  return t(TYPE_TEXT[taskType(level)])
}

/** Icon per kind of task (concept §5.4); undefined for plain build levels. */
export function taskTypeIcon(
  level: Level,
): 'magnifier' | 'wrench' | 'pencil' | 'arrowRight' | 'scales' | undefined {
  if (taskType(level) === 'predict') return 'magnifier'
  if (taskType(level) === 'distinguish') return 'scales'
  switch (level.start?.purpose) {
    case 'fix':
      return 'wrench'
    case 'complete':
      return 'pencil'
    case 'continue':
      return 'arrowRight'
    case undefined:
      return undefined
  }
}

export function StartBanner({
  level,
  session,
  onRestart,
}: {
  readonly level: Level
  readonly session: LevelSessionStoreApi
  /** After „Mit dem Beispielprogramm neu beginnen“: shows the level with its new session. */
  readonly onRestart: () => void
}) {
  const source = useLevelSession(session, (s) => s.startSource)
  const [confirming, setConfirming] = useState(false)
  const previousId = level.start?.fromLevel
  const previous = useLevelLibrary((s) =>
    previousId === undefined ? undefined : findLevel(s, previousId)?.level,
  )
  const entryHref = useLevelEntryHref()
  const type = taskType(level)
  const purpose = level.start?.purpose
  const icon = taskTypeIcon(level)
  const lines: string[] = []
  if (type === 'predict') lines.push(t(predictBanner(level)))
  if (type === 'distinguish')
    lines.push(
      t(
        level.task?.type === 'distinguish' && level.task.patterns !== undefined
          ? 'task.banner.distinguishPatterns'
          : 'task.banner.distinguish',
      ),
    )
  if (purpose === 'fix') lines.push(t('task.banner.fix'))
  if (purpose === 'complete') lines.push(t('task.banner.complete'))
  if (purpose === 'continue') {
    const title = previous?.metadata.title ?? previousId ?? ''
    lines.push(
      source === 'previous'
        ? t('task.banner.continuePrevious', { title })
        : t('task.banner.continueExample', { title }),
    )
  }
  const editable = level.locks?.editable
  if (editable !== undefined && editable.length > 0)
    lines.push(t('task.banner.editable', { kinds: editable.map((k) => t(EDIT_KIND_TEXT[k])).join(', ') }))
  if (level.maxStates !== undefined)
    lines.push(
      level.maxStates === 1
        ? t('task.banner.maxStatesOne')
        : t('task.banner.maxStates', { max: level.maxStates }),
    )
  if (level.offerSplit === false) lines.push(t('task.banner.noSplit'))
  if (lines.length === 0) return null
  return (
    <div className={`start-banner is-${purpose ?? type}`}>
      <p className="start-banner-type">
        {icon !== undefined && <Icon name={icon} />} <strong>{taskTypeLabel(level)}</strong>
      </p>
      {lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
      {purpose === 'continue' && (
        <div className="level-actions">
          {previous !== undefined && (
            <a className="button" href={entryHref(previous)}>
              {t('task.openPrevious', { title: previous.metadata.title })}
            </a>
          )}
          <button
            type="button"
            className="tool-button"
            onClick={() => {
              setConfirming(true)
            }}
          >
            <Icon name="reset" />
            <span>{t('task.restartExample')}</span>
          </button>
          {confirming && (
            <div className="confirm-box" role="alertdialog" aria-label={t('task.restartExample')}>
              <p>{t('task.restartExampleConfirm')}</p>
              <button
                type="button"
                className="button danger"
                onClick={() => {
                  void restartWithExample(level.id).then(onRestart)
                }}
              >
                {t('task.restartExampleYes')}
              </button>{' '}
              <button
                type="button"
                className="button"
                onClick={() => {
                  setConfirming(false)
                }}
              >
                {t('task.cancel')}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
