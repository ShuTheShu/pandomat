// Simulation controls and debugger information (requirements §F, diagnostics §7). Every status is
// stated in words; colour only supports it.
import { useEffect, useId, useRef, useState } from 'react'
import { readWord, WORD_SYMBOLS } from '../../core/acceptor'
import { isAcceptor } from '../../core/automaton'
import { isNondeterministic } from '../../core/nfa'
import { LIMITS, STOP_STATE_ID } from '../../core/limits'
import { readSensor } from '../../core/sensors'
import type { Automaton } from '../../core/types'
import { t, type MessageKey } from '../../i18n'
import {
  useProgramEditor,
  useSimulation,
  type ProgramEditorStoreApi,
  type SimulationStoreApi,
} from '../../state/hooks'
import { currentAutomaton } from '../../state/program-editor'
import { isTerminal, type Run, type RunStatus } from '../../state/simulation'
import type { TestCaseResult } from '../../state/level-session'
import { SpeedSelect } from './SpeedSelect'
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
import { symbolLabel, verdictLabel } from '../program/acceptor-labels'
import { runsVerdictText, stateLineText } from './run-texts'
import { RunsControls, RunTableToggle } from './RunsControls'
import '../styles/acceptor.css'

/** The verdict of an acceptor run in words (concept §3.4, PD-076, PD-079), with the reason. */
function verdictText(run: Run, pattern: boolean): string | undefined {
  const { snapshot, config } = run
  if (snapshot.verdict === undefined || config.acceptor === undefined) return undefined
  const runs = runsVerdictText(run, pattern)
  if (runs !== undefined) return runs
  const name = stateName(config.automaton, snapshot.stateId)
  const verdict = verdictLabel(snapshot.verdict)
  if (snapshot.haltReason === 'noRule') {
    const symbol = readSensor(snapshot.world, 'blossomKind')
    const label = symbol === 'none' || symbol === 'pink' || symbol === 'white' ? symbol : 'none'
    return t('acceptor.debugger.noRule', {
      state: name,
      symbol: symbolLabel(label, config.acceptor.alphabet),
    })
  }
  return t('acceptor.debugger.endRule', { state: name, verdict })
}

/**
 * The level's verdict on the run of the shown world (PD-052): the bar never shows a tick
 * when the level's test of this world failed. Undefined: the plain run status applies.
 */
export function levelVerdict(
  result: TestCaseResult,
  automaton: Automaton,
): { readonly passed: boolean; readonly text: string } | undefined {
  const acceptor = result.expectedVerdict !== undefined
  switch (result.outcome) {
    case 'pass':
      return { passed: true, text: t(acceptor ? 'simulation.verdict.wordPass' : 'simulation.verdict.pass') }
    case 'fail':
      return { passed: false, text: t(acceptor ? 'simulation.verdict.wordFail' : 'simulation.verdict.fail') }
    case 'stepLimitExceeded':
      return { passed: false, text: t('simulation.verdict.limit') }
    case 'error':
      return {
        passed: false,
        text:
          result.diagnostic === undefined
            ? t('simulation.status.error')
            : t('simulation.verdict.error', {
                problem: describeDiagnostic(automaton, result.diagnostic).title,
              }),
      }
    case 'cancelled':
      return undefined
  }
}

const STATUS_LABELS = {
  ready: 'simulation.status.ready',
  running: 'simulation.status.running',
  paused: 'simulation.status.paused',
  haltedNormally: 'simulation.status.haltedNormally',
  stoppedByUser: 'simulation.status.stoppedByUser',
  error: 'simulation.status.error',
  stepLimitExceeded: 'simulation.status.stepLimitExceeded',
} as const satisfies Record<RunStatus, MessageKey>

function ControlButton(props: {
  icon: IconName
  label: MessageKey
  onClick: () => void
  disabled?: boolean
  primary?: boolean
  className?: string
  /** `data-guide` key (PD-013), when a guide may point at this button. */
  guide?: string
}) {
  return (
    <button
      type="button"
      className={`tool-button${props.primary === true ? ' primary' : ''}${props.className === undefined ? '' : ` ${props.className}`}`}
      disabled={props.disabled}
      title={t(props.label)}
      data-guide={props.guide}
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
  /** The level page shows the speed next to its test controls instead. */
  readonly showSpeed?: boolean
  /**
   * Compact bar that sticks to the bottom of the screen, so world, program and debugger are
   * usable together without scrolling (owner feedback on 1.0.0-rc.1, ADR-038).
   */
  readonly dock?: boolean
  /**
   * Level mode: the level's result for the shown world. The bar then states the level's verdict
   * instead of the bare run status, and the run error is explained by the result box instead.
   */
  readonly levelResult?: TestCaseResult | undefined
  /** Level mode (the result box under the world explains errors). */
  readonly level?: boolean
  /** „Was passiert?“ with `tryRuns` (PD-079): the run view stays the level's until „Prüfen“. */
  readonly runViewLocked?: boolean
  /** A pattern runs (PD-081): the verdict speaks of places in the pattern, not of states. */
  readonly pattern?: boolean
}

/** Publishes the dock height as `--dock-height`, so sticky columns above can leave room for it. */
function useDockHeight(enabled: boolean) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const element = ref.current
    const root = document.documentElement
    if (!enabled || element === null) return
    const update = () => {
      root.style.setProperty('--dock-height', `${String(Math.ceil(element.offsetHeight))}px`)
    }
    update()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(update)
    observer.observe(element)
    return () => {
      observer.disconnect()
      root.style.removeProperty('--dock-height')
    }
  }, [enabled])
  return ref
}

