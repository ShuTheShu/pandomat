// Simulation controls and debugger information (requirements §F, diagnostics §7). Every status is
// stated in words; colour only supports it.
import { useId } from 'react'
import { LIMITS, STOP_STATE_ID } from '../../core/limits'
import type { Automaton } from '../../core/types'
import { t, type MessageKey } from '../../i18n'
import {
  useProgramEditor,
  useSimulation,
  type ProgramEditorStoreApi,
  type SimulationStoreApi,
} from '../../state/hooks'
import { currentAutomaton } from '../../state/program-editor'
import { isTerminal, SPEEDS, type RunStatus, type Speed } from '../../state/simulation'
import { Icon, type IconName } from '../icons'
import {
  actionLabel,
  conditionLabel,
  describeDiagnostic,
  ruleLabel,
  sensorLabel,
  stateName,
} from '../program/labels'
import { DIRECTION_KEYS } from '../world-editor/describe'

const STATUS_LABELS = {
  ready: 'simulation.status.ready',
  running: 'simulation.status.running',
  paused: 'simulation.status.paused',
  haltedNormally: 'simulation.status.haltedNormally',
  stoppedByUser: 'simulation.status.stoppedByUser',
  error: 'simulation.status.error',
  stepLimitExceeded: 'simulation.status.stepLimitExceeded',
} as const satisfies Record<RunStatus, MessageKey>

const SPEED_LABELS = {
  slow: 'simulation.speeds.slow',
  normal: 'simulation.speeds.normal',
  fast: 'simulation.speeds.fast',
  veryFast: 'simulation.speeds.veryFast',
  max: 'simulation.speeds.max',
} as const satisfies Record<Speed, MessageKey>

function ControlButton(props: {
  icon: IconName
  label: MessageKey
  onClick: () => void
  disabled?: boolean
  primary?: boolean
}) {
  return (
    <button
      type="button"
      className={`tool-button${props.primary === true ? ' primary' : ''}`}
      disabled={props.disabled}
      title={t(props.label)}
      onClick={props.onClick}
    >
      <Icon name={props.icon} />
      <span>{t(props.label)}</span>
    </button>
  )
}

interface Props {
  readonly simulation: SimulationStoreApi
  readonly program: ProgramEditorStoreApi
  /** Levels fix the limit per test world (PD-005); the sandbox limit is editable. */
  readonly limitEditable?: boolean
}

