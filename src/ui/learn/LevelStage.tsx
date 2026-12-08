// The world of the selected test world with compact tabs, its goals, "Diesen Garten testen" (animated
// run with adjustable speed) and a clear result (owner feedback on M5: points 2, 3, 4, 6, 7).
import { useEffect, useId, useRef, type KeyboardEvent } from 'react'
import { levelMode, taskType, type Automaton, type Level, type TestCase } from '../../core/types'
import { testCasesOf } from '../../core/level'
import type { Diagnostic } from '../../core/diagnostics'
import { t, tPlural } from '../../i18n'
import {
  useLevelSession,
  useProgramEditor,
  useSimulation,
  type LevelSessionStoreApi,
  type ProgramEditorStoreApi,
  type SimulationStoreApi,
} from '../../state/hooks'
import { currentWorldResult, selectedTestCase, type TestCaseResult } from '../../state/level-session'
import { currentAutomaton } from '../../state/program-editor'
import { actionAnimationMs } from '../../state/simulation'
import { Icon } from '../icons'
import { describeDiagnostic, runErrorAt } from '../program/labels'
import { SimulationWorldPane } from '../simulation/SimulationWorldPane'
import { SpeedSelect } from '../simulation/SpeedSelect'
import { readWord } from '../../core/acceptor'
import { verdictLabel, wordText } from '../program/acceptor-labels'
import { stateName } from '../program/labels'
import { actionErrorText, unmetGoalTexts, type PlacedText } from './criteria'
import { Placed } from './Placed'
import { DirectPlay } from './DirectPlay'
import { actionsAvailableAt } from '../../state/learn-path'
import { FindRunCard } from './FindRun'
import { FollowRunCard } from './FollowRun'
import { JumpTableCard } from './JumpTable'
import { StateTableCard } from './StateTable'
import { WordList } from './WordList'
import { QuestionCard } from './QuestionCard'
import { DistinguishPane } from './DistinguishPane'
import { cellAnswer, parseCellAnswer } from '../../core/answers'
import { pickQuestion, questionsOf, runUnlocked } from '../../state/level-session'
import { useMediaQuery } from '../useMediaQuery'
import { useFitWorldHeight } from './useFitWorldHeight'

interface Props {
  readonly level: Level
  readonly session: LevelSessionStoreApi
  readonly program: ProgramEditorStoreApi
  readonly simulation: SimulationStoreApi
  readonly onDebug: () => void
  /**
   * „Was passiert?“ on wide screens: the question card stands next to the world, in the program
   * column (PD-057), so the stage leaves it out.
   */
  readonly questionsBeside?: boolean
}

type TabStatus = 'pass' | 'fail' | 'open'

function useWorldStatus(level: Level, session: LevelSessionStoreApi, program: ProgramEditorStoreApi) {
  const automaton = useProgramEditor(program, currentAutomaton)
  const worldResults = useLevelSession(session, (s) => s.worldResults)
  return (tc: TestCase): { status: TabStatus; result: TestCaseResult | undefined } => {
    const result = currentWorldResult(worldResults, tc.id, automaton, level)
    return { status: result === undefined ? 'open' : result.outcome === 'pass' ? 'pass' : 'fail', result }
  }
}

const STATUS_TEXT = {
  pass: 'learn.tabStatus.pass',
  fail: 'learn.tabStatus.fail',
  open: 'learn.tabStatus.open',
} as const

