// Transition table of an acceptor (PD-012) in three views of the same rules (PD-076): „Mit Sensoren“
// writes them like the table of every other program, with the sensors „Auf Bambus“ and „Felsen
// vorne“ (PD-075); „Mit Zeichen“ names only the symbol; „Kurz“ is one card per state whose fields
// wrap, so no horizontal scrolling is needed. Every view lists the rules in the same order, bamboo
// first, and always shows every rule. The level rule decides whether a rule can say „Nein“ („Ohne
// Falle“) or is open until chosen („Mit Falle“). Same model as the graph. A read-only program or a
// locked part shows its values as text (PD-034, ADR-096).
import { useState } from 'react'
import type { AcceptorContext } from '../../core/acceptor'
import { transitionMatches } from '../../core/automaton'
import { missingCases } from '../../core/automaton-commands'
import type { Automaton, AutomatonState, ConditionValue, WordSymbol } from '../../core/types'
import type { Selection } from '../../state/program-editor'
import { t } from '../../i18n'
import type { AcceptorView } from '../../state/rule-views'
import type { ProgramEditorStoreApi } from '../../state/hooks'
import { SPRITE_URLS } from '../../render/sprite-urls'
import { ACTION_ICONS, Icon } from '../icons'
import { sensorRowOrder, symbolCondition, symbolLabel, symbolSensor } from './acceptor-labels'
import { SymbolGlyph } from '../simulation/WordBar'
import { ChangedBadge, LockedBadge, NEW_STATE, StateNameInput, ValueText } from './controls'
import { useEditAccess, type EditAccess } from './edit-access'
import { actionLabel, conditionLabel, sensorLabel, stateName } from './labels'
import type { ActiveMarks } from './TransitionTable'

interface Props {
  readonly store: ProgramEditorStoreApi
  readonly automaton: Automaton
  readonly context: AcceptorContext
  readonly view: AcceptorView
  readonly active: ActiveMarks
}

type ControlProps = Omit<Props, 'active'> & { readonly state: AutomatonState; readonly access: EditAccess }

function ruleFor(automaton: Automaton, stateId: string, symbol: WordSymbol) {
  return automaton.transitions.find(
    (x) => x.from === stateId && transitionMatches(x, ['blossomKind'], { blossomKind: symbol }),
  )
}

/** The value of a rule without a target: open („Mit Falle“) or „Nein“ („Ohne Falle“), PD-076. */
export const missingText = (view: AcceptorView): string =>
  view.noOption ? t('acceptor.table.no') : t('acceptor.table.missing')

/** Target for one symbol of one state ("weiter mit …"), „Nein“ or open. */
export function SymbolTargetSelect({
  store,
  automaton,
  context,
  view,
  state,
  symbol,
  access,
  plainNames = false,
}: ControlProps & {
  readonly symbol: WordSymbol
  /** Rows (PD-073): the column „Folgezustand“ names the state alone, as for every program. */
  readonly plainNames?: boolean
}) {
  const target = (name: string) => (plainNames ? name : t('acceptor.table.goTo', { state: name }))
  const rule = ruleFor(automaton, state.id, symbol)
  const label = symbolLabel(symbol, context.alphabet)
  const none = missingText(view)
  // A cell with a rule changes its target (or loses the rule); an empty cell gets a new rule.
  const editable = rule === undefined ? access.state(state.id, 'addRules') : access.rule(rule, 'targets')
  const canClear = rule === undefined || access.rule(rule, 'removeRules')
  const cellLabel = t('acceptor.table.cellFor', { symbol: label, state: state.name })
  return (
    <div className="symbol-cell-body">
      {editable ? (
        <select
          className={`target-select${rule === undefined ? (view.noOption ? ' is-no' : ' is-empty') : ''}`}
          value={rule?.to ?? ''}
          aria-label={cellLabel}
          onChange={(e) => {
            if (e.target.value === NEW_STATE) {
              store.getState().setSymbolTargetToNewState(state.id, symbol)
              return
            }
            const to = e.target.value === '' ? undefined : e.target.value
            store.getState().setSymbolTarget(state.id, symbol, to)
          }}
        >
          {canClear && !view.noOption && <option value="">{none}</option>}
          {automaton.states.map((s) => (
            <option key={s.id} value={s.id}>
              {target(s.name)}
            </option>
          ))}
          {access.kind('addStates') && <option value={NEW_STATE}>{t('program.newStateTarget')}</option>}
          {/* „Nein“ is a trap that is already built in (PD-076): below a line, never like a state. */}
          {canClear && view.noOption && (
            <>
              <option disabled value="-">
                {t('acceptor.table.noSeparator')}
              </option>
              <option value="">{none}</option>
            </>
          )}
        </select>
      ) : (
        <ValueText
          text={rule === undefined ? none : target(stateName(automaton, rule.to))}
          marked={access.marked(false, { stateId: state.id, ...(rule === undefined ? {} : { rule }) })}
          label={cellLabel}
        />
      )}
    </div>
  )
}

