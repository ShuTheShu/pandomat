// Form controls shared by the transition table and the graph details panel (one model, ADR-009).
import { useId, useRef, useState } from 'react'
import { LIMITS, STOP_STATE_ID } from '../../core/limits'
import {
  ACTIONS,
  SENSORS,
  type ActionId,
  type Automaton,
  type ConditionValue,
  type SensorId,
} from '../../core/types'
import { exclusiveSensorOf, sensorDomain } from '../../core/sensors'
import { t, type MessageKey } from '../../i18n'
import { useProgramEditor, type ProgramEditorStoreApi } from '../../state/hooks'
import { ACTION_ICONS, Icon } from '../icons'
import {
  actionLabel,
  actionSummary,
  conditionLabel,
  ruleGuideKey,
  ruleLabel,
  sensorLabel,
  stateName,
} from './labels'

/** Value of the choice "+ Neuer Zustand" in target selects (never a state id: ids are s1, s2 …). */
export const NEW_STATE = '__new_state__'

const conditionValues = (sensor: SensorId): readonly ConditionValue[] => [...sensorDomain(sensor), 'any']

/** Lock icon with the text „gesperrt“ for screen readers (icon and text, never colour only). */
export function LockMark() {
  return (
    <span className="lock-mark">
      <Icon name="lock" />
      <span className="visually-hidden">{t('programLocks.locked')}</span>
    </span>
  )
}

/** A state or rule locked as a whole (ADR-096); `hidden` where a sentence already says „gesperrt“. */
export function LockedBadge({ hidden = false }: { readonly hidden?: boolean }) {
  return (
    <span className="badge locked-badge" aria-hidden={hidden ? true : undefined}>
      <Icon name="lock" />
      {t('programLocks.locked')}
    </span>
  )
}

/** Differs from the start program; derived, never stored, no score (concept §2.2). */
export function ChangedBadge() {
  return <span className="badge changed-badge">{t('programLocks.changed')}</span>
}

/**
 * A value shown as text instead of a control: read-only program, or locked (`marked`). With
 * `label`, screen readers hear one sentence („Bei „Bambus“ in „A“: weiter mit B, gesperrt“), as a
 * cell without table headers has no other name (concept §6.1).
 */
export function ValueText({
  text,
  marked,
  label,
}: {
  readonly text: string
  readonly marked: boolean
  readonly label?: string
}) {
  const className = `value-text${marked ? ' is-locked' : ''}`
  if (label === undefined) {
    return (
      <span className={className}>
        {text}
        {marked && <LockMark />}
      </span>
    )
  }
  const sentence = t('programLocks.cellText', { cell: label, value: text })
  return (
    <span className={className}>
      <span className="visually-hidden">
        {marked ? t('programLocks.withLocked', { text: sentence }) : sentence}
      </span>
      <span aria-hidden="true">
        {text}
        {marked && (
          <span className="lock-mark">
            <Icon name="lock" />
          </span>
        )}
      </span>
    </span>
  )
}

/** The action a failed step could not carry out (PD-049): red frame and a word for screen readers. */
function FailedMark() {
  return <span className="failed-action-mark">{t('program.failedAction')}</span>
}

/** Symbol and short word of an action tile; screen readers hear the full name. */
function TileFace({ action }: { action: ActionId }) {
  return (
    <>
      <Icon name={ACTION_ICONS[action]} />
      <span className="action-tile-word" aria-hidden="true">
        {t(ACTION_SHORT[action])}
      </span>
      <span className="visually-hidden">{actionLabel(action)}</span>
    </>
  )
}

export const ACTION_SHORT = {
  move: 'program.actionShort.move',
  turnLeft: 'program.actionShort.turnLeft',
  turnRight: 'program.actionShort.turnRight',
  pickBlossom: 'program.actionShort.pickBlossom',
  placeBlossom: 'program.actionShort.placeBlossom',
} as const satisfies Record<ActionId, MessageKey>

/**
 * The actions of a rule as tiles from left to right, like the editable list (owner feedback after
 * PD-049, PD-050); „keine Aktion“ for an empty rule only for screen readers (PD-054).
 */
export function ActionText({
  automaton,
  transitionId,
  marked,
  failedIndex,
}: {
  automaton: Automaton
  transitionId: string
  marked: boolean
  failedIndex?: number | undefined
}) {
  const transition = automaton.transitions.find((x) => x.id === transitionId)
  if (transition === undefined) return null
  if (transition.actions.length === 0) return <ValueText text={actionSummary(transition)} marked={marked} />
  return (
    <ol className="action-tiles">
      {transition.actions.map((action, index) => (
        <li key={index} className={index === failedIndex ? 'is-failed-action' : undefined}>
          <span className={`action-tile is-static${marked ? ' is-locked' : ''}`}>
            <TileFace action={action} />
          </span>
          {index === failedIndex && <FailedMark />}
        </li>
      ))}
    </ol>
  )
}