function WorldTabs({
  level,
  session,
  program,
  panelId,
}: Pick<Props, 'level' | 'session' | 'program'> & { panelId: string }) {
  const selected = useLevelSession(session, (s) => s.selectedTestCaseId)
  const statusOf = useWorldStatus(level, session, program)
  const ids = level.testCases.map((tc) => tc.id)
  const select = (id: string) => {
    session.getState().selectTestCase(id)
  }
  // Arrow keys move between tabs (WAI-ARIA tabs pattern, automatic activation).
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const index = ids.indexOf(selected)
    const next =
      e.key === 'ArrowRight'
        ? ids[(index + 1) % ids.length]
        : e.key === 'ArrowLeft'
          ? ids.at(index - 1)
          : undefined
    if (next === undefined) return
    e.preventDefault()
    select(next)
    document.getElementById(`world-tab-${next}`)?.focus()
  }
  return (
    <div className="world-tabs" role="tablist" aria-label={t('learn.worldsHeading')}>
      {level.testCases.map((tc, index) => {
        const { status } = statusOf(tc)
        const active = tc.id === selected
        return (
          <button
            key={tc.id}
            id={`world-tab-${tc.id}`}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={panelId}
            tabIndex={active ? 0 : -1}
            className={`world-tab status-${status}`}
            onClick={() => {
              select(tc.id)
            }}
            onKeyDown={onKeyDown}
          >
            <span className="world-tab-icon" aria-hidden="true">
              {status === 'pass' ? '✓' : status === 'fail' ? '✗' : '○'}
            </span>
            {/* Numbered when there are several (tester feedback 2026-11-27, #8): questions and
                results can then say „Garten 2“ and the learner finds it. */}
            {level.testCases.length > 1 && (
              <span className="garden-number" aria-hidden="true">
                {index + 1}
              </span>
            )}
            <span>{tc.name}</span>
            <span className="visually-hidden">
              {' – '}
              {t(STATUS_TEXT[status])}
              {tc.required ? '' : `, ${t('learn.optionalWorld')}`}
            </span>
          </button>
        )
      })}
    </div>
  )
}

/** Result of an example word: expected and actual verdict, always as text (concept §4.1). */
export function verdictDetail(result: TestCaseResult): string | undefined {
  if (result.expectedVerdict === undefined) return undefined
  const expected =
    result.expectedVerdict === 'accept' ? t('acceptor.result.belongs') : t('acceptor.result.notBelongs')
  if (result.verdict === undefined) return expected
  const says = t('acceptor.result.says', { verdict: verdictLabel(result.verdict) })
  const silent = result.haltReason === 'noRule' ? ` ${t('acceptor.result.silentNo')}` : ''
  return `${expected} ${says}${silent}`
}

/**
 * The other worlds after the chosen one passed (PD-051): they were checked at once. `failing` is
 * the first one that does not pass yet.
 */
type Others =
  | { readonly kind: 'allPassed'; readonly words: boolean }
  | { readonly kind: 'failing'; readonly words: boolean; readonly testCase: TestCase }

