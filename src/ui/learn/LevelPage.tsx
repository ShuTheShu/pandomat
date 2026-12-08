// Learn mode for one level (PD-002, PD-004, ADR-010/030/035): task and test worlds, program (table
// and graph), debugger on the selected test world. Direct-control levels (difficulty 0) have no
// program: the learner steers the panda below the world. Level worlds are read-only here.
import { useEffect, useMemo, useState } from 'react'
import { judgesByHand, levelMode, taskType } from '../../core/types'
import { t, type MessageKey } from '../../i18n'
import {
  demo,
  levelSession,
  navigationStore,
  useLevelLibrary,
  useLevelSession,
  useOnboarding,
  useProgramEditor,
  useDemo,
  useProgress,
} from '../../state/hooks'
import { pathEntries, pathEntry, ruleViewsAt } from '../../state/learn-path'
import { FEATURES } from '../features'
import { findLevel } from '../../state/level-library'
import { readWord } from '../../core/acceptor'
import { followHintIds, followOpenCell } from '../../core/follow-run'
import {
  currentWorldResult,
  debuggerHidden,
  runViewLocked,
  selectedTestCase,
} from '../../state/level-session'
import { currentAutomaton } from '../../state/program-editor'
import { wordText } from '../program/acceptor-labels'
import { stateName } from '../program/labels'
import { formatRoute, LEVEL_VIEWS, type LevelView } from '../../state/navigation'
import { newVersionAvailable, statusOf, type ProgressStatus } from '../../state/progress'
import { ProgramPane } from '../program/ProgramPane'
import { DebuggerPanel } from '../simulation/DebuggerPanel'
import { SimulationWorldPane } from '../simulation/SimulationWorldPane'
import { useMediaQuery } from '../useMediaQuery'
import { useScrollTopOnViewChange } from '../useScrollTopOnViewChange'
import { HelpPanel } from './HelpPanel'
import { LevelCompleteDialog } from './LevelCompleteDialog'
import { LevelMoreMenu } from './LevelMoreMenu'
import { LevelReset } from './LevelReset'
import { LevelStage } from './LevelStage'
import { LevelSummary } from './LevelSummary'
import { TaskCard } from './TaskCard'
import { DemoDone } from './DemoDone'
import { Icon } from '../icons'
import { GivenAutomaton } from './GivenAutomaton'
import { GivenPattern } from '../pattern/GivenPattern'
import { LevelPattern, levelPatterns } from '../pattern/LevelPattern'
import { StartBanner } from './StartBanner'
import { distinguishNames } from './DistinguishPane'
import { QuestionCard } from './QuestionCard'
import '../styles/world-editor.css'
import '../styles/sandbox.css'
import '../styles/levels.css'
import { GardenSeedContext } from '../world-editor/garden-seed'

/** One empty list, so the selector of the hint arrows keeps its result between renders. */
const NO_IDS: readonly string[] = []

const VIEW_LABELS = {
  task: 'level.view.task',
  table: 'sandbox.view.table',
  graph: 'sandbox.view.graph',
  debugger: 'sandbox.view.debugger',
} as const satisfies Record<LevelView, MessageKey>

/** Pattern levels (PD-081): the pattern takes the place of table and graph. */
const PATTERN_VIEW_LABELS = { ...VIEW_LABELS, table: 'pattern.label' } as const satisfies Record<
  LevelView,
  MessageKey
>
const PATTERN_LEVEL_VIEWS: readonly LevelView[] = ['task', 'table', 'debugger']

const STATUS_LABELS = {
  notStarted: 'learn.status.notStarted',
  inProgress: 'learn.status.inProgress',
  completed: 'learn.status.completed',
} as const satisfies Record<ProgressStatus, MessageKey>