export function StateNameInput({
  store,
  automaton,
  stateId,
  readOnly = false,
}: {
  store: ProgramEditorStoreApi
  automaton: Automaton
  stateId: string
  /** Given program: the name as text. Renaming is otherwise always allowed (ADR-096). */
  readOnly?: boolean
}) {
  const current = stateName(automaton, stateId)
  // Draft follows external renames (undo, other view) without an effect: reset during render.
  const [draft, setDraft] = useState({ value: current, source: current })
  if (draft.source !== current) setDraft({ value: current, source: current })
  const value = draft.value
  const setValue = (next: string) => {
    setDraft({ value: next, source: current })
  }
  const commitName = () => {
    if (value.trim() !== current) store.getState().renameState(stateId, value)
    else setValue(current)
  }
  if (readOnly) return <strong className="state-name-text">{current}</strong>
  return (
    <input
      className="state-name-input"
      data-guide={`stateName-${String(automaton.states.findIndex((s) => s.id === stateId))}`}
      value={value}
      maxLength={40}
      aria-label={t('program.stateNameFor', { state: current })}
      onChange={(e) => {
        setValue(e.target.value)
      }}
      onBlur={commitName}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commitName()
        if (e.key === 'Escape') setValue(current)
      }}
    />
  )
}

export function SensorPicker({
  store,
  automaton,
  stateId,
  editable = true,
  marked = false,
}: {
  store: ProgramEditorStoreApi
  automaton: Automaton
  stateId: string
  /** `false`: the selected sensors as text (read-only program or locked, ADR-096). */
  editable?: boolean
  marked?: boolean
}) {
  const state = automaton.states.find((s) => s.id === stateId)
  const hideBlossomKind = useProgramEditor(store, (s) => s.hideBlossomKind === true)
  const available = useProgramEditor(store, (s) => s.availableSensors)
  const hintId = useId()
  if (state === undefined) return null
  if (!editable) {
    if (state.selectedSensors.length === 0) return null
    return (
      <p className="sensor-list">
        <ValueText
          text={t('programLocks.sensorList', { sensors: state.selectedSensors.map(sensorLabel).join(', ') })}
          marked={marked}
        />
      </p>
    )
  }
  // Only the sensors introduced so far on the learning path (ADR-045); "Bambus?" only where white
  // blossoms are in play. A sensor a state already uses always stays, so it can be switched off.
  const sensors = SENSORS.filter(
    (s) =>
      state.selectedSensors.includes(s) ||
      ((available === undefined || available.includes(s)) && (s !== 'blossomKind' || !hideBlossomKind)),
  )
  // No sensor yet in this level: no sensor section at all.
  if (sensors.length === 0) return null
  const lockedSensor = sensors.find((s) => {
    const other = exclusiveSensorOf(s)
    return other !== undefined && state.selectedSensors.includes(other)
  })
  const lockedHint =
    lockedSensor === undefined
      ? undefined
      : t('program.exclusiveSensorHint', {
          first: sensorLabel('onBlossom'),
          second: sensorLabel('blossomKind'),
        })
  return (
    <fieldset className="sensor-picker">
      <legend>
        <span aria-hidden="true">{t('program.sensors')}</span>
        <span className="visually-hidden">{t('program.sensorsOf', { state: state.name })}</span>
      </legend>
      {sensors.map((sensor) => {
        // "Auf Bambus" and "Bambus?" exclude each other; the chip of the other one is locked.
        const other = exclusiveSensorOf(sensor)
        const locked = other !== undefined && state.selectedSensors.includes(other)
        return (
          <label
            key={sensor}
            className={`check-chip${locked ? ' is-locked' : ''}`}
            data-guide={`sensor-${String(automaton.states.indexOf(state))}-${sensor}`}
          >
            <input
              type="checkbox"
              checked={state.selectedSensors.includes(sensor)}
              disabled={locked}
              aria-describedby={locked ? `${hintId}-${sensor}` : undefined}
              onChange={() => {
                store.getState().toggleSensor(stateId, sensor)
              }}
            />
            <span>{sensorLabel(sensor)}</span>
            {locked && (
              <span id={`${hintId}-${sensor}`} className="visually-hidden">
                {t('program.exclusiveSensor', { other: sensorLabel(other) })}
              </span>
            )}
          </label>
        )
      })}
      {lockedHint !== undefined && <p className="sensor-hint muted">{lockedHint}</p>}
    </fieldset>
  )
}

