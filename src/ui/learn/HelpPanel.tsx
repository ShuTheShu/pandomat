// One help for a level (owner feedback 26.11.2026, PD-017, ADR-047). Instead of "Tipp anzeigen" and
// "Was muss ich jetzt tun?" side by side, a single "Hilfe" asks what the learner needs:
// the task in other words, a tip, the next step, and – when it applies – why a test failed or what an
// error means. "Anleitung" levels and the demo keep their step-by-step card.
import { useEffect } from 'react'
import { helpTopics, situational, stuckHelp, type HelpTopic } from '../../core/help'
import { testCasesOf } from '../../core/level'
import { levelMode, taskType, type Level } from '../../core/types'
import { t, type MessageKey } from '../../i18n'
import {
  navigationStore,
  onboarding,
  useLevelSession,
  useProgramEditor,
  useProgress,
  type LevelSessionStoreApi,
  type ProgramEditorStoreApi,
  type SimulationStoreApi,
} from '../../state/hooks'
import { taskRetell } from '../../state/learn-path'
import { currentWorldResult, questionsOf, type TestCaseResult } from '../../state/level-session'
import { answerText } from './QuestionCard'
import { currentAutomaton, programReport } from '../../state/program-editor'
import { statusOf } from '../../state/progress'
import { Icon } from '../icons'
import { describeDiagnostic } from '../program/labels'
import { AcceptorHelpBody, ProgramHelpBody } from '../program/ProgramHelp'
import { criterionText } from './criteria'
import { GuideHighlight, GuidePanel } from './GuidePanel'
import { verdictDetail } from './LevelStage'
import '../styles/guide.css'

interface Props {
  readonly level: Level
  readonly session: LevelSessionStoreApi
  readonly program: ProgramEditorStoreApi
  readonly simulation: SimulationStoreApi
  readonly view: 'task' | 'table' | 'graph' | 'debugger'
  readonly wide: boolean
  /** The introduction (PD-009, ADR-043): open at once and explain how the help works. */
  readonly introduce?: boolean
  /** The first levels show the closed help large and explained; later levels small (ADR-045). */
  readonly prominent?: boolean
  /** New concepts with a guide: offer the demo in "Ich komme gar nicht weiter" (ADR-045). */
  readonly offerDemo?: boolean
  /** The demo of this level plays (ADR-045): its step-by-step card instead of the help. */
  readonly demo?: boolean
}

const TOPIC_LABELS = {
  task: 'levelHelp.topic.task',
  hint: 'levelHelp.topic.hint',
  stuck: 'levelHelp.topic.stuck',
  why: 'levelHelp.topic.why',
  error: 'levelHelp.topic.error',
  howto: 'levelHelp.topic.howto',
} as const satisfies Record<HelpTopic, MessageKey>

function topicLabel(topic: HelpTopic, level: Level): string {
  const type = taskType(level)
  // Predict and distinguish levels: reading and comparing instead of building (concept §6.3).
  if (topic === 'howto' && type === 'predict') return t('levelHelp.topic.howtoRead')
  if (topic === 'howto' && type === 'distinguish') return t('levelHelp.topic.howtoCompare')
  if (topic === 'why' && type !== 'build') return t('levelHelp.topic.whyAnswer')
  return t(
    topic === 'howto' && level.acceptor !== undefined ? 'levelHelp.topic.howtoAcceptor' : TOPIC_LABELS[topic],
  )
}

/** The current situation of the level for the help: failed test and errors of the current program. */
function useSituation(level: Level, session: LevelSessionStoreApi, program: ProgramEditorStoreApi) {
  const automaton = useProgramEditor(program, currentAutomaton)
  const report = useProgramEditor(program, programReport)
  const selected = useLevelSession(session, (s) => s.selectedTestCaseId)
  const worldResults = useLevelSession(session, (s) => s.worldResults)
  const wrongAnswer = useLevelSession(
    session,
    (s) => Object.values(s.checked).some((r) => !r.correct) || s.distinguishResult?.result.correct === false,
  )
  const build = taskType(level) === 'build'
  const result = build ? currentWorldResult(worldResults, selected, automaton, level) : undefined
  const direct = levelMode(level) === 'direct'
  // The learner does not edit a given program: no „Erkläre den Fehler“ there (concept §6.3).
  const programErrors = direct || !build ? [] : report.errors
  const error = programErrors.length > 0 || result?.outcome === 'error'
  const failed = build ? result?.outcome === 'fail' || result?.outcome === 'stepLimitExceeded' : wrongAnswer
  const topics = helpTopics({
    hints: level.hints?.length ?? 0,
    guide: level.guide !== undefined,
    failed,
    error,
    program: !direct,
  })
  return { automaton, result, programErrors, topics, direct }
}