function SymbolCell(props: Props & { state: AutomatonState; symbol: WordSymbol; access: EditAccess }) {
  const { automaton, context, active, state, symbol, access } = props
  const rule = ruleFor(automaton, state.id, symbol)
  const used =
    active.transitionId !== undefined && rule?.id === active.transitionId && active.symbol === symbol
  // „geändert“: the cell's rule changed, or the start program's rule for this cell is gone.
  const before = access.start === undefined ? undefined : ruleFor(access.start, state.id, symbol)
  const changed =
    (rule !== undefined && access.ruleChanged(rule.id)) ||
    (before !== undefined && before.id !== rule?.id && access.ruleChanged(before.id))
  return (
    <div
      className={`acceptor-rule symbol-cell${rule === undefined ? missingClass(props.view) : ''}${used ? ' is-last-rule' : ''}`}
    >
      <span className="acceptor-rule-label" aria-hidden="true">
        <SymbolGlyph symbol={symbol} />
        {t('acceptor.table.onSymbol', { symbol: symbolLabel(symbol, context.alphabet) })}
        {changed && <ChangedBadge />}
      </span>
      <SymbolTargetSelect {...props} />
      {changed && <span className="visually-hidden">{t('programLocks.changed')}</span>}
    </div>
  )
}

/** A rule without a target: dashed while open („Mit Falle“), red as „Nein“ („Ohne Falle“). */
const missingClass = (view: AcceptorView): string => (view.noOption ? ' is-no' : ' is-missing')

/**
 * The end of the word: Ja or Nein in every view (PD-076); „Mit Falle“ it can still be open. „Ohne
 * Falle“ an undecided end already says Nein. A Ja-state is a name, not a control.
 */
export function endValue(state: AutomatonState, view: AcceptorView): 'yes' | 'no' | 'open' {
  if (state.accepting === true) return 'yes'
  if (state.accepting === false || !view.openAllowed) return 'no'
  return 'open'
}

export function EndOfWordControl({ store, view, state, access }: ControlProps) {
  const shown = endValue(state, view)
  if (!access.state(state.id, 'accepting')) {
    return (
      <ValueText
        text={t(END_TEXT[shown])}
        marked={access.marked(false, { stateId: state.id })}
        label={t('acceptor.table.endFor', { state: state.name })}
      />
    )
  }
  return (
    <select
      className={`end-select value-${shown}`}
      value={shown}
      aria-label={t('acceptor.table.endFor', { state: state.name })}
      onChange={(e) => {
        const v = e.target.value
        store.getState().setAccepting(state.id, v === 'yes' ? true : v === 'no' ? false : undefined)
      }}
    >
      {view.openAllowed && <option value="open">{t('acceptor.end.open')}</option>}
      <option value="yes">{t('acceptor.end.yes')}</option>
      <option value="no">{t('acceptor.end.no')}</option>
    </select>
  )
}

const END_TEXT = {
  yes: 'acceptor.end.yes',
  no: 'acceptor.end.no',
  open: 'acceptor.end.open',
} as const

function EndCell(props: Props & { state: AutomatonState; access: EditAccess }) {
  const { view, active, state } = props
  const used = active.endOfWord === true && active.stateId === state.id
  return (
    <div
      className={`acceptor-rule end-cell${endValue(state, view) === 'open' ? ' is-open' : ''}${used ? ' is-last-rule' : ''}`}
    >
      <span className="acceptor-rule-label" aria-hidden="true">
        <Icon name="flag" />
        {t('acceptor.table.atEnd')}
      </span>
      <EndOfWordControl {...props} />
    </div>
  )
}

