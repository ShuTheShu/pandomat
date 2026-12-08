// One help for a level (owner feedback 26.11.2026, PD-017, ADR-047). Instead of "Tipp anzeigen" and
// "Was muss ich jetzt tun?" side by side, a single "Hilfe" asks what the learner needs:
// the task in other words, a tip, the next step, and – when it applies – why a test failed or what an
// error means. "Anleitung" levels and the demo keep their step-by-step card.
import { useEffect, useState, type KeyboardEvent, type ReactNode } from 'react'
import { helpTopics, situational, stuckHelp, type HelpTopic } from '../../core/help'
import { acceptorContextOf, testCasesOf } from '../../core/level'
import { singleTable, stateTable } from '../../core/state-table'
import { judgesByHand, levelMode, taskType, type Level } from '../../core/types'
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
import { describeDiagnostic, runErrorAt } from '../program/labels'
import { AcceptorHelpBody, ProgramHelpBody, ruleHelpOf, type AcceptorRuleHelp } from '../program/ProgramHelp'
import { actionErrorText, unmetGoalTexts } from './criteria'
import { Placed } from './Placed'
import { guideBarIntroSeen } from '../../state/guide-bar'
import { CollapseChip, GuideHighlight, GuidePanel } from './GuidePanel'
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

/** „Er hält an.“ inside „Deine Antwort war: {given}. …“: the sentence brings its own full stop. */
const withoutFinalStop = (text: string): string => text.replace(/\.$/, '')

/**
 * The „Wie …?“ help of a level whose task is not building rules (concept §6.3): reading, comparing,
 * finding a run (PD-079), a state table (PD-083), and reading or writing patterns (PD-081).
 */
type Howto =
  | 'read'
  | 'readRuns'
  | 'readPattern'
  | 'compare'
  | 'comparePatterns'
  | 'findRun'
  | 'findAll'
  | 'stateTable'
  | 'jumpTable'
  | 'followRun'
  | 'writePattern'

function howtoOf(level: Level): Howto | undefined {
  const task = level.task
  if (level.acceptor?.writePattern !== undefined) return 'writePattern'
  switch (task?.type) {
    case 'predict':
      if (task.pattern !== undefined) return 'readPattern'
      return level.acceptor === undefined ? 'read' : 'readRuns'
    case 'distinguish':
      return task.patterns === undefined ? 'compare' : 'comparePatterns'
    case 'findRun':
      return task.all === true ? 'findAll' : 'findRun'
    case 'stateTable':
      return task.table === 'jumps' ? 'jumpTable' : 'stateTable'
    case 'followRun':
      return task.type
    default:
      return undefined
  }
}

const HOWTO_LABELS = {
  read: 'levelHelp.topic.howtoRead',
  readRuns: 'levelHelp.topic.howtoReadRuns',
  readPattern: 'levelHelp.topic.howtoReadPattern',
  compare: 'levelHelp.topic.howtoCompare',
  comparePatterns: 'levelHelp.topic.howtoComparePatterns',
  findRun: 'levelHelp.topic.howtoFindRun',
  findAll: 'levelHelp.topic.howtoFindAll',
  stateTable: 'levelHelp.topic.howtoStateTable',
  jumpTable: 'levelHelp.topic.howtoJumpTable',
  followRun: 'levelHelp.topic.howtoFollow',
  writePattern: 'levelHelp.topic.howtoWritePattern',
} as const satisfies Record<Howto, MessageKey>

/** The state table of the level has one state per row (PD-087), as the card shows it. */
function singleTableOf(level: Level): boolean {
  const table =
    level.task?.type === 'stateTable' && level.acceptor !== undefined
      ? stateTable(level.task.program, level.acceptor.alphabet)
      : undefined
  return table !== undefined && singleTable(table)
}

