// Transition table (requirements §E): the same automaton as the graph, fully keyboard accessible.
import { Fragment, useEffect, useId, useRef, useState } from 'react'
import type { RunMarks } from '../../state/runs'
import type { Automaton, AutomatonState, WordSymbol } from '../../core/types'
import { t } from '../../i18n'
import type { ProgramEditorStoreApi } from '../../state/hooks'
import { hasMissingCase } from '../../core/rule-cases'
import { Icon } from '../icons'
import { useMediaQuery } from '../useMediaQuery'
import {
  ActionEditor,
  ActionText,
  ChangedBadge,
  ConditionSelect,
  LockedBadge,
  LockMark,
  SensorPicker,
  StateNameInput,
  TargetSelect,
  ValueText,
} from './controls'
import { useEditAccess, type EditAccess } from './edit-access'
import {
  conditionLabel,
  describeDiagnostic,
  diagnosticsFor,
  overlappingRules,
  ruleNumber,
  ruleSentence,
  sensorLabel,
  stateName,
} from './labels'
import type { Diagnostic } from '../../core/diagnostics'

export interface ActiveMarks {
  readonly stateId: string | undefined
  readonly transitionId: string | undefined
  /** A step that failed (PD-049): its rule and the action that could not be carried out. */
  readonly failed?: { readonly transitionId: string; readonly actionIndex: number } | undefined
  /** Acceptors: the symbol read in the last step, and whether the end of the word decided. */
  readonly symbol?: WordSymbol | undefined
  readonly endOfWord?: boolean | undefined
  /** Acceptors „Ohne Falle“: a rule of the active state said „Nein“ (PD-076). */
  readonly noRule?: boolean | undefined
  /** Nondeterministic acceptors (PD-079): the current states, rules taken, lit path and choices. */
  readonly runs?: RunMarks | undefined
  /** „Selbst wählen“: takes the chosen rule or jump as the next step (table row, graph arrow). */
  readonly choose?: ((transitionId: string) => void) | undefined
  /** „Mitlaufen“ (PD-085): the arrows the open column follows, lit as a hint. */
  readonly hintIds?: readonly string[] | undefined
  /** „Mitlaufen“: a tap on a state ticks it in the open column (instead of selecting it). */
  readonly pick?: ((stateId: string) => void) | undefined
}

/**
 * PD-053: below this width every rule takes two lines. Line 1 holds the rule,
 * its conditions and its action tiles, line 2 „→ weiter mit [Folgezustand]“.
 *
 * Trade-off: line 2 is a real second table row with one cell spanning all columns, chosen by JS
 * (matchMedia) instead of CSS grid on the rows. A table whose rows are restyled as grid or flex
 * loses its table semantics in some screen readers (Safari/VoiceOver); a second row keeps the
 * table, its column headers and the row headers intact. The cost: on phones the table has no
 * „Folgezustand“ column; the select keeps its full name („Folgezustand für Regel 1 …“) and the
 * second row follows its rule directly, so the reading order stays rule → next state.
 */
