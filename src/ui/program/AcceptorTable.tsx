// Transition table of an acceptor (PD-012, concept §3.4 and §5.6): one row per state, one column per
// symbol of the alphabet and one for the end of the word. The help stage decides what is shown;
// "Mehr Hilfe anzeigen" can only add scaffolding. Same model as the graph.
import type { AcceptorContext } from '../../core/acceptor'
import { transitionMatches } from '../../core/automaton'
import { missingCases } from '../../core/automaton-commands'
import type { Automaton, AutomatonState, WordSymbol } from '../../core/types'
import type { Selection } from '../../state/program-editor'
import { t } from '../../i18n'
import type { AcceptorView } from '../../state/acceptor-help'
import type { ProgramEditorStoreApi } from '../../state/hooks'
import { Icon } from '../icons'
import { symbolLabel } from './acceptor-labels'
import { StateNameInput } from './controls'
import type { ActiveMarks } from './TransitionTable'

interface Props {
  readonly store: ProgramEditorStoreApi
  readonly automaton: Automaton
  readonly context: AcceptorContext
  readonly view: AcceptorView
  readonly active: ActiveMarks
}

type ControlProps = Omit<Props, 'active'> & { readonly state: AutomatonState }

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
}: ControlProps & { readonly symbol: WordSymbol }) {
  const rule = ruleFor(automaton, state.id, symbol)
  const label = symbolLabel(symbol, context.alphabet)
  const missingText = view.silentNo
    ? view.showSilentNo
      ? t('acceptor.table.silentNo')
      : t('acceptor.table.noRule')
    : t('acceptor.table.missing')
  return (
    <div className="symbol-cell-body">
      {view.showReadMove && rule !== undefined && (
        <span className="read-move" title={t('acceptor.readMoveHint')}>
          <Icon name="lock" />
          {t('acceptor.readMove')}
        </span>
      )}
      <select
        className={`target-select${rule === undefined ? ' is-empty' : ''}${view.silentNo ? ' is-silent' : ''}`}
        value={rule?.to ?? ''}
        aria-label={t('acceptor.table.cellFor', { symbol: label, state: state.name })}
        onChange={(e) => {
          const to = e.target.value === '' ? undefined : e.target.value
          store.getState().setSymbolTarget(state.id, symbol, to)
        }}
      >
        <option value="">{missingText}</option>
        {automaton.states.map((s) => (
          <option key={s.id} value={s.id}>
            {t('acceptor.table.goTo', { state: s.name })}
          </option>
        ))}
      </select>
    </div>
  )
}

function SymbolCell(props: Props & { state: AutomatonState; symbol: WordSymbol }) {
  const { automaton, active, state, symbol } = props
  const rule = ruleFor(automaton, state.id, symbol)
  const used =
    active.transitionId !== undefined && rule?.id === active.transitionId && active.symbol === symbol
  return (
    <td className={`symbol-cell${rule === undefined ? ' is-missing' : ''}${used ? ' is-last-rule' : ''}`}>
      <SymbolTargetSelect {...props} />
    </td>
  )
}