export function HelpPanel(props: Props) {
  const { level, session, program, simulation, view, wide } = props
  const guide = level.guide
  const guideHidden = useLevelSession(session, (s) => s.guideHidden)
  // The demo and "Anleitung" levels show their steps all the time (PD-013, ADR-045), unless the
  // learner hid the guide to try alone (ADR-102); then the level has the usual „Hilfe“.
  if (guide !== undefined && (props.demo === true || (guide.mode === 'tutorial' && !guideHidden)))
    return (
      <GuidePanel
        level={level}
        guide={guide}
        session={session}
        program={program}
        simulation={simulation}
        view={view}
        wide={wide}
        {...(props.offerDemo === undefined ? {} : { offerDemo: props.offerDemo })}
        demo={props.demo === true}
      />
    )
  return <Help {...props} />
}

function Help(props: Props) {
  const { level, session, program, introduce } = props
  const open = useLevelSession(session, (s) => s.helpOpen) || introduce === true
  const chosen = useLevelSession(session, (s) => s.helpTopic)
  const levelDone = useProgress((s) => statusOf(s, level.id, level.revision) === 'completed')
  const situation = useSituation(level, session, program)
  const { topics } = situation
  // A question that no longer fits (the error is fixed) is no longer answered.
  const topic = chosen !== undefined && topics.includes(chosen) ? chosen : undefined
  // The introduction starts with the next step and ends with the level (ADR-043).
  useEffect(() => {
    if (introduce !== true) return
    // Opened by the app, not asked for: it does not count as help the learner needed (ADR-048).
    if (session.getState().helpTopic === undefined) session.getState().askHelp('stuck', { count: false })
    if (levelDone) {
      session.getState().askHelp()
      onboarding().getState().finish()
    }
  }, [introduce, levelDone, session])
  const ask = (next: HelpTopic) => {
    session.getState().askHelp(next)
  }
  const urgent = topics.find(situational)

  if (!open) {
    return (
      <div className={`guide-request${props.prominent === true ? '' : ' is-compact'}`}>
        {urgent !== undefined && (
          <button
            type="button"
            className="tool-button help-urgent"
            onClick={() => {
              ask(urgent)
            }}
          >
            <Icon name="hint" />
            <span>{topicLabel(urgent, level)}</span>
          </button>
        )}
        <button
          type="button"
          className={`${props.prominent === true ? 'button' : 'tool-button'} guide-button`}
          {...(props.prominent === true ? { 'aria-describedby': `help-request-${level.id}` } : {})}
          onClick={() => {
            session.getState().askHelp()
          }}
        >
          <Icon name="help" />
          <span>{t('levelHelp.button')}</span>
        </button>
        {/* A hidden guide comes back with one click (ADR-102). */}
        {level.guide?.mode === 'tutorial' && (
          <button
            type="button"
            className="tool-button guide-button"
            onClick={() => {
              session.getState().showGuide()
            }}
          >
            <Icon name="stepForward" />
            <span>{t('guide.show')}</span>
          </button>
        )}
        {props.prominent === true && (
          <span className="muted" id={`help-request-${level.id}`}>
            {t('levelHelp.requestHint')}
          </span>
        )}
      </div>
    )
  }

  return (
    <section className="guide-panel help-panel" aria-labelledby="help-heading">
      <header className="guide-header">
        <h2 id="help-heading">{t('levelHelp.heading')}</h2>
        <button
          type="button"
          className="mini-button"
          aria-label={t('guide.close')}
          title={t('guide.close')}
          onClick={() => {
            session.getState().closeHelp()
            if (introduce === true) onboarding().getState().finish()
          }}
        >
          <Icon name="close" />
        </button>
      </header>
      {introduce === true && (
        <div className="guide-intro">
          <p>{t('levelHelp.intro')}</p>
          <p>{t('levelHelp.introClose')}</p>
        </div>
      )}
      <p className="help-question-label" id="help-questions">
        {t('levelHelp.question')}
      </p>
      <div className="help-questions" role="group" aria-labelledby="help-questions">
        {topics.map((x) => (
          <button
            key={x}
            type="button"
            className={`help-question${situational(x) ? ' is-situational' : ''}`}
            aria-pressed={x === topic}
            onClick={() => {
              ask(x)
            }}
          >
            {topicLabel(x, level)}
          </button>
        ))}
      </div>
      <div className="help-answer" aria-live="polite">
        {topic === undefined ? (
          <p className="muted">{t('levelHelp.choose')}</p>
        ) : (
          <Answer {...props} topic={topic} situation={situation} />
        )}
      </div>
    </section>
  )
}

