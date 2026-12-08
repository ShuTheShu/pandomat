// Transition table of an acceptor (PD-012) in three views of the same rules (PD-076): „Mit Sensoren“
// writes them like the table of every other program, with the sensors „Auf Bambus“ and „Felsen
// vorne“ (PD-075); „Mit Zeichen“ names only the symbol; „Kurz“ is one card per state whose fields
// wrap, so no horizontal scrolling is needed. Every view lists the rules in the same order, bamboo
// first, and always shows every rule. The level rule decides whether a rule can say „Nein“ („Ohne
// Falle“) or is open until chosen („Mit Falle“). Same model as the graph. A read-only program or a
// locked part shows its values as text (PD-034, ADR-096).
import { Fragment, useState } from 'react'
import { rulesOf, type AcceptorContext } from '../../core/acceptor'
import { isJump, transitionMatches } from '../../core/automaton'
import { missingCases, type RuleRead } from '../../core/automaton-commands'
import type { Automaton, AutomatonState, ConditionValue, Transition, WordSymbol } from '../../core/types'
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
    (x) => x.from === stateId && !isJump(x) && transitionMatches(x, ['blossomKind'], { blossomKind: symbol }),
  )
}

/** One rule line of a state: what it reads, and its rule or none yet. */
interface RuleEntry {
  readonly read: RuleRead
  readonly rule: Transition | undefined
  /** What it reads and its place among those lines: stays when an empty line gets its rule. */
  readonly key: string
}

const readOf = (t: Transition): string => (isJump(t) ? 'jump' : String(t.conditions.blossomKind ?? 'any'))

/**
 * The rule lines of a state, bamboo first. A deterministic acceptor has one line per symbol; with
 * several next states (PD-079) every rule of a symbol is a line of its own, and a symbol without a
 * rule keeps one empty line. Jumps come last – also where they are not allowed, so they can go.
 */
function ruleEntries(automaton: Automaton, stateId: string, context: AcceptorContext): RuleEntry[] {
  const several = rulesOf(context).nextStates
  const own = automaton.transitions.filter((x) => x.from === stateId)
  const reading = sensorRowOrder(context.alphabet).flatMap((symbol): RuleEntry[] => {
    const key = `${symbol}:0`
    if (!several) return [{ read: symbol, rule: ruleFor(automaton, stateId, symbol), key }]
    const rules = own.filter(
      (x) => !isJump(x) && transitionMatches(x, ['blossomKind'], { blossomKind: symbol }),
    )
    return rules.length === 0
      ? [{ read: symbol, rule: undefined, key }]
      : rules.map((rule, i) => ({ read: symbol, rule, key: `${symbol}:${String(i)}` }))
  })
  const jumps = own
    .filter(isJump)
    .map((rule, i) => ({ read: 'jump' as const, rule, key: `jump:${String(i)}` }))
  return [...reading, ...jumps]
}

/** Entries grouped by what they read, for the cards of „Kurz“. */
function groupedEntries(entries: readonly RuleEntry[]): { read: RuleRead; entries: RuleEntry[] }[] {
  const groups: { read: RuleRead; entries: RuleEntry[] }[] = []
  for (const entry of entries) {
    const group = groups.find((g) => g.read === entry.read)
    if (group === undefined) groups.push({ read: entry.read, entries: [entry] })
    else group.entries.push(entry)
  }
  return groups
}

/** The current states: all of them while the automaton follows all runs (PD-079). */
const isActiveState = (active: ActiveMarks, stateId: string): boolean =>
  active.runs?.stateIds.includes(stateId) ?? active.stateId === stateId

/** The rule took part in the last step; with several runs every rule taken. */
function ruleUsed(active: ActiveMarks, entry: RuleEntry): boolean {
  const { rule, read } = entry
  if (rule === undefined) return false
  if (active.runs !== undefined) return active.runs.transitionIds.includes(rule.id)
  return active.transitionId !== undefined && rule.id === active.transitionId && active.symbol === read
}

