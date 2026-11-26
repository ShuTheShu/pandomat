// Editing panel for the element selected in the graph; uses the same controls as the table. A
// read-only program or a locked part shows its values as text (PD-034, ADR-096).
import type { ReactNode } from 'react'
import type { Automaton } from '../../core/types'
import { t } from '../../i18n'
import type { ProgramEditorStoreApi } from '../../state/hooks'
import type { Selection } from '../../state/program-editor'
import { Icon } from '../icons'
import {
  ActionExtras,
  ActionList,
  ActionText,
  ChangedBadge,
  ConditionSelect,
  LockedBadge,
  SensorPicker,
  StateNameInput,
  TargetSelect,
  ValueText,
} from './controls'
import { useEditAccess } from './edit-access'
import { conditionLabel, ruleNumber, sensorLabel, stateName } from './labels'

interface Props {
  readonly store: ProgramEditorStoreApi
  readonly automaton: Automaton
  readonly selection: Selection
}

/** A value shown as text is not a form control: no <label> around it. */
function Field({ editable, children }: { readonly editable: boolean; readonly children: ReactNode }) {
  return editable ? <label className="field">{children}</label> : <div className="field">{children}</div>
}

export function SelectionDetails({ store, automaton, selection }: Props) {
  const access = useEditAccess(store, automaton)
  const s = () => store.getState()
  if (selection === undefined) {
    return (
      <p className="muted selection-hint">
        {access.readOnly ? t('programLocks.selectHint') : t('program.selectHint')}
      </p>
    )
  }
  const close = (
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
  )
  if (selection.kind === 'state') {
    const state = automaton.states.find((x) => x.id === selection.id)
    if (state === undefined) return null
    const heading = access.readOnly ? t('programLocks.stateDetails') : t('program.stateDetails')
    const isStart = automaton.startStateId === state.id
    const sensorsEditable = access.state(state.id, 'sensors')
    const canAddRule = access.state(state.id, 'addRules')
    const canRemove = access.state(state.id, 'removeStates')
    return (
      <section className="selection-details" aria-label={heading}>
        <header className="details-header">
          <h3>{heading}</h3>
          {access.stateLocked(state.id) && <LockedBadge />}
          {access.stateChanged(state.id) && <ChangedBadge />}
          {close}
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
        <SensorPicker
          store={store}
          automaton={automaton}
          stateId={state.id}
          editable={sensorsEditable}
          marked={access.marked(sensorsEditable, { stateId: state.id })}
        />
        {(canAddRule || canRemove) && (
          <div className="details-actions">
            {canAddRule && (
              <button
                type="button"
                className="tool-button"
                onClick={() => {
                  s().addTransition(state.id)
                }}
              >
                <Icon name="plus" />
                <span>{t('program.addRuleTo', { state: state.name })}</span>
              </button>
            )}
            {canRemove && (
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
          </div>
        )}
      </section>
    )
  }
  const rule = automaton.transitions.find((x) => x.id === selection.id)
  if (rule === undefined) return null
  const source = automaton.states.find((x) => x.id === rule.from)
  const title = t('program.ruleFrom', {
    rule: t('program.rule', { n: ruleNumber(automaton, rule) }),
    state: stateName(automaton, rule.from),
  })
  const can = {
    conditions: access.rule(rule, 'conditions'),
    actions: access.rule(rule, 'actions'),
    targets: access.rule(rule, 'targets'),
  }
  return (
    <section
      className="selection-details"
      aria-label={access.readOnly ? t('programLocks.ruleDetails') : t('program.ruleDetails')}
    >
      <header className="details-header">
        <h3>{title}</h3>
        {access.ruleLocked(rule) && <LockedBadge />}
        {access.ruleChanged(rule.id) && <ChangedBadge />}
        {close}
      </header>
      <div className="condition-grid">
        {source?.selectedSensors.map((sensor) => (
          <Field key={sensor} editable={can.conditions}>
            <span>{sensorLabel(sensor)}</span>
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
          </Field>
        ))}
      </div>
      <div className="field">
        <span>{t('program.columnActions')}</span>
        {can.actions ? (
          <>
            <ActionList store={store} automaton={automaton} transitionId={rule.id} />
            <ActionExtras
              store={store}
              automaton={automaton}
              transitionId={rule.id}
              splittable={access.split(rule)}
            />
          </>
        ) : (
          <ActionText automaton={automaton} transitionId={rule.id} marked={access.marked(false, { rule })} />
        )}
      </div>
      <Field editable={can.targets}>
        <span>{t('program.columnTarget')}</span>
        {can.targets ? (
          <TargetSelect
            store={store}
            automaton={automaton}
            transitionId={rule.id}
            allowNewState={access.kind('addStates')}
          />
        ) : (
          <ValueText text={stateName(automaton, rule.to)} marked={access.marked(false, { rule })} />
        )}
      </Field>
      {access.rule(rule, 'removeRules') && (
        <button
          type="button"
          className="tool-button danger"
          onClick={() => {
            s().removeTransition(rule.id)
          }}
        >
          <Icon name="trash" />
          <span>
            {t('program.deleteRule', { rule: t('program.rule', { n: ruleNumber(automaton, rule) }) })}
          </span>
        </button>
      )}
    </section>
  )
}