function Tabs({
  levelId,
  views,
  current,
  label,
  labels = VIEW_LABELS,
}: {
  levelId: string
  views: readonly LevelView[]
  current: LevelView
  label: MessageKey
  labels?: Record<LevelView, MessageKey>
}) {
  return (
    <nav className="view-tabs" aria-label={t(label)}>
      <ul>
        {views.map((view) => (
          <li key={view}>
            <a
              href={formatRoute({ area: 'level', levelId, view })}
              aria-current={view === current ? 'page' : undefined}
            >
              {t(labels[view])}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export function LevelPage({ levelId, view }: { readonly levelId: string; readonly view: LevelView }) {
  // Select stable references only: findLevel builds a new entry object on every call.
  const level = useLevelLibrary((s) => findLevel(s, levelId)?.level)
  const builtIn = useLevelLibrary((s) => findLevel(s, levelId)?.builtIn === true)
  const entry = level === undefined ? undefined : { level, builtIn }
  // The guided introduction belongs to the first program level; direct control comes before it.
  const firstProgramLevel = useLevelLibrary((s) => s.builtIn.find((l) => levelMode(l) === 'program')?.id)
  const builtInLevels = useLevelLibrary((s) => s.builtIn)
  // "Hilfe" is large and explained only in the first two levels of the path and the first two
  // program levels; later it is a small button (tester feedback, ADR-045, ADR-047).
  const pathLevels = pathEntries()
    .map((e) => builtInLevels.find((l) => l.id === e.levelId))
    .filter((l) => l !== undefined)
  const earlyProgramLevels = [
    ...pathLevels.slice(0, 2),
    ...pathLevels.filter((l) => levelMode(l) === 'program').slice(0, 2),
  ].map((l) => l.id)
  const onboardingActive = useOnboarding((s) => s.active)
  const progress = useProgress((s) => s)
  const wide = useMediaQuery('(min-width: 1024px)')
  // "Level neu beginnen" replaces the session: a new key mounts the workspace with the new one.
  const [resets, setResets] = useState(0)
  if (entry === undefined) {
    return (
      <main className="levels-page" id="main">
        <h1>{t('learn.heading')}</h1>
        <p className="notice" role="status">
          {t('learn.unknownLevel')} <a href={formatRoute({ area: 'learn' })}>{t('learn.backToList')}</a>
        </p>
      </main>
    )
  }
  return (
    <GardenSeedContext.Provider value={levelId}>
      <LevelWorkspace
        // A new level or "Level neu beginnen" mounts a fresh workspace (dialog, guide, demo).
        key={`${levelId}-${String(resets)}`}
        onReset={() => {
          setResets((n) => n + 1)
        }}
        levelId={levelId}
        view={view}
        wide={wide}
        builtIn={entry.builtIn}
        showOnboarding={onboardingActive && levelId === firstProgramLevel}
        guideProminent={earlyProgramLevels.includes(levelId)}
        status={t(STATUS_LABELS[statusOf(progress, levelId, entry.level.revision)])}
        newVersion={newVersionAvailable(progress, levelId, entry.level.revision)}
      />
    </GardenSeedContext.Provider>
  )
}

/**
 * What kind of page this is (tester feedback, ADR-102): a task that is checked, unlike an
 * introduction. Named like the stations of the path map: „Aufgabe · Level n“ or a „Knobel-Aufgabe“.
 */
function PageKind({ levelId, builtIn }: { readonly levelId: string; readonly builtIn: boolean }) {
  const entry = builtIn ? pathEntry(levelId) : undefined
  const optional = entry?.optional === true
  return (
    <p className={`page-kind ${optional ? 'is-optional' : 'is-level'}`}>
      <span className="page-kind-chip">
        <Icon name={optional ? 'puzzle' : 'flag'} />
        {entry?.number !== undefined
          ? // Path 1 is where everybody starts; later paths are named (PD-078).
            entry.pathNumber > 1
            ? t('learn.kind.levelInPath', { n: entry.number, path: entry.pathNumber })
            : t('learn.kind.level', { n: entry.number })
          : optional
            ? t('learn.kind.optional')
            : t('learn.kind.custom')}
      </span>
    </p>
  )
}

interface WorkspaceProps {
  readonly levelId: string
  readonly view: LevelView
  readonly wide: boolean
  readonly builtIn: boolean
  readonly showOnboarding: boolean
  readonly status: string
  readonly newVersion: boolean
  readonly guideProminent: boolean
  /** After "Level neu beginnen": shows the level with its new, empty session. */
  readonly onReset: () => void
}

function LevelWorkspace({
  levelId,
  view,
  wide,
  builtIn,
  showOnboarding,
  status,
  newVersion,
  guideProminent,
  onReset,
}: WorkspaceProps) {
  // While the demo of this level plays, every part of the page shows the demo's own session; the
  // learner's program stays untouched (ADR-045).
  const demoSession = useDemo((s) => (s.levelId === levelId ? s.session : undefined))
  const { program, simulation, session, secondProgram } = demoSession ?? levelSession(levelId)
  useEffect(
    () => () => {
      if (demo().getState().levelId === levelId) demo().getState().stop()
    },
    [levelId],
  )
  const level = useLevelLibrary((s) => findLevel(s, levelId)?.level)
  const selectedId = useLevelSession(session, (s) => s.selectedTestCaseId)
  const customWord = useLevelSession(session, (s) => s.customWord)
  const side = useLevelSession(session, (s) => s.distinguishSide)
  // „Was passiert?“: runs are shown only after „Prüfen“ of all answers or „zeig es mir“ (ADR-104);
  // with `tryRuns` the learner tries the runs while answering, in the start view only (PD-079).
  const runLocked = useLevelSession(session, (s) => level !== undefined && debuggerHidden(level, s))
  const viewLocked = useLevelSession(session, (s) => level !== undefined && runViewLocked(level, s))
  // „Mitlaufen“ (PD-085): lit arrows after „Zeig mir die Pfeile“, and states to tap in the graph.
  const followHintOn = useLevelSession(session, (s) => s.followHint)
  const followChecked = useLevelSession(session, (s) => s.followChecked)
  const follow = useMemo(() => {
    if (level === undefined || taskType(level) !== 'followRun') return undefined
    if (followOpenCell(level, selectedId, followChecked)?.end !== false) return undefined
    return {
      hintIds: followHintOn ? followHintIds(level, selectedId, followChecked) : NO_IDS,
      pick: (stateId: string) => {
        session.getState().toggleFollowState(stateId)
      },
    }
  }, [level, selectedId, followChecked, followHintOn, session])
  // Distinguish levels: the debugger follows the acceptor whose run the world shows.
  const shownProgram = side === 1 && secondProgram !== undefined ? secondProgram : program
  const automaton = useProgramEditor(shownProgram, currentAutomaton)
  const worldResults = useLevelSession(session, (s) => s.worldResults)
  useScrollTopOnViewChange(view, !wide)
  if (level === undefined) return null
  const testCase = selectedTestCase(level, selectedId, customWord)
  // The bar states the level's verdict on this world, like its tab and the result box (PD-052).
  const levelResult = currentWorldResult(worldResults, testCase.id, automaton, level)
  const spec = level.acceptor
  const bed = spec === undefined ? undefined : readWord(testCase.world)
  const worldHeading =
    spec !== undefined && bed !== undefined
      ? t('acceptor.bedHeading', { word: wordText(bed, spec.alphabet) })
      : t('level.worldHeading', { world: testCase.name })
  const direct = levelMode(level) === 'direct'
  const programView = view === 'graph' ? 'graph' : 'table'
  const goTo = (target: LevelView) => {
    navigationStore().getState().navigate({ area: 'level', levelId, view: target })
  }

  // The views of acceptor rules come one by one on the path (PD-076).
  const ruleViews = ruleViewsAt(levelId)
  // Pattern levels (PD-081) show the pattern – or its editor – instead of table and graph.
  const patternLevel = levelPatterns(level) !== undefined
  const viewLabels = patternLevel ? PATTERN_VIEW_LABELS : VIEW_LABELS
  // A distinguish level shows both acceptors, one below the other, each with its name (ADR-099).
  const programs = (v: 'table' | 'graph') => {
    if (patternLevel)
      return <LevelPattern level={level} program={program} simulation={simulation} side={side} />
    if (secondProgram === undefined || taskType(level) !== 'distinguish')
      return (
        <ProgramPane
          store={program}
          simulation={simulation}
          showHelp={false}
          view={v}
          views={ruleViews}
          {...(follow === undefined ? {} : { follow })}
        />
      )
    const names = distinguishNames(level)
    return (
      <div className="distinguish-programs">
        {[program, secondProgram].map((store, i) => (
          <section
            key={names[i]}
            className="distinguish-program"
            aria-labelledby={`distinguish-program-${String(i)}`}
          >
            <h3 id={`distinguish-program-${String(i)}`}>
              {t('distinguish.programHeading', { name: names[i] ?? '' })}
            </h3>
            <ProgramPane store={store} simulation={simulation} showHelp={false} view={v} views={ruleViews} />
          </section>
        ))}
      </div>
    )
  }

  const header = (
    <header className="level-header">
      <p className="muted">
        <a href={formatRoute({ area: 'learn' })}>{t('learn.backToList')}</a>
      </p>
      <PageKind levelId={levelId} builtIn={builtIn} />
      <h1>{level.metadata.title}</h1>
      <p className="level-meta">
        <span className="progress-status">{status}</span>
      </p>
      {newVersion && <p className="notice">{t('learn.newVersion')}</p>}
      <div className="level-actions">
        <LevelReset levelId={levelId} title={level.metadata.title} onReset={onReset} />
        {/* Quiet chrome (PD-059): origin, copy and edit wait behind „Mehr“ (⋯). */}
        <LevelMoreMenu levelId={levelId} builtIn={builtIn} />
      </div>
      <LevelCompleteDialog
        level={level}
        builtIn={builtIn}
        session={session}
        simulation={simulation}
        onRetry={onReset}
      />
    </header>
  )
  // "Hilfe" (ADR-047) with the step-by-step guide (PD-013): on wide screens above the program, on
  // phones above every view, in direct-control levels below the task.
  const stepGuide = (
    <HelpPanel
      key={`${levelId}${demoSession === undefined ? '' : '-demo'}`}
      level={level}
      session={session}
      program={program}
      simulation={simulation}
      view={view}
      wide={wide}
      introduce={showOnboarding}
      prominent={guideProminent}
      // A demo builds the program; „Was passiert?“ and „Lauf finden“ have nothing to build (PD-079).
      offerDemo={
        FEATURES.guideDemo && taskType(level) === 'build' && (pathEntry(levelId)?.concepts?.length ?? 0) > 0
      }
      demo={demoSession !== undefined}
    />
  )
  // The task always stands above the world (tester feedback, ADR-102; until then narrow screens
  // showed only the panda's line above the world and the task below it, ADR-035).
  const onDebug = () => {
    // Wide: the debugger dock is always on screen; focus its single step.
    if (!wide) goTo('debugger')
    else document.querySelector<HTMLButtonElement>('.debugger.is-dock .step-button')?.focus()
  }
  // „Was passiert?“ on wide screens (PD-057): the questions stand beside the world, below
  // the given program, so „Tippe im Garten auf das Feld“ and the garden are on one screen.
  const questionsBeside = wide && taskType(level) === 'predict'
  const intro = (
    <>
      <TaskCard level={level} />
      <StartBanner level={level} session={session} onRestart={onReset} />
      {/* The automaton to convert stands beside the task (PD-079, chapters 3 and 5 of path 3). */}
      <GivenAutomaton key={level.id} level={level} />
      <GivenPattern level={level} />
      {direct && stepGuide}
    </>
  )
  const world = (
    <>
      <LevelStage
        level={level}
        session={session}
        program={program}
        simulation={simulation}
        onDebug={onDebug}
        questionsBeside={questionsBeside}
      />
      {/* The end of the demo where the learner watched it: below the world (ADR-102). */}
      {demoSession !== undefined && <DemoDone levelId={levelId} wide={wide} />}
      <LevelSummary
        level={level}
        builtIn={builtIn}
        session={session}
        program={program}
        simulation={simulation}
        onRetry={onReset}
      />
    </>
  )
  const stage = (
    <>
      {intro}
      {world}
    </>
  )

  if (direct) {
    // Wide (PD-057): task and help on the left, the world and its buttons on the right, so
    // the learner presses and watches without scrolling.
    return (
      <main className="sandbox level-page level-page-direct" id="main">
        {header}
        {wide ? (
          <div className="direct-level is-wide">
            <div className="direct-level-side">{intro}</div>
            <div className="direct-level-main">{world}</div>
          </div>
        ) : (
          <div className="direct-level">{stage}</div>
        )}
      </main>
    )
  }
  // „Gehört das Wort dazu?“ without a program (L61): no program, no debugger, only the words
  // and the questions; an empty "given" program with warnings confused testers.
  const byHand = judgesByHand(level)
  if (wide) {
    const questionCard = questionsBeside && (
      <QuestionCard
        level={level}
        session={session}
        program={program}
        onDebug={() => {
          simulation.getState().reset()
          onDebug()
        }}
        onChooseCell={() => {
          // Keyboard way to the same answer as a tap: arrow keys and Enter on the world (ADR-104).
          document.querySelector<HTMLElement>('.level-stage .world-panel .world-canvas')?.focus()
        }}
      />
    )
    return (
      <main className="sandbox sandbox-wide level-page" id="main">
        {header}
        <div className="sandbox-grid">
          <div className="sandbox-column">{stage}</div>
          {byHand ? (
            <div className="sandbox-program">
              {stepGuide}
              {questionCard}
            </div>
          ) : (
            <section className="sandbox-program" aria-labelledby="program-heading">
              <h2 id="program-heading">{t(patternLevel ? 'pattern.label' : 'sandbox.programHeading')}</h2>
              {stepGuide}
              {!patternLevel && (
                <Tabs
                  levelId={levelId}
                  views={['table', 'graph']}
                  current={programView}
                  label="sandbox.programViews"
                />
              )}
              {programs(programView)}
              {questionCard}
            </section>
          )}
        </div>
        {!runLocked && !byHand && (
          <DebuggerPanel
            simulation={simulation}
            program={shownProgram}
            limitEditable={false}
            showSpeed={false}
            dock
            level
            levelResult={levelResult}
            runViewLocked={viewLocked}
            pattern={patternLevel}
          />
        )}
      </main>
    )
  }
  return (
    <main className="sandbox sandbox-narrow level-page" id="main">
      {header}
      {!byHand && (
        <Tabs
          levelId={levelId}
          views={patternLevel ? PATTERN_LEVEL_VIEWS : LEVEL_VIEWS}
          current={patternLevel && view === 'graph' ? 'table' : view}
          label="level.views"
          labels={viewLabels}
        />
      )}
      {stepGuide}
      {(view === 'task' || byHand) && stage}
      {!byHand && (view === 'table' || view === 'graph') && (
        <section className="sandbox-program" aria-labelledby="program-heading">
          <h2 id="program-heading">{t(viewLabels[view])}</h2>
          {programs(view)}
        </section>
      )}
      {!byHand && view === 'debugger' && (
        <div className="debugger-view">
          <SimulationWorldPane
            simulation={simulation}
            baseWorld={testCase.world}
            heading={worldHeading}
            foldDetails
            {...(spec === undefined
              ? {}
              : {
                  acceptor: { alphabet: spec.alphabet, stateName: (id: string) => stateName(automaton, id) },
                })}
          />
          {runLocked ? (
            <p className="notice">
              {t(
                taskType(level) === 'followRun'
                  ? 'follow.locked'
                  : taskType(level) === 'findRun'
                    ? 'findRun.locked'
                    : 'question.runLocked',
              )}
            </p>
          ) : (
            <DebuggerPanel
              simulation={simulation}
              program={shownProgram}
              limitEditable={false}
              dock
              level
              levelResult={levelResult}
              runViewLocked={viewLocked}
              pattern={patternLevel}
            />
          )}
          <section className="debugger-program" aria-labelledby="debugger-program-heading">
            <h2 id="debugger-program-heading">
              {t(patternLevel ? 'pattern.label' : 'sandbox.programHeading')}
            </h2>
            {patternLevel ? (
              programs('table')
            ) : (
              <ProgramPane
                store={shownProgram}
                simulation={simulation}
                showHelp={false}
                view="table"
                views={ruleViews}
              />
            )}
          </section>
        </div>
      )}
    </main>
  )
}