const TWO_LINE_QUERY = '(max-width: 600px)'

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
  access,
  twoLines,
}: Props & { state: AutomatonState; tableId: string; access: EditAccess; twoLines: boolean }) {
  const s = () => store.getState()
  const [expanded, setExpanded] = useState(false)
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
  const locked = access.stateLocked(state.id)
  // Phones (concept §6.2): a locked state is folded until expanded, or while the run is in it.
  const collapsible = locked && !access.readOnly
  const collapsed = collapsible && !expanded && active.stateId !== state.id
  const canStart = access.kind('targets')
  const sensorsEditable = access.state(state.id, 'sensors')
  // Every case has exactly one rule (PD-046): no rule is deleted, „egal“ merges rules instead.
  // „+ Regel“ appears only for cases an older file left open, until the first edit fills them.
  const missingCase = hasMissingCase(automaton, state.id)
  const columnCount = state.selectedSensors.length + (twoLines ? 2 : 3)
  return (
    <section
      className={`state-section${active.stateId === state.id ? ' is-active' : ''}${collapsible ? ' is-collapsible' : ''}${collapsed ? ' is-collapsed' : ''}`}
      aria-labelledby={captionId}
      data-state-id={state.id}
    >
      <header className="state-header">
        <StateNameInput store={store} automaton={automaton} stateId={state.id} readOnly={access.readOnly} />
        {active.stateId === state.id && <span className="badge active-badge">{t('program.active')}</span>}
        {locked && <LockedBadge />}
        {access.stateChanged(state.id) && <ChangedBadge />}
        {canStart ? (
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
        ) : (
          isStart && (
            <span className="badge start-badge">
              {t('program.isStart')}
              {access.marked(canStart) && <LockMark />}
            </span>
          )
        )}
        {isStart && access.startChanged() && <ChangedBadge />}
        {access.state(state.id, 'removeStates') && (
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
      </header>
      <SensorPicker
        store={store}
        automaton={automaton}
        stateId={state.id}
        editable={sensorsEditable}
        marked={access.marked(sensorsEditable, { stateId: state.id })}
      />
      {/* A table without controls (an example to watch, a locked state) can still scroll sideways
          on a phone: then the scroll area itself takes the keyboard focus (WCAG 2.1.1). */}
      <div
        className="table-scroll"
        {...(access.readOnly || locked ? { tabIndex: 0, role: 'group', 'aria-labelledby': captionId } : {})}
      >
        <table className={`rules-table${twoLines ? ' is-two-lines' : ''}`}>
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
              {!twoLines && <th scope="col">{t('program.columnTarget')}</th>}
            </tr>
          </thead>
          <tbody>
            {rules.map((rule) => {
              const n = ruleNumber(automaton, rule)
              const label = t('program.rule', { n })
              const failedAction =
                active.failed?.transitionId === rule.id ? active.failed.actionIndex : undefined
              const isFailed = failedAction !== undefined
              const isLast = !isFailed && active.transitionId === rule.id
              const overlap = overlaps.has(rule.id)
              const ruleIsLocked = access.ruleLocked(rule)
              const can = {
                conditions: access.rule(rule, 'conditions'),
                actions: access.rule(rule, 'actions'),
                targets: access.rule(rule, 'targets'),
              }
              // A row with text cells is announced as one sentence (concept §6.1).
              const asText = !can.conditions || !can.actions || !can.targets
              const target = can.targets ? (
                <TargetSelect
                  store={store}
                  automaton={automaton}
                  transitionId={rule.id}
                  allowNewState={access.kind('addStates')}
                />
              ) : (
                <ValueText text={stateName(automaton, rule.to)} marked={access.marked(false, { rule })} />
              )
              return (
                <Fragment key={rule.id}>
                  <tr
                    className={`${isLast ? 'is-last-rule' : ''}${isFailed ? ' is-failed-rule' : ''}${overlap ? ' has-error' : ''}`}
                    data-rule-id={rule.id}
                  >
                    <th scope="row">
                      {asText ? (
                        <>
                          <span aria-hidden="true">{label}</span>
                          <span className="visually-hidden">
                            {ruleSentence(automaton, rule, ruleIsLocked)}
                          </span>
                        </>
                      ) : (
                        label
                      )}
                      {overlap && <span className="badge error-badge">{t('program.error')}</span>}
                      {isLast && <span className="badge active-badge">{t('program.lastRule')}</span>}
                      {isFailed && <span className="badge error-badge">{t('program.failedRule')}</span>}
                      {ruleIsLocked && !locked && <LockedBadge hidden={asText} />}
                      {access.ruleChanged(rule.id) && <ChangedBadge />}
                    </th>
                    {state.selectedSensors.map((sensor) => (
                      <td key={sensor}>
                        {can.conditions ? (
                          <ConditionSelect
                            store={store}
                            automaton={automaton}
                            transitionId={rule.id}
                            sensor={sensor}
                            value={rule.conditions[sensor] ?? 'any'}
                          />
                        ) : (
                          <ValueText
                            text={conditionLabel(rule.conditions[sensor] ?? 'any')}
                            marked={access.marked(false, { rule })}
                          />
                        )}
                      </td>
                    ))}
                    <td className="actions-cell">
                      {can.actions ? (
                        <ActionEditor
                          store={store}
                          automaton={automaton}
                          transitionId={rule.id}
                          failedIndex={failedAction}
                          splittable={access.split(rule)}
                        />
                      ) : (
                        <ActionText
                          automaton={automaton}
                          transitionId={rule.id}
                          marked={access.marked(false, { rule })}
                          failedIndex={failedAction}
                        />
                      )}
                    </td>
                    {!twoLines && <td className="target-cell">{target}</td>}
                  </tr>
                  {twoLines && (
                    <tr
                      className={`rule-target-row${isLast ? ' is-last' : ''}${isFailed ? ' is-failed' : ''}`}
                    >
                      <td className="target-cell" colSpan={columnCount}>
                        <span className="target-lead">
                          <Icon name="arrowRight" />
                          {t('program.continueWith')}
                        </span>
                        {target}
                      </td>
                    </tr>
                  )}
                </Fragment>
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
      {missingCase && access.state(state.id, 'addRules') && (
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
      )}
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
  const access = useEditAccess(props.store, props.automaton)
  const twoLines = useMediaQuery(TWO_LINE_QUERY)
  return (
    <div className="transition-table" ref={ref}>
      {props.automaton.states.map((state) => (
        <StateSection
          key={state.id}
          {...props}
          state={state}
          tableId={tableId}
          access={access}
          twoLines={twoLines}
        />
      ))}
    </div>
  )
}