function ResultBanner({
  testCase,
  result,
  delayMs,
  direct,
  automaton,
  others,
  onDebug,
  onShow,
  reveal,
}: {
  testCase: TestCase
  result: TestCaseResult
  automaton: Automaton
  delayMs: number
  /**
   * A run just ended: once the box appears it scrolls into view above the debugger dock
   * (`scroll-padding-bottom` keeps it clear of the dock, PD-052).
   */
  reveal: boolean
  /** Direct-control level: the learner steered, there is no program to debug. */
  direct: boolean
  others: Others | undefined
  onDebug: () => void
  /** Shows another world (PD-051: the one that does not pass yet). */
  onShow: (id: string) => void
}) {
  const passed = result.outcome === 'pass'
  // This world passed, but another one fails: the level is not done, so the box is not green
  // (owner feedback on PD-051, PD-064).
  const partial = passed && others?.kind === 'failing'
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!reveal) return
    const timer = window.setTimeout(() => {
      const reduced =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const box = ref.current
      // jsdom has no scrollIntoView.
      if (box !== null && 'scrollIntoView' in box)
        box.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' })
    }, delayMs)
    return () => {
      window.clearTimeout(timer)
    }
  }, [reveal, delayMs])
  const steps = tPlural('learn.steps', result.steps)
  const verdict = verdictDetail(result)
  const detail = ((): string | PlacedText => {
    if (verdict !== undefined && (result.outcome === 'pass' || result.outcome === 'fail')) return verdict
    switch (result.outcome) {
      case 'pass':
        return direct
          ? t('learn.result.passTextDirect', { world: testCase.name, steps })
          : t('learn.result.passText', { world: testCase.name, steps })
      case 'fail':
        return direct ? t('learn.result.failTextDirect', { steps }) : t('learn.result.failText', { steps })
      case 'stepLimitExceeded':
        return t('learn.result.limitText', { max: testCase.maxSteps })
      case 'error':
      case 'cancelled':
        return result.diagnostic === undefined
          ? t('learn.result.errorText')
          : errorDetail(automaton, result.diagnostic)
    }
  })()
  const title =
    result.outcome === 'pass'
      ? partial
        ? t('learn.result.partialTitle')
        : t('learn.result.passTitle')
      : result.outcome === 'error'
        ? t('learn.result.errorTitle')
        : result.outcome === 'stepLimitExceeded'
          ? t('learn.result.limitTitle')
          : t('learn.result.failTitle')
  return (
    <div
      ref={ref}
      className={`result-banner ${passed && !partial ? 'is-pass' : 'is-fail'}`}
      role="status"
      style={{ animationDelay: `${String(delayMs)}ms` }}
    >
      <span className="result-icon" aria-hidden="true">
        <Icon name={passed && !partial ? 'check' : 'cross'} />
      </span>
      <div className="result-body">
        <p className="result-title">{title}</p>
        <p>{typeof detail === 'string' ? detail : <Placed value={detail} />}</p>
        {result.failedCriteria.length > 0 && (
          <ul>
            {unmetGoalTexts(
              result.failedCriteria.flatMap((f) => testCase.successCriteria.all[f.index] ?? []),
              testCase.successCriteria.all,
            ).map((line) => (
              <li key={line.text}>
                <Placed value={line} prefix={(goal) => t('learn.notMet', { goal })} />
              </li>
            ))}
          </ul>
        )}
        {passed && others?.kind === 'allPassed' && (
          <p className="result-others">
            {others.words ? t('learn.others.allWordsPassed') : t('learn.others.allPassed')}
          </p>
        )}
        {passed && others?.kind === 'failing' && (
          <>
            <p className="result-others">
              {others.words
                ? t('learn.others.wordFails')
                : t('learn.others.fails', { world: others.testCase.name })}
            </p>
            <button
              type="button"
              className="button primary"
              data-guide="otherWorld"
              onClick={() => {
                onShow(others.testCase.id)
              }}
            >
              <Icon name="arrowRight" />{' '}
              {others.words
                ? t('learn.others.showWord')
                : t('learn.others.show', { world: others.testCase.name })}
            </button>
          </>
        )}
        {!passed && !direct && (
          <button type="button" className="tool-button" data-guide="debug" onClick={onDebug}>
            <Icon name="stepForward" />
            <span>
              {result.expectedVerdict === undefined
                ? t('learn.debug', { world: testCase.name })
                : t('acceptor.debugWord')}
            </span>
          </button>
        )}
      </div>
    </div>
  )
}

/**
 * A run error in the banner: a failed action relative to the panda (PD-055), with the
 * cell only for screen readers; other errors keep their catalogue text.
 */
function errorDetail(automaton: Automaton, d: Diagnostic): string | PlacedText {
  const near = actionErrorText(
    d,
    runErrorAt(automaton, d) ??
      (typeof d.params.step === 'number' ? t('runError.at', { step: d.params.step }) : undefined),
  )
  const hint = t('learn.result.errorHint')
  return near === undefined
    ? `${describeDiagnostic(automaton, d).detail} ${hint}`
    : { ...near, text: `${near.text} ${hint}` }
}

/** What the other worlds say once the chosen one passed; nothing while one is still unchecked. */
function othersOf(
  all: readonly TestCase[],
  chosen: TestCase,
  words: boolean,
  statusOf: (tc: TestCase) => { status: TabStatus },
): Others | undefined {
  const others = all.filter((tc) => tc.id !== chosen.id && tc.required)
  if (others.length === 0 || others.some((tc) => statusOf(tc).status === 'open')) return undefined
  const failing = others.find((tc) => statusOf(tc).status === 'fail')
  return failing === undefined ? { kind: 'allPassed', words } : { kind: 'failing', words, testCase: failing }
}