function howtoTexts(level: Level, howto: Howto): readonly MessageKey[] {
  const nondeterminism = level.acceptor?.nondeterminism
  switch (howto) {
    case 'read':
      return ['levelHelp.read.intro', 'levelHelp.read.rule', 'levelHelp.read.trace', 'levelHelp.read.end']
    case 'readRuns':
      return nondeterminism === undefined
        ? ['levelHelp.readRuns.start', 'levelHelp.readRuns.endOne']
        : [
            'levelHelp.readRuns.start',
            'levelHelp.readRuns.split',
            ...(nondeterminism === 'jumps' ? (['levelHelp.readRuns.jumps'] as const) : []),
            'levelHelp.readRuns.sets',
            'levelHelp.readRuns.end',
          ]
    case 'readPattern':
      return [
        'levelHelp.readPattern.intro',
        'levelHelp.readPattern.several',
        'levelHelp.readPattern.end',
        'levelHelp.readPattern.none',
      ]
    case 'compare':
      return [
        'levelHelp.compare.intro',
        'levelHelp.compare.try',
        'levelHelp.compare.different',
        'levelHelp.compare.same',
      ]
    case 'comparePatterns':
      return [
        'levelHelp.comparePatterns.intro',
        'levelHelp.compare.try',
        'levelHelp.compare.different',
        'levelHelp.comparePatterns.same',
      ]
    case 'findRun':
      return [
        'levelHelp.findRun.step',
        'levelHelp.findRun.choose',
        'levelHelp.findRun.back',
        'levelHelp.findRun.done',
      ]
    case 'findAll':
      return [
        'levelHelp.findRun.step',
        'levelHelp.findRun.all',
        'levelHelp.findRun.backAll',
        'levelHelp.findRun.allDone',
      ]
    case 'stateTable':
      // One next state per symbol (PD-087): a row is a state, a cell one choice.
      return singleTableOf(level)
        ? [
            'levelHelp.stateTable.rowSingle',
            'levelHelp.stateTable.pickSingle',
            'levelHelp.stateTable.endSingle',
            'levelHelp.stateTable.checkSingle',
          ]
        : [
            'levelHelp.stateTable.row',
            'levelHelp.stateTable.union',
            // With jumps (PD-092) every set takes in the targets of its jumps.
            ...(nondeterminism === 'jumps' ? (['levelHelp.readRuns.jumps'] as const) : []),
            'levelHelp.stateTable.end',
            'levelHelp.stateTable.check',
          ]
    case 'jumpTable':
      // „Sprungtabelle“ (PD-098): reach without reading, read, Ja, check.
      return [
        'levelHelp.jumpTable.reach',
        'levelHelp.jumpTable.read',
        'levelHelp.jumpTable.end',
        'levelHelp.jumpTable.check',
      ]
    case 'followRun':
      return nondeterminism === undefined
        ? [
            'levelHelp.follow.single',
            'levelHelp.follow.column',
            'levelHelp.follow.rules',
            'levelHelp.follow.end',
          ]
        : [
            'levelHelp.follow.column',
            'levelHelp.follow.rules',
            'levelHelp.follow.union',
            ...(nondeterminism === 'jumps' ? (['levelHelp.readRuns.jumps'] as const) : []),
            'levelHelp.follow.end',
          ]
    case 'writePattern':
      return [
        'levelHelp.writePattern.build',
        'levelHelp.writePattern.operators',
        'levelHelp.writePattern.brackets',
        'levelHelp.writePattern.test',
      ]
  }
}

/** What „Das gilt in dieser Aufgabe“ explains for an acceptor level. */
function ruleOf(level: Level): AcceptorRuleHelp {
  const context = acceptorContextOf(level)
  return context === undefined ? 'required' : ruleHelpOf(context)
}

function topicLabel(topic: HelpTopic, level: Level): string {
  const type = taskType(level)
  const howto = howtoOf(level)
  if (topic === 'howto' && howto !== undefined) return t(HOWTO_LABELS[howto])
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
    // L61 judges words by hand: there is no program to build or read.
    program: !direct && !judgesByHand(level),
  })
  return { automaton, result, programErrors, topics, direct }
}

/** Slim guide (PD-060): whether the full help is open and how the bar opens and folds it. */
interface Fold {
  readonly expanded: boolean
  readonly toggle: (next: boolean) => void
  /** The one-line explanation of the bar, only the first time a guide runs. */
  readonly intro: boolean
}

function useFold(wide: boolean, guided: boolean): Fold {
  const [expanded, setExpanded] = useState(false)
  const [intro] = useState(() => guided && !guideBarIntroSeen())
  const toggle = (next: boolean) => {
    setExpanded(next)
    // Keep the keyboard focus on the control that opens or folds the help.
    const selector = !next
      ? '.guide-bar .guide-chip'
      : wide
        ? '.guide-panel .guide-chip'
        : '.guide-sheet .guide-chip'
    requestAnimationFrame(() => {
      document.querySelector<HTMLElement>(selector)?.focus()
    })
  }
  return { expanded, toggle, intro }
}

/**
 * PD-060: the open help on phones and tablets is a bottom sheet over the page instead of a card
 * that pushes the table down. Escape folds it.
 */
function Sheet({
  wide,
  onClose,
  handle,
  children,
}: {
  readonly wide: boolean
  readonly onClose: () => void
  readonly handle?: ReactNode
  readonly children: ReactNode
}) {
  if (wide)
    return (
      <>
        {handle}
        {children}
      </>
    )
  return (
    <>
      {handle}
      <div
        className="guide-sheet"
        onKeyDown={(e: KeyboardEvent) => {
          if (e.key === 'Escape') onClose()
        }}
      >
        {children}
      </div>
    </>
  )
}