/** Editing panel of the graph for an acceptor: a selected state, or the source of a selected arrow. */
export function AcceptorDetails(props: Omit<Props, 'active'> & { readonly selection: Selection }) {
  const { store, automaton, context, selection } = props
  const access = useEditAccess(store, automaton)
  const s = () => store.getState()
  if (selection === undefined) {
    return (
      <p className="muted selection-hint">
        {access.readOnly ? t('programLocks.selectHint') : t('acceptor.selectHint')}
      </p>
    )
  }
  const stateId =
    selection.kind === 'state' ? selection.id : automaton.transitions.find((x) => x.id === selection.id)?.from
  const state = automaton.states.find((x) => x.id === stateId)
  if (state === undefined) return null
  const heading = access.readOnly ? t('programLocks.stateDetails') : t('program.stateDetails')
  const isStart = automaton.startStateId === state.id
  return (
    <section className="selection-details" aria-label={heading}>
      <header className="details-header">
        <h3>{heading}</h3>
        {access.stateLocked(state.id) && <LockedBadge />}
        {access.stateChanged(state.id) && <ChangedBadge />}
        <button
          type="button"
          className="mini-button"
          aria-label={t('program.closeDetails')}
          title={t('program.closeDetails')}
          onClick={() => {
            s().select(undefined)
          }}
        >
          <Icon name="close" />
        </button>
      </header>
      <label className="field">
        <span>{t('program.stateName')}</span>
        <StateNameInput store={store} automaton={automaton} stateId={state.id} readOnly={access.readOnly} />
      </label>
      {access.kind('targets') ? (
        <label className="check-chip">
          <input
            type="checkbox"
            checked={isStart}
            disabled={isStart}
            onChange={() => {
              s().setStart(state.id)
            }}
          />
          <span>{t('program.isStart')}</span>
        </label>
      ) : (
        isStart && <ValueText text={t('program.isStart')} marked={access.marked(false)} />
      )}
      {sensorRowOrder(context.alphabet).map((symbol) => (
        <div key={symbol} className="field">
          <span>{t('acceptor.table.onSymbol', { symbol: symbolLabel(symbol, context.alphabet) })}</span>
          <SymbolTargetSelect {...props} state={state} symbol={symbol} access={access} />
        </div>
      ))}
      <div className="field">
        <span>{t('acceptor.table.atEnd')}</span>
        <EndOfWordControl {...props} state={state} access={access} />
      </div>
      {access.state(state.id, 'removeStates') && (
        <button
          type="button"
          className="tool-button danger"
          onClick={() => {
            s().removeState(state.id)
          }}
        >
          <Icon name="trash" />
          <span>{t('program.deleteStateLabel', { state: state.name })}</span>
        </button>
      )}
    </section>
  )
}

/** The locked action „Vorwärts“ of a reading rule, as a tile in the column „Aktion“. */
export function ReadMoveTile() {
  return (
    <span className="read-move-tile" title={t('acceptor.readMoveHint')}>
      <Icon name="lock" />
      <Icon name={ACTION_ICONS.move} />
      <span className="read-move-text">{actionLabel('move')}</span>
    </span>
  )
}

/** A fixed sensor value („ja“, „nein“, „egal“, „golden“ …), coloured like the condition selects. */
export function ConditionChip({ value }: { readonly value: ConditionValue }) {
  return <span className={`condition-chip value-${String(value)}`}>{conditionLabel(value)}</span>
}

/**
 * „Mit Sensoren“ (PD-075, PD-076): the rules of a state written exactly like the table of every
 * other program, with the two sensors the panda reads – „Auf Bambus“ (or „Bambus?“) and „Felsen
 * vorne“. One row per symbol („Felsen vorne: nein“, the locked „Vorwärts“, the next state) and the
 * end of the word as the last rule („egal“, „Felsen vorne: ja“, no action, Ja or Nein): in a bed the
 * panda faces the rock exactly when the word is over. Rows, values and actions are fixed; only the
 * next state and the verdict are chosen. The same model and controls as the cards.
 */
