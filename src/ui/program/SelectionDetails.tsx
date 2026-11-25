// Editing panel for the element selected in the graph; uses the same controls as the table.
import type { Automaton } from '../../core/types'
import { t } from '../../i18n'
import type { ProgramEditorStoreApi } from '../../state/hooks'
import type { Selection } from '../../state/program-editor'
import { Icon } from '../icons'
import { ActionListEditor, ConditionSelect, SensorPicker, StateNameInput, TargetSelect } from './controls'
import { ruleNumber, sensorLabel, stateName } from './labels'

interface Props {
  readonly store: ProgramEditorStoreApi
  readonly automaton: Automaton
  readonly selection: Selection
}

export function SelectionDetails({ store, automaton, selection }: Props) {
  const s = () => store.getState()
  if (selection === undefined) return <p className="muted selection-hint">{t('program.selectHint')}</p>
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
    return (
      <section className="selection-details" aria-label={t('program.stateDetails')}>
        <header className="details-header">
          <h3>{t('program.stateDetails')}</h3>
          {close}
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
        <SensorPicker store={store} automaton={automaton} stateId={state.id} />
        <div className="details-actions">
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
        </div>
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
  return (
    <section className="selection-details" aria-label={t('program.ruleDetails')}>
      <header className="details-header">
        <h3>{title}</h3>
        {close}
      </header>
      {(source?.selectedSensors.length ?? 0) === 0 && <p className="muted">{t('program.noSensors')}</p>}
      <div className="condition-grid">
        {source?.selectedSensors.map((sensor) => (
          <label key={sensor} className="field">
            <span>{sensorLabel(sensor)}</span>
            <ConditionSelect
              store={store}
              automaton={automaton}
              transitionId={rule.id}
              sensor={sensor}
              value={rule.conditions[sensor] ?? 'any'}
            />
          </label>
        ))}
      </div>
      <div className="field">
        <span>{t('program.columnActions')}</span>
        <ActionListEditor store={store} automaton={automaton} transitionId={rule.id} />
      </div>
      <label className="field">
        <span>{t('program.columnTarget')}</span>
        <TargetSelect store={store} automaton={automaton} transitionId={rule.id} />
      </label>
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
    </section>
  )
}