function Answer({
  topic,
  situation,
  ...props
}: Props & { readonly topic: HelpTopic; readonly situation: ReturnType<typeof useSituation> }) {
  const { level, session } = props
  const hints = level.hints ?? []
  const hintsShown = useLevelSession(session, (s) => s.hintsShown)
  const stuck = stuckHelp({ guide: level.guide !== undefined, hints: hints.length })
  switch (topic) {
    case 'task':
      return <p className="help-text">{taskRetell(level.id) ?? level.metadata.description}</p>
    case 'hint':
      return (
        <>
          <ol className="hint-list">
            {hints.slice(0, hintsShown).map((hint, i) => (
              <li key={`${String(i)}-${hint}`} className="hint">
                <Icon name="hint" />
                <span>
                  <strong>{t('learn.hintLabel', { n: i + 1 })}</strong> {hint}
                </span>
              </li>
            ))}
          </ol>
          {hintsShown < hints.length ? (
            <button
              type="button"
              className="button hint-button"
              onClick={() => {
                session.getState().revealHint()
              }}
            >
              <Icon name="hint" />
              {t('levelHelp.moreHint', { n: hintsShown + 1, total: hints.length })}
            </button>
          ) : (
            <p className="muted">
              {stuck === 'guide' ? t('levelHelp.lastHintStuck') : t('levelHelp.lastHint')}
            </p>
          )}
        </>
      )
    case 'stuck':
      if (stuck === 'guide' && level.guide !== undefined)
        return (
          <GuidePanel
            level={level}
            guide={level.guide}
            session={session}
            program={props.program}
            simulation={props.simulation}
            view={props.view}
            wide={props.wide}
            embedded
            {...(props.offerDemo === undefined ? {} : { offerDemo: props.offerDemo })}
          />
        )
      return (
        <p className="help-text">
          <strong>{t('levelHelp.mostConcrete')}</strong> {hints[hints.length - 1]}
        </p>
      )
    case 'why':
      if (taskType(level) !== 'build') return <WhyAnswer {...props} />
      return situation.result === undefined ? null : (
        <Why {...props} result={situation.result} direct={situation.direct} />
      )
    case 'error':
      return <ErrorAnswer {...props} situation={situation} />
    case 'howto': {
      // The help that stood below the program (ADR-044), now one of the questions (ADR-048).
      const view = props.view === 'graph' ? 'graph' : 'table'
      if (taskType(level) !== 'build') return <ReadOrCompare level={level} />
      return (
        <div className="help-howto">
          {level.acceptor === undefined ? (
            <ProgramHelpBody view={view} />
          ) : (
            <AcceptorHelpBody view={view} stage={level.acceptor.stage} />
          )}
          {level.locks !== undefined && <p className="help-text">{t('levelHelp.locks')}</p>}
          {level.start?.purpose === 'continue' && <p className="help-text">{t('levelHelp.takeover')}</p>}
        </div>
      )
    }
  }
}

/** Points at "… debuggen" under the world, or leads to it on phones. */
function DebugPointer({ level, view, wide, text }: Props & { readonly text: string }) {
  if (!wide && view !== 'task')
    return (
      <button
        type="button"
        className="button"
        onClick={() => {
          navigationStore().getState().navigate({ area: 'level', levelId: level.id, view: 'task' })
        }}
      >
        <Icon name="arrowRight" />
        <span>{t('guide.goTo.task')}</span>
      </button>
    )
  return <GuideHighlight targetKey="debug" label={text} anchored={wide} />
}

/** „Wie lese ich ein Programm?“ / „Wie vergleiche ich zwei Automaten?“ (concept §6.3). */
function ReadOrCompare({ level }: { readonly level: Level }) {
  const keys =
    taskType(level) === 'distinguish'
      ? ([
          'levelHelp.compare.intro',
          'levelHelp.compare.try',
          'levelHelp.compare.different',
          'levelHelp.compare.same',
        ] as const)
      : ([
          'levelHelp.read.intro',
          'levelHelp.read.rule',
          'levelHelp.read.trace',
          'levelHelp.read.end',
        ] as const)
  return (
    <div className="help-howto">
      {keys.map((key) => (
        <p key={key} className="help-text">
          {t(key)}
        </p>
      ))}
    </div>
  )
}