function AcceptorSensorRows(props: Props & { state: AutomatonState; access: EditAccess }) {
  const { automaton, context, view, active, state } = props
  const sensor = symbolSensor(context.alphabet)
  const symbols = sensorRowOrder(context.alphabet)
  const sensors = [sensorLabel(sensor), sensorLabel('rockFront')].join(', ')
  const endUsed = active.endOfWord === true && active.stateId === state.id
  return (
    <>
      <p className="acceptor-sensor-line">
        <Icon name="lock" />
        {t('acceptor.layout.sensors', { sensors })}
      </p>
      <table className="rules-table acceptor-rule-table acceptor-sensor-table">
        <caption className="visually-hidden">{t('program.rulesCaption', { state: state.name })}</caption>
        <thead>
          <tr>
            <th scope="col">{t('program.columnRule')}</th>
            <th scope="col">{sensorLabel(sensor)}</th>
            <th scope="col">{sensorLabel('rockFront')}</th>
            <th scope="col">{t('program.columnActions')}</th>
            <th scope="col">{t('program.columnTarget')}</th>
          </tr>
        </thead>
        <tbody>
          {symbols.map((symbol, i) => {
            const rule = ruleFor(automaton, state.id, symbol)
            const used =
              active.transitionId !== undefined &&
              rule?.id === active.transitionId &&
              active.symbol === symbol
            return (
              <tr
                key={symbol}
                className={`symbol-row${rule === undefined ? missingClass(view) : ''}${used ? ' is-last-rule' : ''}`}
              >
                <th scope="row">{t('program.rule', { n: i + 1 })}</th>
                <td>
                  <ConditionChip value={symbolCondition(symbol, sensor)} />
                </td>
                <td>
                  <ConditionChip value={false} />
                </td>
                <td>{rule !== undefined && <ReadMoveTile />}</td>
                <td>
                  <SymbolTargetSelect {...props} symbol={symbol} plainNames />
                </td>
              </tr>
            )
          })}
          <tr
            className={`end-row${endValue(state, view) === 'open' ? ' is-open' : ''}${endUsed ? ' is-last-rule' : ''}`}
          >
            <th scope="row">
              {t('program.rule', { n: symbols.length + 1 })}
              <span className="end-row-note">
                <img className="word-end-flag" src={SPRITE_URLS['end-flag']} alt="" width={12} height={20} />
                {t('acceptor.layout.endRow')}
              </span>
            </th>
            <td>
              <ConditionChip value="any" />
            </td>
            <td>
              <ConditionChip value={true} />
            </td>
            <td className="no-action">{t('acceptor.layout.noAction')}</td>
            <td>
              <EndOfWordControl {...props} />
            </td>
          </tr>
        </tbody>
      </table>
    </>
  )
}

/**
 * „Mit Zeichen“ (PD-073, PD-076): the rules of a state as rows – the fixed sensor „Zeichen“, one row
 * per symbol with the next state, and a row for the end of the word. „Vorwärts“ happens by itself
 * and is not written. The same model and controls as the cards.
 */
function AcceptorRuleRows(props: Props & { state: AutomatonState; access: EditAccess }) {
  const { automaton, context, view, active, state } = props
  return (
    <>
      <p className="acceptor-sensor-line">
        <Icon name="lock" />
        {t('acceptor.layout.sensor')}
      </p>
      <table className="rules-table acceptor-rule-table">
        <caption className="visually-hidden">{t('program.rulesCaption', { state: state.name })}</caption>
        <thead>
          <tr>
            <th scope="col">{t('program.columnRule')}</th>
            <th scope="col">{t('acceptor.layout.symbolColumn')}</th>
            <th scope="col">{t('program.columnTarget')}</th>
          </tr>
        </thead>
        <tbody>
          {sensorRowOrder(context.alphabet).map((symbol, i) => {
            const rule = ruleFor(automaton, state.id, symbol)
            const used =
              active.transitionId !== undefined &&
              rule?.id === active.transitionId &&
              active.symbol === symbol
            return (
              <tr
                key={symbol}
                className={`symbol-row${rule === undefined ? missingClass(view) : ''}${used ? ' is-last-rule' : ''}`}
              >
                <th scope="row">{t('program.rule', { n: i + 1 })}</th>
                <td>
                  <span className="acceptor-rule-symbol">
                    <SymbolGlyph symbol={symbol} />
                    {symbolLabel(symbol, context.alphabet)}
                  </span>
                </td>
                <td>
                  <SymbolTargetSelect {...props} symbol={symbol} plainNames />
                </td>
              </tr>
            )
          })}
          <tr
            className={`end-row${endValue(state, view) === 'open' ? ' is-open' : ''}${active.endOfWord === true && active.stateId === state.id ? ' is-last-rule' : ''}`}
          >
            <th scope="row">{t('acceptor.layout.endRow')}</th>
            <td>
              <span className="acceptor-rule-symbol">
                <img className="word-end-flag" src={SPRITE_URLS['end-flag']} alt="" width={12} height={20} />
                {t('acceptor.layout.endSymbol')}
              </span>
            </td>
            <td>
              <EndOfWordControl {...props} />
            </td>
          </tr>
        </tbody>
      </table>
    </>
  )
}

