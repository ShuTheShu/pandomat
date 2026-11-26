// Transition table (requirements §E): the same automaton as the graph, fully keyboard accessible.
import { useEffect, useId, useRef } from 'react'
import type { Automaton, AutomatonState, WordSymbol } from '../../core/types'
import { t } from '../../i18n'
import type { ProgramEditorStoreApi } from '../../state/hooks'
import { Icon } from '../icons'
import { ActionSelect, ConditionSelect, SensorPicker, StateNameInput, TargetSelect } from './controls'
import { describeDiagnostic, diagnosticsFor, overlappingRules, ruleNumber, sensorLabel } from './labels'
import type { Diagnostic } from '../../core/diagnostics'

export interface ActiveMarks {
  readonly stateId: string | undefined
  readonly transitionId: string | undefined
  /** Acceptors: the symbol read in the last step, and whether the end of the word decided. */
  readonly symbol?: WordSymbol | undefined
  readonly endOfWord?: boolean | undefined
}

interface Props {
  readonly store: ProgramEditorStoreApi
  readonly automaton: Automaton
  readonly diagnostics: readonly Diagnostic[]
  readonly active: ActiveMarks
}

function StateSection({
  store,
  automaton,
  diagnostics,
  active,
  state,
  tableId,
}: Props & { state: AutomatonState; tableId: string }) {
  const s = () => store.getState()
  const rules = automaton.transitions.filter((x) => x.from === state.id)
  const isStart = automaton.startStateId === state.id
  const overlaps = overlappingRules(diagnostics)
  // Fewer words in the table (tester feedback, ADR-045): a state without rules only says so; its
  // warnings ("cases without a rule") stay in the list of notes below the program.
  const own = diagnosticsFor(automaton, diagnostics, state.id).filter(
    (d) => rules.length > 0 || d.severity === 'error',
  )
  // Several tables on one page (examples of an introduction, ADR-046): ids and the start radio group
  // belong to this table.
  const captionId = `${tableId}-rules-${state.id}`
  return (
    <section
      className={`state-section${active.stateId === state.id ? ' is-active' : ''}`}
      aria-labelledby={captionId}
      data-state-id={state.id}
    >
      <header className="state-header">
        <StateNameInput store={store} automaton={automaton} stateId={state.id} />
        {active.stateId === state.id && <span className="badge active-badge">{t('program.active')}</span>}
        <label className="check-chip">
          <input
            type="radio"
            name={`${tableId}-start-state`}
            checked={isStart}
            onChange={() => {
              s().setStart(state.id)
            }}
          />
          <span>{t('program.isStart')}</span>
        </label>
        <button
          type="button"
          className="tool-button danger"
          aria-label={t('program.deleteStateLabel', { state: state.name })}
          title={t('program.deleteStateLabel', { state: state.name })}
          onClick={() => {
            s().removeState(state.id)
          }}
        >
          <Icon name="trash" />
        </button>
      </header>
      <SensorPicker store={store} automaton={automaton} stateId={state.id} />
      <div className="table-scroll">
        <table className="rules-table">
          <caption id={captionId}>{t('program.rulesCaption', { state: state.name })}</caption>
          <thead>
            <tr>
              <th scope="col">{t('program.columnRule')}</th>
              {state.selectedSensors.map((sensor) => (
                <th scope="col" key={sensor}>
                  {sensorLabel(sensor)}
                </th>
              ))}
              <th scope="col">{t('program.columnActions')}</th>
              <th scope="col">{t('program.columnTarget')}</th>
              <th scope="col">
                <span className="visually-hidden">{t('program.columnDelete')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rules.map((rule) => {
              const n = ruleNumber(automaton, rule)
              const label = t('program.rule', { n })
              const isLast = active.transitionId === rule.id
              const overlap = overlaps.has(rule.id)
              return (
                <tr
                  key={rule.id}
                  className={`${isLast ? 'is-last-rule' : ''}${overlap ? ' has-error' : ''}`}
                  data-rule-id={rule.id}
                >
                  <th scope="row">
                    {label}
                    {overlap && <span className="badge error-badge">{t('program.error')}</span>}
                    {isLast && <span className="badge active-badge">{t('program.lastRule')}</span>}
                  </th>
                  {state.selectedSensors.map((sensor) => (
                    <td key={sensor}>
                      <ConditionSelect
                        store={store}
                        automaton={automaton}
                        transitionId={rule.id}
                        sensor={sensor}
                        value={rule.conditions[sensor] ?? 'any'}
                      />
                    </td>
                  ))}
                  <td>
                    <ActionSelect store={store} automaton={automaton} transitionId={rule.id} />
                  </td>
                  <td>
                    <TargetSelect store={store} automaton={automaton} transitionId={rule.id} />
                  </td>
                  <td>
                    <button
                      type="button"
                      className="mini-button"
                      aria-label={t('program.deleteRule', { rule: label })}
                      title={t('program.deleteRule', { rule: label })}
                      onClick={() => {
                        s().removeTransition(rule.id)
                      }}
                    >
                      <Icon name="trash" />
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {rules.length === 0 && <p className="muted">{t('program.noRules')}</p>}
      {own.length > 0 && (
        <ul className="inline-diagnostics">
          {own.map((d, i) => {
            const text = describeDiagnostic(automaton, d)
            return (
              <li
                key={`${d.code}-${String(i)}`}
                className={d.severity === 'error' ? 'is-error' : 'is-warning'}
              >
                <strong>{d.severity === 'error' ? t('program.error') : t('program.warning')}:</strong>{' '}
                {text.detail}
              </li>
            )
          })}
        </ul>
      )}
      <button
        type="button"
        className="tool-button"
        data-guide={`addRule-${String(automaton.states.indexOf(state))}`}
        onClick={() => {
          s().addTransition(state.id)
        }}
      >
        <Icon name="plus" />
        <span>{t('program.addRuleTo', { state: state.name })}</span>
      </button>
    </section>
  )
}

/**
 * While debugging, keeps the rule just used visible inside the scrolling program column (wide
 * screens, ADR-038). Only that column scrolls; the page and the world stay where they are.
 */
function useFollowLastRule(transitionId: string | undefined) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (transitionId === undefined) return
    const rows = ref.current?.querySelectorAll<HTMLElement>('tr[data-rule-id]') ?? []
    const row = [...rows].find((r) => r.dataset.ruleId === transitionId)
    const column = row?.closest<HTMLElement>('.sandbox-program')
    if (row === undefined || column === null || column === undefined) return
    if (column.scrollHeight <= column.clientHeight) return
    const r = row.getBoundingClientRect()
    const c = column.getBoundingClientRect()
    if (r.top < c.top) column.scrollTop -= c.top - r.top + 8
    else if (r.bottom > c.bottom) column.scrollTop += r.bottom - c.bottom + 8
  }, [transitionId])
  return ref
}

export function TransitionTable(props: Props) {
  const ref = useFollowLastRule(props.active.transitionId)
  const tableId = useId()
  return (
    <div className="transition-table" ref={ref}>
      {props.automaton.states.map((state) => (
        <StateSection key={state.id} {...props} state={state} tableId={tableId} />
      ))}
    </div>
  )
}
