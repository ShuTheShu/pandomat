// Transition table of an acceptor (PD-012, concept §3.4 and §5.6): one card per state with one field
// per symbol of the alphabet and one for the end of the word; the fields wrap, so no horizontal
// scrolling is needed (owner feedback). „Ausführlich“ writes the same rules as rows like every other
// program (PD-073), in help stage 1 with the sensors „Auf Bambus“ and „Felsen vorne“ (PD-075). The
// help stage decides what is shown;
// "Mehr Hilfe anzeigen" can only add scaffolding. Same model as the graph. A read-only program or a
// locked part shows its values as text (PD-034, ADR-096).
import { useState } from 'react'
import type { AcceptorContext } from '../../core/acceptor'
import { transitionMatches } from '../../core/automaton'
import { missingCases } from '../../core/automaton-commands'
import type { Automaton, AutomatonState, ConditionValue, WordSymbol } from '../../core/types'
import type { Selection } from '../../state/program-editor'
import { t } from '../../i18n'
import type { AcceptorView, RulesLayout } from '../../state/acceptor-help'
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
  /** „Ausführlich“ (rows like every program) or „Kurz“ (cards), PD-073; the graph panel ignores it. */
  readonly layout?: RulesLayout
}

type ControlProps = Omit<Props, 'active'> & { readonly state: AutomatonState; readonly access: EditAccess }

function ruleFor(automaton: Automaton, stateId: string, symbol: WordSymbol) {
  return automaton.transitions.find(
    (x) => x.from === stateId && transitionMatches(x, ['blossomKind'], { blossomKind: symbol }),
  )
}