function AcceptorStateCard(props: Props & { state: AutomatonState; access: EditAccess }) {
  const { store, automaton, context, view, active, state, access } = props
  const s = () => store.getState()
  const [expanded, setExpanded] = useState(false)
  const locked = access.stateLocked(state.id)
  // Phones (concept §6.2): a locked state is folded until expanded, or while the run is in it.
  const collapsible = locked && !access.readOnly
  const collapsed = collapsible && !expanded && active.stateId !== state.id
  const isStart = automaton.startStateId === state.id
  return (
    <li
      data-state-id={state.id}
      className={`acceptor-state${active.stateId === state.id ? ' is-active' : ''}${state.accepting === true ? ' is-accepting' : ''}${collapsible ? ' is-collapsible' : ''}${collapsed ? ' is-collapsed' : ''}`}
    >
      <div className="acceptor-state-header">
        <StateNameInput store={store} automaton={automaton} stateId={state.id} readOnly={access.readOnly} />
        {active.stateId === state.id && <span className="badge active-badge">{t('program.active')}</span>}
        {locked && <LockedBadge />}
        {access.stateChanged(state.id) && <ChangedBadge />}
        {access.kind('targets') ? (
          <label className="check-chip">
            <input
              type="radio"
              name="start-state"
              checked={isStart}
              aria-label={t('acceptor.table.startFor', { state: state.name })}
              onChange={() => {
                s().setStart(state.id)
              }}
            />
            <span aria-hidden="true">{t('program.isStart')}</span>
          </label>
        ) : (
          isStart && (
            <span className="badge start-badge">
              <ValueText text={t('program.isStart')} marked={access.marked(false)} />
            </span>
          )
        )}
        {isStart && access.startChanged() && <ChangedBadge />}
        {access.state(state.id, 'removeStates') && (
          <button
            type="button"
            className="mini-button"
            aria-label={t('program.deleteStateLabel', { state: state.name })}
            title={t('program.deleteStateLabel', { state: state.name })}
            onClick={() => {
              s().removeState(state.id)
            }}
          >
            <Icon name="trash" />
          </button>
        )}
        {collapsible && (
          <button
            type="button"
            className="tool-button collapse-toggle"
            aria-expanded={!collapsed}
            onClick={() => {
              setExpanded(collapsed)
            }}
          >
            <span>{collapsed ? t('programLocks.showRules') : t('programLocks.hideRules')}</span>
          </button>
        )}
      </div>
      {view.layout === 'sensors' ? (
        <AcceptorSensorRows {...props} />
      ) : view.layout === 'symbols' ? (
        <AcceptorRuleRows {...props} />
      ) : (
        <div className="acceptor-rules">
          {sensorRowOrder(context.alphabet).map((symbol) => (
            <SymbolCell key={symbol} {...props} symbol={symbol} />
          ))}
          <EndCell {...props} />
        </div>
      )}
    </li>
  )
}

export function AcceptorTable(props: Props) {
  const { store, automaton, context, view } = props
  const access = useEditAccess(store, automaton)
  const s = () => store.getState()
  const missing = missingCases(automaton, context.alphabet)
  // „Fangzustand ergänzen“ adds a state and a rule for every missing case, locked states included.
  const canAddTrap =
    access.kind('addStates') &&
    access.kind('addRules') &&
    missing.every((m) => !access.stateLocked(m.stateId))
  return (
    <div className="acceptor-table-wrap">
      <p className="muted read-rule">{t('acceptor.table.readRuleEnd')}</p>
      <ul className="acceptor-states" aria-label={t('acceptor.table.caption')}>
        {automaton.states.map((state) => (
          <AcceptorStateCard key={state.id} {...props} state={state} access={access} />
        ))}
      </ul>
      {/* „Ohne Falle“ a rule without a target says „Nein“, so nothing is missing there (PD-076). */}
      {missing.length > 0 && !access.readOnly && view.openAllowed && (
        <div className="trap-hint">
          <p className="muted">{t('acceptor.trap.needed', { n: missing.length })}</p>
          {canAddTrap && (
            <button
              type="button"
              className="tool-button"
              onClick={() => {
                s().addTrapState()
              }}
            >
              <Icon name="plus" />
              <span>{t('acceptor.trap.add')}</span>
            </button>
          )}
        </div>
      )}
    </div>
  )
}
