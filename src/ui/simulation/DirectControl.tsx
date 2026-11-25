// "Panda direkt steuern" (PD-009): single actions on a practice copy, using the same core actions
// as transitions. Never changes the edited or level world; reset restores the start.
import { ACTIONS } from '../../core/types'
import { formatDiagnostic, t } from '../../i18n'
import { useSimulation, type SimulationStoreApi } from '../../state/hooks'
import { actionLabel } from '../program/labels'

export function DirectControl({ simulation }: { readonly simulation: SimulationStoreApi }) {
  const running = useSimulation(simulation, (s) => s.run !== undefined)
  const error = useSimulation(simulation, (s) => s.practiceError)
  const count = useSimulation(simulation, (s) => s.practiceActions)
  return (
    <section className="direct-control" aria-labelledby="direct-control-heading">
      <h3 id="direct-control-heading">{t('simulation.directHeading')}</h3>
      <p className="muted">{running ? t('simulation.directDisabled') : t('simulation.directHelp')}</p>
      <div className="direct-buttons" role="group" aria-label={t('simulation.directHeading')}>
        {ACTIONS.map((action) => (
          <button
            key={action}
            type="button"
            className="tool-button"
            aria-label={t('simulation.directAction', { action: actionLabel(action) })}
            disabled={running}
            onClick={() => {
              simulation.getState().directAction(action)
            }}
          >
            {actionLabel(action)}
          </button>
        ))}
      </div>
      {count > 0 && <p className="muted">{t('simulation.directCount', { count })}</p>}
      {error !== undefined && (
        <p className="error-text" role="alert">
          {formatDiagnostic(error).detail}
        </p>
      )}
    </section>
  )
}