export function HelpPanel(props: Props) {
  const { level, session, program, simulation, view, wide } = props
  const guide = level.guide
  const guideHidden = useLevelSession(session, (s) => s.guideHidden)
  const fold = useFold(wide, guide !== undefined)
  // "Anleitung" levels show their steps all the time (PD-013, ADR-045), unless the learner hid the
  // guide to try alone (ADR-102). PD-060: in a slim bar with the step in the bubble.
  if (guide !== undefined && props.demo !== true && guide.mode === 'tutorial' && !guideHidden) {
    const shared = {
      level,
      guide,
      session,
      program,
      simulation,
      view,
      wide,
      ...(props.offerDemo === undefined ? {} : { offerDemo: props.offerDemo }),
    }
    const bar = (expanded: boolean) => (
      <GuidePanel
        {...shared}
        bar={{
          expanded,
          intro: fold.intro,
          onToggle: () => {
            fold.toggle(!fold.expanded)
          },
          onClose: () => {
            session.getState().hideGuide()
          },
          closeLabel: t('guide.hide'),
        }}
      />
    )
    if (!fold.expanded) return bar(false)
    const collapse = () => {
      fold.toggle(false)
    }
    return (
      <Sheet wide={wide} onClose={collapse} {...(wide ? {} : { handle: bar(true) })}>
        <GuidePanel {...shared} onCollapse={collapse} />
      </Sheet>
    )
  }
  // The demo plays with its own card (pause and stop); it is not folded.
  if (guide !== undefined && props.demo === true)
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
        demo
      />
    )
  return <Help {...props} fold={fold} />
}

function Help(props: Props & { readonly fold: Fold }) {
  const { level, session, program, introduce, fold, wide } = props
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
  // PD-060: "Ich komme gar nicht weiter" with a guide folds the help into the slim bar; the step
  // stands in the bubble next to the element.
  const guideStuck =
    stuckHelp({ guide: level.guide !== undefined, hints: level.hints?.length ?? 0 }) === 'guide'
  const guideRuns = open && topic === 'stuck' && guideStuck
  const close = () => {
    session.getState().closeHelp()
    if (introduce === true) onboarding().getState().finish()
  }
  const bar = (expanded: boolean) =>
    level.guide === undefined ? null : (
      <GuidePanel
        level={level}
        guide={level.guide}
        session={session}
        program={program}
        simulation={props.simulation}
        view={props.view}
        wide={wide}
        {...(props.offerDemo === undefined ? {} : { offerDemo: props.offerDemo })}
        bar={{
          expanded,
          intro: fold.intro,
          onToggle: () => {
            fold.toggle(!fold.expanded)
          },
          onClose: close,
          closeLabel: t('guide.close'),
        }}
      />
    )
  if (guideRuns && !fold.expanded) return bar(false)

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
            fold.toggle(true)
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

  const collapse = () => {
    fold.toggle(false)
  }
  const panel = (
    <section className="guide-panel help-panel" aria-labelledby="help-heading">
      <header className="guide-header">
        <h2 id="help-heading">{t('levelHelp.heading')}</h2>
        <span className="guide-header-actions">
          {guideRuns && <CollapseChip onCollapse={collapse} />}
          <button
            type="button"
            className="mini-button"
            aria-label={t('guide.close')}
            title={t('guide.close')}
            onClick={close}
          >
            <Icon name="close" />
          </button>
        </span>
      </header>
      {introduce === true && (
        <div className="guide-intro">
          <p>{t('levelHelp.introShort')}</p>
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
              // The guide takes over: fold the help into the slim bar (PD-060).
              if (x === 'stuck' && guideStuck) fold.toggle(false)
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
  // Levels without a guide keep the card as it is; guide levels open it as a sheet on phones.
  if (level.guide === undefined) return panel
  return (
    <Sheet
      wide={wide}
      onClose={guideRuns ? collapse : close}
      {...(guideRuns && !wide ? { handle: bar(true) } : {})}
    >
      {panel}
    </Sheet>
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
      const howto = howtoOf(level)
      if (howto !== undefined) return <HowtoText level={level} howto={howto} />
      return (
        <div className="help-howto">
          {level.acceptor === undefined ? (
            <ProgramHelpBody view={view} />
          ) : (
            <AcceptorHelpBody view={view} trap={ruleOf(level)} />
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

/** The text of the „Wie …?“ help of a level that does not build rules. */
function HowtoText({ level, howto }: { readonly level: Level; readonly howto: Howto }) {
  return (
    <div className="help-howto">
      {howtoTexts(level, howto).map((key) => (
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
              given: withoutFinalStop(answerText(level, automaton, q, r.answer ?? '')),
              expected: withoutFinalStop(answerText(level, automaton, q, expected)),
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
            {unmetGoalTexts(
              result.failedCriteria.flatMap((f) => testCase?.successCriteria.all[f.index] ?? []),
              testCase?.successCriteria.all ?? [],
            ).map((line) => (
              <li key={line.text}>
                <Placed value={line} />
              </li>
            ))}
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
  // PD-055: a failed action relative to the panda, the cell only for screen readers.
  const near =
    result?.diagnostic === undefined
      ? undefined
      : actionErrorText(result.diagnostic, runErrorAt(automaton, result.diagnostic))
  const detail =
    result?.diagnostic === undefined
      ? t('learn.result.errorText')
      : (near ?? describeDiagnostic(automaton, result.diagnostic).detail)
  const debugText = t('guide.run.debug')
  return (
    <>
      <p className="help-text">
        {t('levelHelp.error.run')} {typeof detail === 'string' ? detail : <Placed value={detail} />}
      </p>
      <p className="help-text">{t('learn.result.errorHint')}</p>
      {!situation.direct && <DebugPointer {...props} text={debugText} />}
    </>
  )
}