/** Classes of a rule line: no rule, used in the last step, waiting to be chosen. */
function entryClass(view: AcceptorView, active: ActiveMarks, entry: RuleEntry): string {
  const choice = entry.rule !== undefined && active.runs?.choiceIds.includes(entry.rule.id) === true
  return `${entry.rule === undefined ? missingClass(view) : ''}${ruleUsed(active, entry) ? ' is-last-rule' : ''}${choice ? ' is-choice' : ''}`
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
          data-guide={`symbolTarget-${String(automaton.states.indexOf(state))}-${symbol}`}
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

/**
 * The target of one rule of a nondeterministic acceptor (PD-079), or of a jump: each rule is a line
 * of its own. An empty line adds a rule; „✕ keine Regel“ or „✕ Sprung löschen“ removes it. A state
 * another rule of the same symbol already goes to is not offered: the same rule twice adds no run.
 */
function RuleTargetSelect({
  store,
  automaton,
  context,
  state,
  entry,
  access,
  plainNames = false,
}: ControlProps & { readonly entry: RuleEntry; readonly plainNames?: boolean }) {
  const { read, rule } = entry
  const target = (name: string) => (plainNames ? name : t('acceptor.table.goTo', { state: name }))
  const jump = read === 'jump'
  const label = jump
    ? t('acceptor.table.jumpFor', { state: state.name })
    : t('acceptor.table.cellFor', { symbol: symbolLabel(read, context.alphabet), state: state.name })
  const none = jump ? t('acceptor.table.noJump') : t('acceptor.table.noRun')
  // Jumps are a kind of change of their own (PD-096): a level may allow only them.
  const editable = jump
    ? rule === undefined
      ? access.state(state.id, 'jumps')
      : access.rule(rule, 'jumps')
    : rule === undefined
      ? access.state(state.id, 'addRules')
      : access.rule(rule, 'targets')
  const canClear = rule === undefined || access.rule(rule, jump ? 'jumps' : 'removeRules')
  if (!editable) {
    return (
      <ValueText
        text={rule === undefined ? none : target(stateName(automaton, rule.to))}
        marked={access.marked(false, { stateId: state.id, ...(rule === undefined ? {} : { rule }) })}
        label={label}
      />
    )
  }
  const taken = new Set(
    automaton.transitions
      .filter((x) => x.from === state.id && x.id !== rule?.id && readOf(x) === read)
      .map((x) => x.to),
  )
  // The first line of a symbol is where a guide points for „bei Lücke → …“ (symbolRuleOf).
  const guide =
    jump || entry.key !== `${read}:0`
      ? undefined
      : `symbolTarget-${String(automaton.states.indexOf(state))}-${read}`
  return (
    <select
      className={`target-select${rule === undefined ? ' is-no' : ''}`}
      value={rule?.to ?? ''}
      aria-label={label}
      data-guide={guide}
      onChange={(e) => {
        const value = e.target.value
        const s = store.getState()
        if (rule === undefined) {
          if (value === NEW_STATE) s.addAcceptorRuleToNewState(state.id, read)
          else if (value !== '') s.addAcceptorRule(state.id, read, value)
        } else if (value === NEW_STATE) s.setTargetToNewState(rule.id)
        else if (value === '') s.removeTransition(rule.id)
        else s.setTarget(rule.id, value)
      }}
    >
      {automaton.states
        .filter((x) => !taken.has(x.id))
        .map((x) => (
          <option key={x.id} value={x.id}>
            {target(x.name)}
          </option>
        ))}
      {access.kind('addStates') && <option value={NEW_STATE}>{t('program.newStateTarget')}</option>}
      {canClear && (
        <>
          <option disabled value="-">
            {t('acceptor.table.noSeparator')}
          </option>
          <option value="">{none}</option>
        </>
      )}
    </select>
  )
}

/**
 * „Selbst wählen“ (PD-079): a rule the next step waits for can be taken right in the table, with the
 * same words as the choice in the debugger.
 */
function ChoiceButton({
  automaton,
  active,
  entry,
}: {
  readonly automaton: Automaton
  readonly active: ActiveMarks
  readonly entry: RuleEntry
}) {
  const { rule } = entry
  const choose = active.choose
  if (rule === undefined || choose === undefined || active.runs?.choiceIds.includes(rule.id) !== true)
    return null
  const state = stateName(automaton, rule.to)
  return (
    <button
      type="button"
      className="tool-button choice-button"
      data-guide={`table-choice-${rule.id}`}
      onClick={() => {
        choose(rule.id)
      }}
    >
      {entry.read === 'jump' ? t('runs.choice.jump', { state }) : t('runs.choice.rule', { state })}
    </button>
  )
}

/** The target control of a rule line: per rule with several next states or for a jump, else per symbol. */
function EntryTarget(props: ControlProps & { readonly entry: RuleEntry; readonly plainNames?: boolean }) {
  const { entry, context } = props
  if (entry.read === 'jump' || rulesOf(context).nextStates) return <RuleTargetSelect {...props} />
  return <SymbolTargetSelect {...props} symbol={entry.read} />
}

/**
 * „+ Regel“ (PD-079): with several next states a state can get one more rule for a symbol, or a jump
 * without reading where jumps are allowed. The rule appears once its next state is chosen.
 */
function AddRule({ store, automaton, context, state, access }: ControlProps) {
  const [open, setOpen] = useState(false)
  const rules = rulesOf(context)
  // Reading rules need „Regeln hinzufügen“, jumps „Sprünge“ (PD-096).
  const reads: RuleRead[] = [
    ...(access.state(state.id, 'addRules') ? sensorRowOrder(context.alphabet) : []),
    ...(rules.jumps && access.state(state.id, 'jumps') ? (['jump'] as const) : []),
  ]
  const [chosen, setChosen] = useState<RuleRead | undefined>(undefined)
  if (!rules.nextStates || reads.length === 0) return null
  const read = chosen !== undefined && reads.includes(chosen) ? chosen : (reads[0] ?? 'pink')
  const label = t('acceptor.table.addRuleFor', { state: state.name })
  if (!open) {
    return (
      <button
        type="button"
        className="tool-button add-rule-button"
        aria-label={label}
        data-guide={`addRule-${String(automaton.states.indexOf(state))}`}
        onClick={() => {
          setOpen(true)
        }}
      >
        <Icon name="plus" />
        <span aria-hidden="true">{t('acceptor.table.addRule')}</span>
      </button>
    )
  }
  return (
    <div className="add-rule-row" role="group" aria-label={label}>
      <label className="field inline-field">
        <span>{t('acceptor.table.addRuleRead')}</span>
        <select
          value={read}
          onChange={(e) => {
            setChosen(reads.find((r) => r === e.target.value))
          }}
        >
          {reads.map((r) => (
            <option key={r} value={r}>
              {r === 'jump' ? t('acceptor.layout.jumpSymbol') : symbolLabel(r, context.alphabet)}
            </option>
          ))}
        </select>
      </label>
      <label className="field inline-field">
        <span>{t('acceptor.table.addRuleTarget')}</span>
        <select
          value=""
          data-guide={`addRule-${String(automaton.states.indexOf(state))}-target`}
          onChange={(e) => {
            const value = e.target.value
            if (value === '') return
            if (value === NEW_STATE) store.getState().addAcceptorRuleToNewState(state.id, read)
            else store.getState().addAcceptorRule(state.id, read, value)
            setOpen(false)
          }}
        >
          <option value="">{t('acceptor.table.pickTarget')}</option>
          {automaton.states.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
          {access.kind('addStates') && <option value={NEW_STATE}>{t('program.newStateTarget')}</option>}
        </select>
      </label>
      <button
        type="button"
        className="tool-button"
        onClick={() => {
          setOpen(false)
        }}
      >
        {t('acceptor.table.cancel')}
      </button>
    </div>
  )
}

/** A card cell of „Kurz“: what the rules read and their targets – with several next states one each. */
function SymbolCell(
  props: Props & { state: AutomatonState; read: RuleRead; entries: readonly RuleEntry[]; access: EditAccess },
) {
  const { automaton, context, view, active, state, read, entries, access } = props
  // „geändert“: a rule of the cell changed, or the start program's rule for this cell is gone.
  const rule = entries[0]?.rule
  const before =
    access.start === undefined || read === 'jump' ? undefined : ruleFor(access.start, state.id, read)
  const changed =
    entries.some((e) => e.rule !== undefined && access.ruleChanged(e.rule.id)) ||
    (before !== undefined && before.id !== rule?.id && access.ruleChanged(before.id))
  const classes = entries.map((e) => entryClass(view, active, e)).join('')
  return (
    <div
      className={`acceptor-rule symbol-cell${rule === undefined ? missingClass(view) : ''}${classes.includes('is-last-rule') ? ' is-last-rule' : ''}${classes.includes('is-choice') ? ' is-choice' : ''}`}
    >
      <span className="acceptor-rule-label" aria-hidden="true">
        {read === 'jump' ? (
          t('acceptor.table.jump')
        ) : (
          <>
            <SymbolGlyph symbol={read} />
            {t('acceptor.table.onSymbol', { symbol: symbolLabel(read, context.alphabet) })}
          </>
        )}
        {changed && <ChangedBadge />}
      </span>
      {entries.map((entry) => (
        <Fragment key={entry.key}>
          <EntryTarget {...props} automaton={automaton} entry={entry} />
          <ChoiceButton automaton={automaton} active={active} entry={entry} />
        </Fragment>
      ))}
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

export function EndOfWordControl({ store, automaton, view, state, access }: ControlProps) {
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
      data-guide={`endOfWord-${String(automaton.states.indexOf(state))}`}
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
  const used = active.endOfWord === true && isActiveState(active, state.id)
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
      {ruleEntries(automaton, state.id, context).map((entry) => (
        <div key={entry.key} className="field">
          <span>
            {entry.read === 'jump'
              ? t('acceptor.table.jump')
              : t('acceptor.table.onSymbol', { symbol: symbolLabel(entry.read, context.alphabet) })}
          </span>
          <EntryTarget {...props} state={state} entry={entry} access={access} />
        </div>
      ))}
      <AddRule {...props} state={state} access={access} />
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
  const entries = ruleEntries(automaton, state.id, context)
  const sensors = [sensorLabel(sensor), sensorLabel('rockFront')].join(', ')
  const endUsed = active.endOfWord === true && isActiveState(active, state.id)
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
          {entries.map((entry, i) => {
            const { read, rule } = entry
            return (
              <tr
                key={entry.key}
                className={`${read === 'jump' ? 'jump-row' : 'symbol-row'}${entryClass(view, active, entry)}`}
              >
                <th scope="row">{t('program.rule', { n: i + 1 })}</th>
                {/* A jump reads nothing: both sensors „egal“, no action (PD-079). */}
                <td>
                  <ConditionChip value={read === 'jump' ? 'any' : symbolCondition(read, sensor)} />
                </td>
                <td>
                  <ConditionChip value={read === 'jump' ? 'any' : false} />
                </td>
                {read === 'jump' ? (
                  <td className="no-action">{t('acceptor.layout.noAction')}</td>
                ) : (
                  <td>{rule !== undefined && <ReadMoveTile />}</td>
                )}
                <td>
                  <EntryTarget {...props} entry={entry} plainNames />
                  <ChoiceButton automaton={automaton} active={active} entry={entry} />
                </td>
              </tr>
            )
          })}
          <tr
            className={`end-row${endValue(state, view) === 'open' ? ' is-open' : ''}${endUsed ? ' is-last-rule' : ''}`}
          >
            <th scope="row">
              {t('program.rule', { n: entries.length + 1 })}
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
      <AddRule {...props} />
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
          {ruleEntries(automaton, state.id, context).map((entry, i) => {
            const { read } = entry
            return (
              <tr
                key={entry.key}
                className={`${read === 'jump' ? 'jump-row' : 'symbol-row'}${entryClass(view, active, entry)}`}
              >
                <th scope="row">{t('program.rule', { n: i + 1 })}</th>
                <td>
                  <span className="acceptor-rule-symbol">
                    {read === 'jump' ? (
                      t('acceptor.layout.jumpSymbol')
                    ) : (
                      <>
                        <SymbolGlyph symbol={read} />
                        {symbolLabel(read, context.alphabet)}
                      </>
                    )}
                  </span>
                </td>
                <td>
                  <EntryTarget {...props} entry={entry} plainNames />
                  <ChoiceButton automaton={automaton} active={active} entry={entry} />
                </td>
              </tr>
            )
          })}
          <tr
            className={`end-row${endValue(state, view) === 'open' ? ' is-open' : ''}${active.endOfWord === true && isActiveState(active, state.id) ? ' is-last-rule' : ''}`}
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
      <AddRule {...props} />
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
  const isActive = isActiveState(active, state.id)
  const collapsed = collapsible && !expanded && !isActive
  const isStart = automaton.startStateId === state.id
  return (
    <li
      data-state-id={state.id}
      className={`acceptor-state${isActive ? ' is-active' : ''}${state.accepting === true ? ' is-accepting' : ''}${collapsible ? ' is-collapsible' : ''}${collapsed ? ' is-collapsed' : ''}`}
    >
      <div className="acceptor-state-header">
        <StateNameInput store={store} automaton={automaton} stateId={state.id} readOnly={access.readOnly} />
        {isActive && <span className="badge active-badge">{t('program.active')}</span>}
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
        <>
          <div className="acceptor-rules">
            {groupedEntries(ruleEntries(automaton, state.id, context)).map((group) => (
              <SymbolCell key={group.read} {...props} read={group.read} entries={group.entries} />
            ))}
            <EndCell {...props} />
          </div>
          <AddRule {...props} />
        </>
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
        {t('acceptor.table.readRuleEnd')}
        {rulesOf(context).nextStates && ` ${t('acceptor.table.readRuleSeveral')}`}
        {rulesOf(context).jumps && ` ${t('acceptor.table.readRuleJumps')}`}
      </p>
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