/** Target for one symbol of one state ("weiter mit …"), or no rule. */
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
  /** „Ausführlich“ (PD-073): the column „Folgezustand“ names the state alone, as for every program. */
  readonly plainNames?: boolean
}) {
  const target = (name: string) => (plainNames ? name : t('acceptor.table.goTo', { state: name }))
  const rule = ruleFor(automaton, state.id, symbol)
  const label = symbolLabel(symbol, context.alphabet)
  const missingText = view.silentNo
    ? view.showSilentNo
      ? t('acceptor.table.silentNo')
      : t('acceptor.table.noRule')
    : t('acceptor.table.missing')
  // A cell with a rule changes its target (or loses the rule); an empty cell gets a new rule.
  const editable = rule === undefined ? access.state(state.id, 'addRules') : access.rule(rule, 'targets')
  const canClear = rule === undefined || access.rule(rule, 'removeRules')
  const cellLabel = t('acceptor.table.cellFor', { symbol: label, state: state.name })
  return (
    <div className="symbol-cell-body">
      {view.showReadMove && rule !== undefined && (
        <span className="read-move" title={t('acceptor.readMoveHint')}>
          <Icon name="lock" />
          {t('acceptor.readMove')}
        </span>
      )}
      {editable ? (
        <select
          className={`target-select${rule === undefined ? ' is-empty' : ''}${view.silentNo ? ' is-silent' : ''}`}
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
          {canClear && <option value="">{missingText}</option>}
          {automaton.states.map((s) => (
            <option key={s.id} value={s.id}>
              {target(s.name)}
            </option>
          ))}
          {access.kind('addStates') && <option value={NEW_STATE}>{t('program.newStateTarget')}</option>}
        </select>
      ) : (
        <ValueText
          text={rule === undefined ? missingText : target(stateName(automaton, rule.to))}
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
      className={`acceptor-rule symbol-cell${rule === undefined ? ' is-missing' : ''}${used ? ' is-last-rule' : ''}`}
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

/** End of the word: a rule "Ja / Nein / ?" (help stages 1-2, or more help) or the Ja-Zustand switch. */
export function EndOfWordControl({ store, view, state, access }: ControlProps) {
  const editable = access.state(state.id, 'accepting')
  if (!editable) {
    const value = state.accepting === true ? 'yes' : state.accepting === false ? 'no' : 'open'
    const shown = view.endOpenAllowed || value !== 'open' ? value : 'no'
    const text = view.endAsRule
      ? t(END_TEXT[shown])
      : state.accepting === true
        ? t('acceptor.acceptingState')
        : t('programLocks.notAccepting')
    return (
      <ValueText
        text={text}
        marked={access.marked(false, { stateId: state.id })}
        label={t('acceptor.table.endFor', { state: state.name })}
      />
    )
  }
  if (!view.endAsRule) {
    return (
      <label className="check-chip">
        <input
          type="checkbox"
          checked={state.accepting === true}
          aria-label={t('acceptor.table.acceptingFor', { state: state.name })}
          onChange={(e) => {
            store.getState().setAccepting(state.id, e.target.checked)
          }}
        />
        <span aria-hidden="true">{t('acceptor.acceptingState')}</span>
      </label>
    )
  }
  const value = state.accepting === true ? 'yes' : state.accepting === false ? 'no' : 'open'
  const shown = view.endOpenAllowed || value !== 'open' ? value : 'no'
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
      {view.endOpenAllowed && <option value="open">{t('acceptor.end.open')}</option>}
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
      className={`acceptor-rule end-cell${state.accepting === undefined && view.endOpenAllowed ? ' is-open' : ''}${used ? ' is-last-rule' : ''}`}
    >
      {view.endAsRule && (
        <span className="acceptor-rule-label" aria-hidden="true">
          <Icon name="flag" />
          {t('acceptor.table.atEnd')}
        </span>
      )}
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
      {context.alphabet.map((symbol) => (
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
 * „Ausführlich“ in help stage 1 (PD-075): the rules of a state written exactly like the table of every
 * other program, with the two sensors the panda reads – „Auf Bambus“ (or „Bambus?“) and „Felsen
 * vorne“. One row per symbol („Felsen vorne: nein“, the locked „Vorwärts“, the next state) and the
 * end of the word as the last rule („egal“, „Felsen vorne: ja“, no action, Ja or Nein): in a bed the
 * panda faces the rock exactly when the word is over. Rows, values and actions are fixed; only the
 * next state and the verdict are chosen. The same model and controls as the cards.
 */
function AcceptorSensorRows(props: Props & { state: AutomatonState; access: EditAccess }) {
  const { automaton, context, view, active, state } = props
  const cellView = { ...view, showReadMove: false }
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
            {view.showReadMove && <th scope="col">{t('program.columnActions')}</th>}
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
                className={`symbol-row${rule === undefined ? ' is-missing' : ''}${used ? ' is-last-rule' : ''}`}
              >
                <th scope="row">{t('program.rule', { n: i + 1 })}</th>
                <td>
                  <ConditionChip value={symbolCondition(symbol, sensor)} />
                </td>
                <td>
                  <ConditionChip value={false} />
                </td>
                {view.showReadMove && <td>{rule !== undefined && <ReadMoveTile />}</td>}
                <td>
                  <SymbolTargetSelect {...props} view={cellView} symbol={symbol} plainNames />
                </td>
              </tr>
            )
          })}
          <tr
            className={`end-row${state.accepting === undefined && view.endOpenAllowed ? ' is-open' : ''}${endUsed ? ' is-last-rule' : ''}`}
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
            {view.showReadMove && <td className="no-action">{t('acceptor.layout.noAction')}</td>}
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
 * „Ausführlich“ from help stage 2 (PD-073): the rules of a state written like the table of every
 * other program – the fixed sensor „Zeichen“, one row per symbol with the locked action „Vorwärts“ and the next state,
 * and a row for the end of the word. The same model and controls as the cards.
 */
function AcceptorRuleRows(props: Props & { state: AutomatonState; access: EditAccess }) {
  const { automaton, context, view, active, state } = props
  // The action has its own column here, so the select does not repeat it.
  const cellView = { ...view, showReadMove: false }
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
            {view.showReadMove && <th scope="col">{t('program.columnActions')}</th>}
            <th scope="col">{t('program.columnTarget')}</th>
          </tr>
        </thead>
        <tbody>
          {context.alphabet.map((symbol, i) => {
            const rule = ruleFor(automaton, state.id, symbol)
            const used =
              active.transitionId !== undefined &&
              rule?.id === active.transitionId &&
              active.symbol === symbol
            return (
              <tr
                key={symbol}
                className={`symbol-row${rule === undefined ? ' is-missing' : ''}${used ? ' is-last-rule' : ''}`}
              >
                <th scope="row">{t('program.rule', { n: i + 1 })}</th>
                <td>
                  <span className="acceptor-rule-symbol">
                    <SymbolGlyph symbol={symbol} />
                    {symbolLabel(symbol, context.alphabet)}
                  </span>
                </td>
                {view.showReadMove && <td>{rule !== undefined && <ReadMoveTile />}</td>}
                <td>
                  <SymbolTargetSelect {...props} view={cellView} symbol={symbol} plainNames />
                </td>
              </tr>
            )
          })}
          <tr
            className={`end-row${state.accepting === undefined && view.endOpenAllowed ? ' is-open' : ''}${active.endOfWord === true && active.stateId === state.id ? ' is-last-rule' : ''}`}
          >
            <th scope="row">{t('acceptor.layout.endRow')}</th>
            <td>
              <span className="acceptor-rule-symbol">
                <img className="word-end-flag" src={SPRITE_URLS['end-flag']} alt="" width={12} height={20} />
                {t('acceptor.layout.endSymbol')}
              </span>
            </td>
            {view.showReadMove && <td />}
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
        {!view.endAsRule && state.accepting === true && (
          <span className="badge accepting-badge" aria-hidden="true">
            {t('acceptor.yesBadge')}
          </span>
        )}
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
      {props.layout === 'long' && view.showSensors ? (
        <AcceptorSensorRows {...props} />
      ) : props.layout === 'long' ? (
        <AcceptorRuleRows {...props} />
      ) : (
        <div className="acceptor-rules">
          {context.alphabet.map((symbol) => (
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
      <p className="muted read-rule">
        {view.endAsRule ? t('acceptor.table.readRuleEnd') : t('acceptor.table.readRuleMark')}
      </p>
      <ul className="acceptor-states" aria-label={t('acceptor.table.caption')}>
        {automaton.states.map((state) => (
          <AcceptorStateCard key={state.id} {...props} state={state} access={access} />
        ))}
      </ul>
      {missing.length > 0 && !access.readOnly && (
        <div className="trap-hint">
          <p className="muted">
            {view.silentNo
              ? t('acceptor.trap.optional', { n: missing.length })
              : t('acceptor.trap.needed', { n: missing.length })}
          </p>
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