export function LevelStage({ level, session, program, simulation, onDebug, questionsBeside = false }: Props) {
  const panelId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const wide = useMediaQuery('(min-width: 1024px)')
  const selectedId = useLevelSession(session, (s) => s.selectedTestCaseId)
  const testErrors = useLevelSession(session, (s) => s.testErrors)
  const automaton = useProgramEditor(program, currentAutomaton)
  const status = useSimulation(simulation, (s) => s.run?.snapshot.status)
  const runStep = useSimulation(simulation, (s) => s.run?.snapshot.step)
  const speed = useSimulation(simulation, (s) => s.speed)
  // The result waits until every action of the last step has been played (ADR-103).
  const lastActions = useSimulation(simulation, (s) =>
    s.animation !== undefined && s.animation.step === s.run?.snapshot.step
      ? s.animation.frames.length - 1
      : 1,
  )
  const practicing = useSimulation(simulation, (s) => s.practice !== undefined)
  const practiceWorld = useSimulation(simulation, (s) => s.practice)
  const customWord = useLevelSession(session, (s) => s.customWord)
  const testCase = selectedTestCase(level, selectedId, customWord)
  const spec = level.acceptor
  const bed = spec === undefined ? undefined : readWord(testCase.world)
  const statusOf = useWorldStatus(level, session, program)
  const { result } = statusOf(testCase)
  const direct = levelMode(level) === 'direct'
  const type = taskType(level)
  const build = type === 'build'
  const questionId = useLevelSession(session, (s) => s.questionId)
  const answers = useLevelSession(session, (s) => s.answers)
  const unlocked = useLevelSession(session, runUnlocked)
  // „Auf welchem Feld …?“: a tap on the shown world answers its cell question (ADR-104).
  const question = pickQuestion(level, questionId, testCase.id)
  const questionNumber = questionsOf(level).findIndex((q) => q.id === question?.id) + 1
  const pick =
    question === undefined
      ? undefined
      : {
          cell: parseCellAnswer(answers[question.id] ?? ''),
          label: t('question.pickLabel', { n: questionNumber }),
          onPick: (cell: { x: number; y: number }) => {
            session.getState().selectQuestion(question.id)
            session.getState().setAnswer(question.id, cellAnswer(cell))
          },
        }
  const playable =
    type === 'predict' && unlocked && level.task?.type === 'predict' && level.task.program !== undefined
  const running = status === 'running'
  const paused = status === 'paused'
  // Show the result once the run of this world has ended (after the last step's animation).
  const ended = status !== undefined && !running && !paused && status !== 'ready'
  // Direct control: the result belongs to the world as it was when "Fertig" was pressed.
  const showResult = direct
    ? result?.finalWorld === (practiceWorld ?? testCase.world)
    : result !== undefined && (status === undefined || ended)
  const sim = () => simulation.getState()
  useFitWorldHeight(panelRef, wide, testCase.world)

  return (
    <section className="level-stage" aria-labelledby={`${panelId}-heading`}>
      <h2 id={`${panelId}-heading`} className="visually-hidden">
        {t('learn.worldsHeading')}
      </h2>
      {type === 'predict' && !questionsBeside && (
        <QuestionCard
          level={level}
          session={session}
          program={program}
          onDebug={() => {
            sim().reset()
            onDebug()
          }}
          onChooseCell={() => {
            // Keyboard way to the same answer as a tap: arrow keys and Enter on the world (ADR-104).
            document.getElementById(panelId)?.querySelector<HTMLElement>('.world-canvas')?.focus()
          }}
        />
      )}
      {type === 'stateTable' &&
        (level.task?.type === 'stateTable' && level.task.table === 'jumps' ? (
          <JumpTableCard level={level} session={session} />
        ) : (
          <StateTableCard level={level} session={session} />
        ))}
      {type === 'followRun' && <FollowRunCard level={level} session={session} />}
      {type === 'findRun' && <FindRunCard level={level} session={session} />}
      {type === 'distinguish' ? (
        <DistinguishPane level={level} session={session} />
      ) : spec === undefined ? (
        <WorldTabs level={level} session={session} program={program} panelId={panelId} />
      ) : (
        <WordList level={level} session={session} program={program} quiz={type === 'predict'} />
      )}
      <div
        id={panelId}
        ref={panelRef}
        {...(spec === undefined
          ? { role: 'tabpanel', 'aria-labelledby': `world-tab-${testCase.id}` }
          : { role: 'region', 'aria-label': t('acceptor.bedRegion') })}
        className="world-panel"
        data-guide="world"
      >
        {pick !== undefined && (
          <p className="pick-target">
            <Icon name="pointer" /> {t('question.pickTarget', { n: questionNumber })}
          </p>
        )}
        <SimulationWorldPane
          simulation={simulation}
          baseWorld={testCase.world}
          heading={
            spec !== undefined && bed !== undefined
              ? t('acceptor.bedHeading', { word: wordText(bed, spec.alphabet) })
              : t('level.worldHeading', { world: testCase.name })
          }
          compact
          haltMood={
            !showResult || result === undefined ? 'wait' : result.outcome === 'pass' ? 'happy' : 'sad'
          }
          {...(pick === undefined ? {} : { pick })}
          {...(spec === undefined
            ? {}
            : { acceptor: { alphabet: spec.alphabet, stateName: (id: string) => stateName(automaton, id) } })}
        />
        {direct && (
          <DirectPlay
            testCase={testCase}
            session={session}
            simulation={simulation}
            actions={actionsAvailableAt(level.id)}
          />
        )}
        {!direct && (
          <div className="test-bar" role="group" aria-label={t('learn.testControls')}>
            {running ? (
              <button
                type="button"
                className="button"
                onClick={() => {
                  sim().pause()
                }}
              >
                <Icon name="pause" /> {t('simulation.pause')}
              </button>
            ) : paused ? (
              <button
                type="button"
                className="button primary"
                data-guide="resume"
                onClick={() => {
                  sim().play()
                }}
              >
                <Icon name="play" /> {t('simulation.resume')}
              </button>
            ) : playable ? (
              <button
                type="button"
                className="button"
                data-guide="playRun"
                onClick={() => {
                  session.getState().testSelected()
                }}
              >
                <Icon name="play" /> {t('question.playRun')}
              </button>
            ) : !build ? null : (
              <button
                type="button"
                className="button primary test-button"
                data-guide="testWorld"
                onClick={() => {
                  session.getState().testSelected()
                }}
              >
                <Icon name="play" />{' '}
                {spec === undefined
                  ? t('learn.testThisWorld', { world: testCase.name })
                  : t('acceptor.testWord')}
              </button>
            )}
            {(running || paused) && (
              <button
                type="button"
                className="tool-button"
                onClick={() => {
                  sim().stop()
                }}
              >
                <Icon name="stop" />
                <span>{t('simulation.stop')}</span>
              </button>
            )}
            {((status !== undefined && !running && !paused) || practicing) && (
              <button
                type="button"
                className="tool-button"
                onClick={() => {
                  sim().reset()
                }}
              >
                <Icon name="reset" />
                <span>{t('simulation.reset')}</span>
              </button>
            )}
            <SpeedSelect simulation={simulation} />
            {(running || paused) && runStep !== undefined && (
              <span className="muted">{tPlural('learn.stepCounter', runStep)}</span>
            )}
          </div>
        )}
        {testErrors.length > 0 && (
          <div className="rejection" role="alert">
            <p>
              <strong>{t('simulation.cannotStart')}</strong>
            </p>
            <ul>
              {testErrors.map((d, i) => (
                <li key={`${d.code}-${String(i)}`}>{describeDiagnostic(automaton, d).detail}</li>
              ))}
            </ul>
          </div>
        )}
        {build && showResult && result !== undefined && (
          <ResultBanner
            key={`${testCase.id}-${String(runStep ?? -1)}`}
            testCase={testCase}
            result={result}
            delayMs={status === undefined ? 0 : actionAnimationMs(speed) * lastActions}
            reveal={status !== undefined}
            direct={direct}
            automaton={automaton}
            others={othersOf(testCasesOf(level), testCase, spec !== undefined, statusOf)}
            onShow={(id) => {
              session.getState().selectTestCase(id)
            }}
            onDebug={() => {
              // Debugging starts at step 0 of this world.
              sim().reset()
              onDebug()
            }}
          />
        )}
      </div>
    </section>
  )
}