export function ConditionSelect(props: {
  store: ProgramEditorStoreApi
  automaton: Automaton
  transitionId: string
  sensor: SensorId
  value: ConditionValue
}) {
  return (
    <select
      className={`condition-select value-${String(props.value)}`}
      data-guide={ruleGuideKey(props.automaton, props.transitionId, 'condition', props.sensor)}
      value={String(props.value)}
      aria-label={t('program.conditionFor', {
        sensor: sensorLabel(props.sensor),
        rule: ruleLabel(props.automaton, props.transitionId),
      })}
      onChange={(e) => {
        const value = conditionValues(props.sensor).find((v) => String(v) === e.target.value)
        if (value !== undefined) props.store.getState().setCondition(props.transitionId, props.sensor, value)
      }}
    >
      {conditionValues(props.sensor).map((v) => (
        <option key={String(v)} value={String(v)}>
          {conditionLabel(v)}
        </option>
      ))}
    </select>
  )
}

export function TargetSelect({
  store,
  automaton,
  transitionId,
  allowNewState = true,
}: {
  store: ProgramEditorStoreApi
  automaton: Automaton
  transitionId: string
  /** `false` where new states are locked (ADR-096): no „+ Neuer Zustand“. */
  allowNewState?: boolean
}) {
  const transition = automaton.transitions.find((x) => x.id === transitionId)
  if (transition === undefined) return null
  return (
    <select
      className="target-select"
      data-guide={ruleGuideKey(automaton, transitionId, 'target')}
      value={transition.to}
      aria-label={t('program.targetFor', { rule: ruleLabel(automaton, transitionId) })}
      onChange={(e) => {
        if (e.target.value === NEW_STATE) store.getState().setTargetToNewState(transitionId)
        else store.getState().setTarget(transitionId, e.target.value)
      }}
    >
      {automaton.states.map((s) => (
        <option key={s.id} value={s.id}>
          {s.name}
        </option>
      ))}
      <option value={STOP_STATE_ID}>{t('program.stop')}</option>
      {allowNewState && <option value={NEW_STATE}>{t('program.newStateTarget')}</option>}
    </select>
  )
}

/** Most actions a rule may have here: the level rule (PD-011) or the format limit. */
export function useMaxActions(store: ProgramEditorStoreApi): number {
  return useProgramEditor(store, (s) => s.rules?.maxActionsPerRule) ?? LIMITS.actionsPerTransitionMax
}

/**
 * The actions of a rule with everything to edit them, in one row (owner feedback 2026-11-28: the
 * table should be more compact): the tiles, the „+ Aktion“ tile at their end, and below them the
 * buttons of a chosen tile, the row of actions to append or the split hint.
 */
export function ActionEditor({
  store,
  automaton,
  transitionId,
  failedIndex,
  splittable,
}: {
  store: ProgramEditorStoreApi
  automaton: Automaton
  transitionId: string
  failedIndex?: number | undefined
  splittable: boolean
}) {
  return (
    <div className="action-editor">
      <ActionList store={store} automaton={automaton} transitionId={transitionId} failedIndex={failedIndex} />
      <ActionExtras store={store} automaton={automaton} transitionId={transitionId} splittable={splittable} />
    </div>
  )
}

const actionGuideKey = (automaton: Automaton, transitionId: string, index: number) => {
  const base = ruleGuideKey(automaton, transitionId, 'action')
  return base === undefined ? undefined : `${base}-${String(index)}`
}

/**
 * The actions of a rule (PD-011) as symbol tiles from left to right, in the order they run as one
 * step (owner feedback after PD-049, PD-050: dropdowns with buttons beside them made the column too
 * wide). Tapping a tile chooses it; below the tiles „nach links“, „nach rechts“, „ändern“ and
 * „entfernen“ act on it with one click. The tiles slide to their new place, and the chosen tile
 * follows its action, so „nach links“ can be pressed again.
 */