export function DebuggerPanel({
  simulation,
  program,
  limitEditable = true,
  showSpeed = true,
  dock = false,
  levelResult,
  level = false,
  runViewLocked = false,
  pattern = false,
}: Props) {
  const dockRef = useDockHeight(dock)
  const run = useSimulation(simulation, (s) => s.run)
  const maxSteps = useSimulation(simulation, (s) => s.maxSteps)
  const startErrors = useSimulation(simulation, (s) => s.startErrors)
  const discarded = useSimulation(simulation, (s) => s.discarded)
  const automaton: Automaton = useProgramEditor(program, currentAutomaton)
  const context = useProgramEditor(program, (s) => s.acceptor)
  // Several runs (PD-079): the view switch and the choices. Every acceptor has the Lauf-Tabelle (PD-086).
  const acceptorRun = context !== undefined && isAcceptor(automaton)
  const severalRuns = acceptorRun && isNondeterministic(context)
  const limitId = useId()
  const historyId = useId()
  const detailsId = useId()
  const runTableId = useId()
  // The Lauf-Tabelle stays open across runs; with one run its toggle sits in the bar (PD-092).
  const [runTableOpen, setRunTableOpen] = useState(false)
  // Details (field, rule, sensors, history) wait behind „Mehr“, so the bar stays one row.
  const [expanded, setExpanded] = useState(false)
  const sim = () => simulation.getState()

  const snapshot = run?.snapshot
  const status = snapshot?.status
  const running = status === 'running'
  const finished = status !== undefined && isTerminal(status)
  // „Selbst wählen“: the next step waits for the learner's choice.
  const waiting = !finished && snapshot?.choices !== undefined
  const runAutomaton = run?.config.automaton ?? automaton
  // A failed step (PD-049) is the step to show: its rule, its sensors and how far it got.
  const failed = snapshot?.failedStep
  const last = failed ?? snapshot?.lastStep
  // With several runs the last step took a rule from every state of the set (PD-079).
  const lastSet = failed === undefined ? snapshot?.lastStep?.set : undefined
  const shownWorld = failed?.world ?? snapshot?.world
  const verdict = run === undefined ? undefined : verdictText(run, pattern)
  // An acceptor reads one symbol per step: its step limit is the length of the word.
  const stepMax =
    run !== undefined && isAcceptor(run.config.automaton)
      ? (readWord(run.config.initialWorld)?.length ?? run.config.maxSteps)
      : run?.config.maxSteps
  // Level mode: once this world's run has ended, the bar shows the level's verdict.
  const ownVerdict =
    level && finished && status !== 'stoppedByUser' && levelResult !== undefined
      ? levelVerdict(levelResult, runAutomaton)
      : undefined
  const runError =
    snapshot?.diagnostic === undefined ? undefined : (
      <div className="rejection run-error" role="alert">
        <p>
          <strong>{describeDiagnostic(runAutomaton, snapshot.diagnostic).title}</strong>
        </p>
        <p>{describeDiagnostic(runAutomaton, snapshot.diagnostic).detail}</p>
      </div>
    )

  return (
    <section ref={dockRef} className={`debugger${dock ? ' is-dock' : ''}`} aria-labelledby="debugger-heading">
      <div className="debugger-bar">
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
              {...(status === 'paused' ? { guide: 'resume' } : {})}
              disabled={finished}
              onClick={() => {
                sim().play()
              }}
            />
          )}
          <ControlButton
            icon="stepForward"
            className="step-button"
            guide="step"
            label="simulation.step"
            disabled={finished || waiting}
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
        <p className="debugger-status">
          {ownVerdict === undefined ? (
            <span className={`status status-${status ?? 'none'}`} role="status">
              {status === undefined ? t('simulation.status.none') : t(STATUS_LABELS[status])}
            </span>
          ) : (
            <span
              className={`status status-verdict ${ownVerdict.passed ? 'is-pass' : 'is-fail'}`}
              role="status"
            >
              {ownVerdict.text}
            </span>
          )}
          {snapshot !== undefined && (
            <span className="debugger-step">
              {t('simulation.stepShort', { step: failed?.step ?? snapshot.step })}
            </span>
          )}
        </p>
        <div className="debugger-settings">
          {showSpeed && <SpeedSelect simulation={simulation} />}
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
        {acceptorRun && !severalRuns && (
          <RunTableToggle
            open={runTableOpen}
            onOpen={setRunTableOpen}
            tableId={runTableId}
            className="debugger-run-table"
          />
        )}
        {snapshot !== undefined && (
          <button
            type="button"
            className="tool-button debugger-more"
            aria-expanded={expanded}
            aria-controls={detailsId}
            onClick={() => {
              setExpanded((e) => !e)
            }}
          >
            <Icon name={expanded ? 'arrowDown' : 'arrowUp'} />
            <span>{t(expanded ? 'simulation.less' : 'simulation.more')}</span>
          </button>
        )}
      </div>

      {acceptorRun && (
        <RunsControls
          simulation={simulation}
          alphabet={context.alphabet}
          viewLocked={runViewLocked}
          severalRuns={severalRuns}
          tableOpen={runTableOpen}
          onTableOpen={setRunTableOpen}
          tableId={runTableId}
        />
      )}
      {discarded && (
        <p className="notice" role="status">
          {t('simulation.discarded')}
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

      {verdict !== undefined && (
        <p className={`verdict-notice is-${snapshot?.verdict ?? 'reject'}`} role="status">
          <strong>{verdict}</strong>
        </p>
      )}
      {/* The sandbox has no result box: its run error stays in sight. */}
      {!level && runError}

      <div id={detailsId} className="debugger-details" hidden={!expanded || snapshot === undefined}>
        <dl className="debugger-info">
          {snapshot !== undefined && run !== undefined && (
            <>
              <div>
                <dt>{t('simulation.statusLabel')}</dt>
                <dd>{status === undefined ? t('simulation.status.none') : t(STATUS_LABELS[status])}</dd>
              </div>
              <div>
                <dt>{t('simulation.stepLabel')}</dt>
                <dd>
                  {t('simulation.stepValue', {
                    step: failed?.step ?? snapshot.step,
                    max: stepMax ?? run.config.maxSteps,
                  })}
                </dd>
              </div>
              <div>
                <dt>{t('simulation.stateLabel')}</dt>
                <dd>
                  {snapshot.stateIds !== undefined
                    ? (stateLineText(run) ?? '')
                    : snapshot.stateId === STOP_STATE_ID
                      ? t('program.stop')
                      : stateName(runAutomaton, failed?.fromStateId ?? snapshot.stateId)}
                </dd>
              </div>
              <div>
                <dt>{t('simulation.pandaLabel')}</dt>
                <dd>
                  {t('simulation.pandaValue', {
                    x: (shownWorld ?? snapshot.world).panda.x,
                    y: (shownWorld ?? snapshot.world).panda.y,
                    direction: t(DIRECTION_KEYS[(shownWorld ?? snapshot.world).panda.direction]),
                  })}
                </dd>
              </div>
              <div>
                <dt>{t(failed === undefined ? 'simulation.lastRule' : 'simulation.failedRule')}</dt>
                <dd>
                  {last === undefined
                    ? t('simulation.none')
                    : lastSet !== undefined
                      ? lastSet.moves.map((m) => ruleLabel(runAutomaton, m.transitionId)).join(', ') ||
                        t('simulation.none')
                      : ruleLabel(runAutomaton, last.transitionId)}
                </dd>
              </div>
              <div>
                <dt>{t('simulation.sensorsRead')}</dt>
                <dd>
                  {last === undefined || Object.keys(last.sensorValues).length === 0
                    ? t('simulation.none')
                    : run.config.acceptor !== undefined && isAcceptor(run.config.automaton)
                      ? t('acceptor.debugger.symbol', {
                          symbol: symbolLabel(
                            WORD_SYMBOLS.find((s) => s === last.sensorValues.blossomKind) ?? 'none',
                            run.config.acceptor.alphabet,
                          ),
                        })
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
                  {failed !== undefined
                    ? [
                        ...failed.actions.slice(0, failed.actionIndex).map(actionLabel),
                        t('simulation.failedAction', {
                          action: actionLabel(failed.actions[failed.actionIndex] ?? 'move'),
                        }),
                      ].join(', ')
                    : last === undefined || last.actions.length === 0
                      ? t('simulation.none')
                      : last.actions.map(actionLabel).join(', ')}
                </dd>
              </div>
            </>
          )}
        </dl>
        {level && runError}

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
      </div>
    </section>
  )
}