/** End of the word: a rule "Ja / Nein / ?" (help stages 1-2, or more help) or the Ja-Zustand switch. */
export function EndOfWordControl({ store, view, state }: ControlProps) {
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

function EndCell(props: Props & { state: AutomatonState }) {
  const { view, active, state } = props
  const used = active.endOfWord === true && active.stateId === state.id
  return (
    <td
      className={`end-cell${state.accepting === undefined && view.endOpenAllowed ? ' is-open' : ''}${used ? ' is-last-rule' : ''}`}
    >
      <EndOfWordControl {...props} />
    </td>
  )
}

/** Editing panel of the graph for an acceptor: a selected state, or the source of a selected arrow. */
export function AcceptorDetails(props: Omit<Props, 'active'> & { readonly selection: Selection }) {
  const { store, automaton, context, selection } = props
  const s = () => store.getState()
  if (selection === undefined) return <p className="muted selection-hint">{t('acceptor.selectHint')}</p>
  const stateId =
    selection.kind === 'state' ? selection.id : automaton.transitions.find((x) => x.id === selection.id)?.from
  const state = automaton.states.find((x) => x.id === stateId)
  if (state === undefined) return null
  return (
    <section className="selection-details" aria-label={t('program.stateDetails')}>
      <header className="details-header">
        <h3>{t('program.stateDetails')}</h3>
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
        <StateNameInput store={store} automaton={automaton} stateId={state.id} />
      </label>
      <label className="check-chip">
        <input
          type="checkbox"
          checked={automaton.startStateId === state.id}
          disabled={automaton.startStateId === state.id}
          onChange={() => {
            s().setStart(state.id)
          }}
        />
        <span>{t('program.isStart')}</span>
      </label>
      {context.alphabet.map((symbol) => (
        <div key={symbol} className="field">
          <span>{t('acceptor.table.onSymbol', { symbol: symbolLabel(symbol, context.alphabet) })}</span>
          <SymbolTargetSelect {...props} state={state} symbol={symbol} />
        </div>
      ))}
      <div className="field">
        <span>{t('acceptor.table.atEnd')}</span>
        <EndOfWordControl {...props} state={state} />
      </div>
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
    </section>
  )
}

export function AcceptorTable(props: Props) {
  const { store, automaton, context, view, active } = props
  const s = () => store.getState()
  const missing = missingCases(automaton, context.alphabet).length
  return (
    <div className="acceptor-table-wrap">
      <p className="muted read-rule">
        {view.endAsRule ? t('acceptor.table.readRuleEnd') : t('acceptor.table.readRuleMark')}
      </p>
      <div className="table-scroll">
        <table className="rules-table acceptor-table">
          <caption>{t('acceptor.table.caption')}</caption>
          <thead>
            <tr>
              <th scope="col">{t('acceptor.table.state')}</th>
              <th scope="col">{t('program.isStart')}</th>
              {context.alphabet.map((symbol) => (
                <th scope="col" key={symbol}>
                  {t('acceptor.table.onSymbol', { symbol: symbolLabel(symbol, context.alphabet) })}
                </th>
              ))}
              <th scope="col">{view.endAsRule ? t('acceptor.table.atEnd') : t('acceptor.acceptingState')}</th>
              <th scope="col">
                <span className="visually-hidden">{t('program.columnDelete')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {automaton.states.map((state) => (
              <tr
                key={state.id}
                data-state-id={state.id}
                className={`${active.stateId === state.id ? 'is-active' : ''}${state.accepting === true ? ' is-accepting' : ''}`}
              >
                <th scope="row">
                  <StateNameInput store={store} automaton={automaton} stateId={state.id} />
                  {active.stateId === state.id && (
                    <span className="badge active-badge">{t('program.active')}</span>
                  )}
                  {!view.endAsRule && state.accepting === true && (
                    <span className="badge accepting-badge" aria-hidden="true">
                      {t('acceptor.yesBadge')}
                    </span>
                  )}
                </th>
                <td>
                  <input
                    type="radio"
                    name="start-state"
                    checked={automaton.startStateId === state.id}
                    aria-label={t('acceptor.table.startFor', { state: state.name })}
                    onChange={() => {
                      s().setStart(state.id)
                    }}
                  />
                </td>
                {context.alphabet.map((symbol) => (
                  <SymbolCell key={symbol} {...props} state={state} symbol={symbol} />
                ))}
                <EndCell {...props} state={state} />
                <td>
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
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {missing > 0 && (
        <div className="trap-hint">
          <p className="muted">
            {view.silentNo
              ? t('acceptor.trap.optional', { n: missing })
              : t('acceptor.trap.needed', { n: missing })}
          </p>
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
        </div>
      )}
    </div>
  )
}