export function ActionList({
  store,
  automaton,
  transitionId,
  failedIndex,
}: {
  store: ProgramEditorStoreApi
  automaton: Automaton
  transitionId: string
  /** The action a failed step could not carry out (PD-049). */
  failedIndex?: number | undefined
}) {
  const [chosen, setChosen] = useState<number | undefined>(undefined)
  const [changing, setChanging] = useState(false)
  // The last move or removal, so the tiles can slide to where they are now (owner: „ich bin
  // verwirrt, weil sie das sofort ändert“). `n` makes a repeated move start its animation again.
  const [motion, setMotion] = useState<ActionMotion | undefined>(undefined)
  const toolsId = useId()
  const listRef = useRef<HTMLDivElement>(null)
  const transition = automaton.transitions.find((x) => x.id === transitionId)
  if (transition === undefined) return null
  const rule = ruleLabel(automaton, transitionId)
  const { actions } = transition
  // An empty rule says so only to screen readers: the „+ Aktion“ tile beside it is enough to see
  // (PD-054). Its first action comes from that tile, exactly like every further one (tester
  // feedback 2026-11-27, #5: the first and the second action looked different).
  if (actions.length === 0) return <p className="action-none visually-hidden">{t('program.noActions')}</p>
  const current = chosen !== undefined && chosen < actions.length ? chosen : undefined
  const chosenAction = current === undefined ? undefined : actions[current]
  const focusLater = (selector: string) => {
    requestAnimationFrame(() => {
      listRef.current?.querySelector<HTMLElement>(selector)?.focus()
    })
  }
  const nextMotion = (m: DistributiveOmit<ActionMotion, 'n'>): ActionMotion => ({
    ...m,
    n: (motion?.n ?? 0) + 1,
  })
  const move = (from: number, to: number, keep: string) => {
    store.getState().moveAction(transitionId, from, to)
    setMotion(nextMotion({ kind: 'move', from, to }))
    setChosen(to)
    focusLater(keep)
  }
  const close = (index: number) => {
    setChosen(undefined)
    setChanging(false)
    focusLater(`[data-tile="${String(index)}"]`)
  }
  return (
    <div className="action-tiles-box" ref={listRef}>
      <ol className="action-tiles">
        {actions.map((action, index) => {
          const slide = slideOf(motion, index)
          return (
            <li
              key={slide === undefined ? index : `${String(index)}-${String(motion?.n ?? 0)}`}
              className={`${index === failedIndex ? 'is-failed-action' : ''}${slide === undefined ? '' : ` ${slide}`}`}
            >
              <button
                type="button"
                className={`action-tile${index === current ? ' is-chosen' : ''}`}
                data-tile={index}
                data-guide={actionGuideKey(automaton, transitionId, index)}
                aria-pressed={index === current}
                aria-controls={index === current ? toolsId : undefined}
                aria-label={t('program.actionTile', { n: index + 1, rule, action: actionLabel(action) })}
                onClick={() => {
                  setChanging(false)
                  setChosen(index === current ? undefined : index)
                }}
              >
                <Icon name={ACTION_ICONS[action]} />
                <span className="action-tile-word" aria-hidden="true">
                  {t(ACTION_SHORT[action])}
                </span>
              </button>
              {index === failedIndex && <FailedMark />}
            </li>
          )
        })}
      </ol>
      {current !== undefined && chosenAction !== undefined && (
        <div
          id={toolsId}
          role="group"
          className="action-tools"
          aria-label={t('program.actionTools', { n: current + 1, action: actionLabel(chosenAction), rule })}
          onKeyDown={(e) => {
            if (e.key === 'Escape') close(current)
          }}
        >
          {current > 0 && (
            <button
              type="button"
              className="tool-button"
              data-tool="left"
              onClick={() => {
                move(current, current - 1, '[data-tool="left"]')
              }}
            >
              <Icon name="arrowLeft" />
              <span>{t('program.moveLeft')}</span>
            </button>
          )}
          {current < actions.length - 1 && (
            <button
              type="button"
              className="tool-button"
              data-tool="right"
              onClick={() => {
                move(current, current + 1, '[data-tool="right"]')
              }}
            >
              <span>{t('program.moveRight')}</span>
              <Icon name="arrowRight" />
            </button>
          )}
          <button
            type="button"
            className="tool-button"
            aria-expanded={changing}
            onClick={() => {
              setChanging(!changing)
            }}
          >
            <Icon name="pencil" />
            <span>{t('program.changeAction')}</span>
          </button>
          <button
            type="button"
            className="tool-button action-remove"
            onClick={() => {
              store.getState().setActionAt(transitionId, current, undefined)
              setMotion(nextMotion({ kind: 'remove', at: current }))
              setChosen(undefined)
              setChanging(false)
              const next = Math.min(current, actions.length - 2)
              requestAnimationFrame(() => {
                const box = listRef.current
                const target =
                  next >= 0
                    ? box?.querySelector<HTMLElement>(`[data-tile="${String(next)}"]`)
                    : box?.closest('td, .selection-details')?.querySelector<HTMLElement>('button')
                target?.focus()
              })
            }}
          >
            <Icon name="close" />
            <span>{t('program.removeAction')}</span>
          </button>
          {changing && (
            <div className="action-palette" role="group" aria-label={t('program.changeActionTo')}>
              {ACTIONS.map((a) => (
                <button
                  key={a}
                  type="button"
                  className="action-tile palette-action"
                  aria-label={actionLabel(a)}
                  aria-pressed={a === chosenAction}
                  onClick={() => {
                    store.getState().setActionAt(transitionId, current, a)
                    close(current)
                  }}
                >
                  <Icon name={ACTION_ICONS[a]} />
                  <span className="action-tile-word">{t(ACTION_SHORT[a])}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never

type ActionMotion =
  | { readonly kind: 'move'; readonly from: number; readonly to: number; readonly n: number }
  | { readonly kind: 'remove'; readonly at: number; readonly n: number }

/**
 * How tile `index` slides after the last change: the moved action comes from its old place and lights
 * up, the one it swapped with comes from the other side, and after a removal the tiles behind close up.
 */
function slideOf(motion: ActionMotion | undefined, index: number): string | undefined {
  if (motion === undefined) return undefined
  if (motion.kind === 'remove') return index >= motion.at ? 'slide-from-right' : undefined
  const left = motion.to < motion.from
  if (index === motion.to) return `${left ? 'slide-from-right' : 'slide-from-left'} is-moved`
  if (index === motion.from) return left ? 'slide-from-left' : 'slide-from-right'
  return undefined
}

/**
 * After the actions of a rule: the „+ Aktion“ tile opens a row of action buttons. Every tap appends
 * that action, also the same one again; the buttons stay open until „Fertig“ (tester feedback #7,
 * ADR-103). A button fires on every tap, unlike a select, which reports only a changed value.
 * Levels with one action per rule show nothing here; rules with more actions than allowed offer a
 * one-click split into single steps instead.
 */
export function ActionExtras({
  store,
  automaton,
  transitionId,
  splittable = true,
}: {
  store: ProgramEditorStoreApi
  automaton: Automaton
  transitionId: string
  /** `false`: no „In Einzelschritte aufteilen“ (`offerSplit: false`, ADR-101, or locks). */
  splittable?: boolean
}) {
  const max = useMaxActions(store)
  const [open, setOpen] = useState(false)
  const [announcement, setAnnouncement] = useState('')
  const toggleRef = useRef<HTMLButtonElement>(null)
  const paletteId = useId()
  const transition = automaton.transitions.find((x) => x.id === transitionId)
  if (transition === undefined) return null
  const rule = ruleLabel(automaton, transitionId)
  const count = transition.actions.length
  if (count > max) {
    return (
      <div className="split-actions">
        <p>{t('program.tooManyActions', { count })}</p>
        {splittable && (
          <button
            type="button"
            className="tool-button"
            aria-label={t('program.splitActionsFor', { rule })}
            onClick={() => {
              store.getState().splitActions(transitionId)
            }}
          >
            <Icon name="split" />
            <span>{t('program.splitActions')}</span>
          </button>
        )}
      </div>
    )
  }
  if (count === max) return null
  return (
    <div className="action-add">
      {/* A tile like the actions, at the end of their row (owner feedback 2026-11-28, PD-050). */}
      <button
        ref={toggleRef}
        type="button"
        className="action-tile add-action-toggle"
        data-guide={actionGuideKey(automaton, transitionId, count)}
        aria-expanded={open}
        aria-controls={open ? paletteId : undefined}
        aria-label={t(count === 0 ? 'program.addFirstActionFor' : 'program.addActionFor', { rule })}
        onClick={() => {
          setOpen(!open)
          setAnnouncement('')
        }}
      >
        <Icon name="plus" />
        <span className="action-tile-word">{t('program.addAction')}</span>
      </button>
      {open && (
        <div
          id={paletteId}
          role="group"
          className="action-palette"
          aria-label={t('program.appendActionTo', { rule })}
        >
          {ACTIONS.map((a) => (
            <button
              key={a}
              type="button"
              className="action-tile palette-action"
              aria-label={actionLabel(a)}
              onClick={() => {
                store.getState().appendAction(transitionId, a)
                setAnnouncement(t('program.actionAppended', { action: actionLabel(a), count: count + 1 }))
              }}
            >
              <Icon name={ACTION_ICONS[a]} />
              <span className="action-tile-word">{t(ACTION_SHORT[a])}</span>
            </button>
          ))}
          <button
            type="button"
            className="tool-button palette-done"
            onClick={() => {
              setOpen(false)
              toggleRef.current?.focus()
            }}
          >
            {t('program.appendDone')}
          </button>
          <span className="visually-hidden" aria-live="polite">
            {announcement}
          </span>
        </div>
      )}
    </div>
  )
}
