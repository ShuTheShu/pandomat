// Direct-control levels (difficulty 0, ADR-035): the learner steers the panda one action at a time
// on a practice copy of the test world and ends the attempt with "Fertig", which counts as a normal
// halt. "Schritt zurück" takes back the last action; the step limit of the world caps the actions.
import { ACTIONS, type ActionId, type TestCase } from '../../core/types'
import { formatDiagnostic, t } from '../../i18n'
import { useSimulation, type LevelSessionStoreApi, type SimulationStoreApi } from '../../state/hooks'
import { ACTION_ICONS, Icon } from '../icons'
import { actionLabel } from '../program/labels'
import type { Diagnostic } from '../../core/diagnostics'
import { actionErrorText } from './criteria'
import { Placed } from './Placed'

export function DirectPlay({
  testCase,
  session,
  simulation,
  actions,
}: {
  readonly testCase: TestCase
  readonly session: LevelSessionStoreApi
  readonly simulation: SimulationStoreApi
  /** Actions offered in this level (ADR-049): the first levels show only what they need. */
  readonly actions?: readonly ActionId[]
}) {
  const count = useSimulation(simulation, (s) => s.practiceActions)
  const error = useSimulation(simulation, (s) => s.practiceError)
  const sim = () => simulation.getState()
  const used = count >= testCase.maxSteps
  return (
    <div className="direct-play" role="group" aria-label={t('learn.direct.controls')}>
      <div className="direct-play-actions">
        {(actions ?? ACTIONS).map((action) => (
          <button
            key={action}
            type="button"
            className="button direct-action"
            disabled={used}
            onClick={() => {
              sim().directAction(action)
            }}
          >
            <Icon name={ACTION_ICONS[action]} />
            <span>{actionLabel(action)}</span>
          </button>
        ))}
      </div>
      <div className="direct-play-bar">
        <button
          type="button"
          className="button primary"
          onClick={() => {
            session.getState().finishDirect()
          }}
        >
          <Icon name="flag" /> {t('learn.direct.finish')}
        </button>
        <button
          type="button"
          className="tool-button"
          disabled={count === 0}
          onClick={() => {
            sim().undoDirectAction()
          }}
        >
          <Icon name="undo" />
          <span>{t('learn.direct.undo')}</span>
        </button>
        <button
          type="button"
          className="tool-button"
          disabled={count === 0}
          onClick={() => {
            sim().reset()
          }}
        >
          <Icon name="reset" />
          <span>{t('learn.direct.restart')}</span>
        </button>
        <span className="muted" aria-live="polite">
          {t('learn.direct.count', { count, max: testCase.maxSteps })}
        </span>
      </div>
      {used && (
        <p className="notice" role="status">
          {t('learn.direct.limit')}
        </p>
      )}
      {error !== undefined && (
        <p className="error-text" role="alert">
          {formatDiagnostic(error).title}: <ErrorDetail error={error} />
        </p>
      )}
    </div>
  )
}

/** PD-055: a failed action relative to the panda; the cell only for screen readers. */
function ErrorDetail({ error }: { readonly error: Diagnostic }) {
  const near = actionErrorText(error, undefined)
  return near === undefined ? formatDiagnostic(error).detail : <Placed value={near} />
}