/**
 * „Warum stimmt meine Antwort nicht?“: for each wrong answer of the last „Prüfen“ the answer given
 * and the right one (ADR-104), and the way to the debugger.
 */
function WhyAnswer(props: Props) {
  const { level, session } = props
  const automaton = useProgramEditor(props.program, currentAutomaton)
  const checked = useLevelSession(session, (s) => s.checked)
  const distinguish = useLevelSession(session, (s) => s.distinguishResult)
  if (distinguish !== undefined && !distinguish.result.correct) {
    return (
      <p className="help-text">
        {distinguish.result.kind === 'same'
          ? t('levelHelp.whyDistinguishSame', { n: distinguish.result.length })
          : t('levelHelp.whyDistinguishWord')}
      </p>
    )
  }
  const questions = questionsOf(level)
  const wrong = questions.flatMap((q, i) => {
    const r = checked[q.id]
    return r === undefined || r.correct || !r.expected.ok
      ? []
      : [{ q, n: i + 1, r, expected: r.expected.answer }]
  })
  if (wrong.length === 0) return null
  const debugText = t('levelHelp.whyPredictDebug')
  return (
    <>
      <ul className="help-list">
        {wrong.map(({ q, n, r, expected }) => (
          <li key={q.id}>
            {t('levelHelp.whyPredict', {
              n,
              given: answerText(level, automaton, q, r.answer ?? ''),
              expected: answerText(level, automaton, q, expected),
            })}
          </li>
        ))}
      </ul>
      {wrong.some(({ q }) => q.kind !== 'belongs' && q.kind !== 'failingWorld') && (
        <>
          <p className="help-text">{debugText}</p>
          <DebugPointer {...props} text={debugText} />
        </>
      )}
    </>
  )
}

function Why(props: Props & { readonly result: TestCaseResult; readonly direct: boolean }) {
  const { level, result, direct } = props
  const testCase = testCasesOf(level).find((tc) => tc.id === result.testCaseId)
  const verdict = verdictDetail(result)
  const debugText = level.acceptor === undefined ? t('guide.run.debug') : t('guide.run.debugWord')
  return (
    <>
      {result.outcome === 'stepLimitExceeded' ? (
        <p className="help-text">{t('levelHelp.why.limit', { max: testCase?.maxSteps ?? result.steps })}</p>
      ) : verdict !== undefined ? (
        <p className="help-text">
          {t('levelHelp.why.word')} {verdict}
        </p>
      ) : (
        <>
          <p className="help-text">{t('levelHelp.why.fail')}</p>
          <ul className="help-list">
            {result.failedCriteria.map((f) => {
              const c = testCase?.successCriteria.all[f.index]
              return <li key={f.index}>{c === undefined ? f.type : criterionText(c)}</li>
            })}
          </ul>
        </>
      )}
      {direct ? (
        <p className="help-text">{t('levelHelp.why.direct')}</p>
      ) : (
        <>
          <p className="help-text">{debugText}</p>
          <DebugPointer {...props} text={debugText} />
        </>
      )}
    </>
  )
}

function ErrorAnswer(props: Props & { readonly situation: ReturnType<typeof useSituation> }) {
  const { level, program, view, wide, situation } = props
  const { automaton, programErrors, result } = situation
  if (programErrors.length > 0)
    return (
      <>
        <p className="help-text">{t('levelHelp.error.program')}</p>
        <ul className="help-list">
          {programErrors.map((d, i) => {
            const text = describeDiagnostic(automaton, d)
            const target =
              (d.target.kind === 'state' || d.target.kind === 'transition') && d.target.id !== undefined
                ? { kind: d.target.kind, id: d.target.id }
                : undefined
            return (
              <li key={`${d.code}-${String(i)}`}>
                <strong>{text.title}</strong> {text.detail}{' '}
                {target !== undefined && (
                  <button
                    type="button"
                    className="link-button"
                    onClick={() => {
                      program.getState().select(target)
                      if (!wide && view !== 'table' && view !== 'graph')
                        navigationStore()
                          .getState()
                          .navigate({ area: 'level', levelId: level.id, view: 'table' })
                    }}
                  >
                    {t('program.show')}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      </>
    )
  const detail =
    result?.diagnostic === undefined
      ? t('learn.result.errorText')
      : describeDiagnostic(automaton, result.diagnostic).detail
  const debugText = t('guide.run.debug')
  return (
    <>
      <p className="help-text">
        {t('levelHelp.error.run')} {detail}
      </p>
      <p className="help-text">{t('learn.result.errorHint')}</p>
      {!situation.direct && <DebugPointer {...props} text={debugText} />}
    </>
  )
}