export function DebuggerPanel({ simulation, program, limitEditable = true }: Props) {
  const run = useSimulation(simulation, (s) => s.run)
  const speed = useSimulation(simulation, (s) => s.speed)
  const maxSteps = useSimulation(simulation, (s) => s.maxSteps)
  const startErrors = useSimulation(simulation, (s) => s.startErrors)
  const automaton: Automaton = useProgramEditor(program, currentAutomaton)
  const speedId = useId()
  const limitId = useId()
  const historyId = useId()
  const sim = () => simulation.getState()

  const snapshot = run?.snapshot
  const status = snapshot?.status
  const running = status === 'running'
  const finished = status !== undefined && isTerminal(status)
  const stale = run?.stale === true
  const runAutomaton = run?.config.automaton ?? automaton
  const last = snapshot?.lastStep

  return (
    <section className="debugger" aria-labelledby="debugger-heading">
      <h2 id="debugger-heading">{t('simulation.heading')}</h2>
      <div className="debugger-controls" role="group" aria-label={t('simulation.controls')}>
        {running ? (
          <ControlButton
            icon="pause"
            label="simulation.pause"
            primary
            onClick={() => {
              sim().pause()
            }}
          />
        ) : (
          <ControlButton
            icon="play"
            label={status === 'paused' ? 'simulation.resume' : 'simulation.play'}
            primary
            disabled={finished || stale}
            onClick={() => {
              sim().play()
            }}
          />
        )}
        <ControlButton
          icon="stepForward"
          label="simulation.step"
          disabled={finished || stale}
          onClick={() => {
            sim().stepForward()
          }}
        />
        <ControlButton
          icon="stepBack"
          label="simulation.stepBack"
          disabled={snapshot === undefined || snapshot.step === 0}
          onClick={() => {
            sim().stepBack()
          }}
        />
        <ControlButton
          icon="stop"
          label="simulation.stop"
          disabled={!(running || status === 'paused')}
          onClick={() => {
            sim().stop()
          }}
        />
        <ControlButton
          icon="reset"
          label="simulation.reset"
          disabled={run === undefined}
          onClick={() => {
            sim().reset()
          }}
        />
      </div>
      <div className="debugger-settings">
        <label htmlFor={speedId}>{t('simulation.speed')}</label>
        <select
          id={speedId}
          value={speed}
          onChange={(e) => {
            const next = SPEEDS.find((x) => x === e.target.value)
            if (next !== undefined) sim().setSpeed(next)
          }}
        >
          {SPEEDS.map((s) => (
            <option key={s} value={s}>
              {t(SPEED_LABELS[s])}
            </option>
          ))}
        </select>
        {limitEditable && (
          <>
            <label htmlFor={limitId}>{t('simulation.maxSteps')}</label>
            <input
              id={limitId}
              type="number"
              min={LIMITS.maxStepsMin}
              max={LIMITS.maxStepsMax}
              value={maxSteps}
              disabled={run !== undefined}
              onChange={(e) => {
                sim().setMaxSteps(Number(e.target.value))
              }}
            />
          </>
        )}
      </div>

      {stale && (
        <p className="notice" role="status">
          {t('simulation.stale')}
        </p>
      )}
      {startErrors.length > 0 && run === undefined && (
        <div className="rejection" role="alert">
          <p>
            <strong>{t('simulation.cannotStart')}</strong>
          </p>
          <ul>
            {startErrors.map((d, i) => (
              <li key={`${d.code}-${String(i)}`}>{describeDiagnostic(automaton, d).detail}</li>
            ))}
          </ul>
        </div>
      )}

      <dl className="debugger-info">
        <div>
          <dt>{t('simulation.statusLabel')}</dt>
          <dd>
            <span className={`status status-${status ?? 'none'}`} role="status">
              {status === undefined ? t('simulation.status.none') : t(STATUS_LABELS[status])}
            </span>
          </dd>
        </div>
        {snapshot !== undefined && run !== undefined && (
          <>
            <div>
              <dt>{t('simulation.stepLabel')}</dt>
              <dd>{t('simulation.stepValue', { step: snapshot.step, max: run.config.maxSteps })}</dd>
            </div>
            <div>
              <dt>{t('simulation.stateLabel')}</dt>
              <dd>
                {snapshot.stateId === STOP_STATE_ID
                  ? t('program.stop')
                  : stateName(runAutomaton, snapshot.stateId)}
              </dd>
            </div>
            <div>
              <dt>{t('simulation.pandaLabel')}</dt>
              <dd>
                {t('simulation.pandaValue', {
                  x: snapshot.world.panda.x,
                  y: snapshot.world.panda.y,
                  direction: t(DIRECTION_KEYS[snapshot.world.panda.direction]),
                })}
              </dd>
            </div>
            <div>
              <dt>{t('simulation.lastRule')}</dt>
              <dd>
                {last === undefined ? t('simulation.none') : ruleLabel(runAutomaton, last.transitionId)}
              </dd>
            </div>
            <div>
              <dt>{t('simulation.sensorsRead')}</dt>
              <dd>
                {last === undefined || Object.keys(last.sensorValues).length === 0
                  ? t('simulation.none')
                  : Object.entries(last.sensorValues)
                      .map(([sensor, value]) =>
                        t('simulation.sensorValue', {
                          sensor: sensorLabel(sensor as keyof typeof last.sensorValues),
                          value: conditionLabel(value),
                        }),
                      )
                      .join(', ')}
              </dd>
            </div>
            <div>
              <dt>{t('simulation.actionsExecuted')}</dt>
              <dd>
                {last === undefined || last.actions.length === 0
                  ? t('simulation.none')
                  : last.actions.map(actionLabel).join(', ')}
              </dd>
            </div>
          </>
        )}
      </dl>

      {snapshot?.diagnostic !== undefined && (
        <div className="rejection run-error" role="alert">
          <p>
            <strong>{describeDiagnostic(runAutomaton, snapshot.diagnostic).title}</strong>
          </p>
          <p>{describeDiagnostic(runAutomaton, snapshot.diagnostic).detail}</p>
        </div>
      )}

      {run !== undefined && run.history.length > 0 && (
        <div className="history-slider">
          <label htmlFor={historyId}>{t('simulation.history')}</label>
          <input
            id={historyId}
            type="range"
            min={0}
            max={run.history.length}
            value={snapshot?.step ?? 0}
            aria-valuetext={t('simulation.historyValue', {
              step: snapshot?.step ?? 0,
              total: run.history.length,
            })}
            onChange={(e) => {
              sim().jumpTo(Number(e.target.value))
            }}
          />
          <span>
            {t('simulation.historyValue', { step: snapshot?.step ?? 0, total: run.history.length })}
          </span>
        </div>
      )}
    </section>
  )
}
