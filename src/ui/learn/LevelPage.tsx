// Learn mode for one level (PD-002, PD-004, ADR-010/030/035): task and test worlds, program (table
// and graph), debugger on the selected test world. Direct-control levels (difficulty 0) have no
// program: the learner steers the panda below the world. Level worlds are read-only here.
import { useEffect, useState } from 'react'
import { levelMode, taskType } from '../../core/types'
import { t, type MessageKey } from '../../i18n'
import {
  demo,
  levelLibrary,
  levelSession,
  navigationStore,
  useLevelLibrary,
  useLevelSession,
  useOnboarding,
  useProgramEditor,
  useDemo,
  useProgress,
} from '../../state/hooks'
import { pathEntries, pathEntry } from '../../state/learn-path'
import { findLevel } from '../../state/level-library'
import { readWord } from '../../core/acceptor'
import { selectedTestCase } from '../../state/level-session'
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
import { LevelReset } from './LevelReset'
import { LevelStage } from './LevelStage'
import { LevelSummary } from './LevelSummary'
import { TaskCard } from './TaskCard'
import { DemoDone } from './DemoDone'
import { Icon } from '../icons'
import { StartBanner } from './StartBanner'
import { distinguishNames } from './DistinguishPane'
import '../styles/world-editor.css'
import '../styles/sandbox.css'
import '../styles/levels.css'

const VIEW_LABELS = {
  task: 'level.view.task',
  table: 'sandbox.view.table',
  graph: 'sandbox.view.graph',
  debugger: 'sandbox.view.debugger',
} as const satisfies Record<LevelView, MessageKey>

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
}: {
  levelId: string
  views: readonly LevelView[]
  current: LevelView
  label: MessageKey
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
              {t(VIEW_LABELS[view])}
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
          ? t('learn.kind.level', { n: entry.number })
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
  // „Was passiert?“: the run of a question is shown only after an answer or „zeig es mir“ (PD-034).
  const runLocked = useLevelSession(
    session,
    (s) =>
      s.questionId !== undefined &&
      s.checked[s.questionId] === undefined &&
      !s.revealed.includes(s.questionId),
  )
  // Distinguish levels: the debugger follows the acceptor whose run the world shows.
  const shownProgram = side === 1 && secondProgram !== undefined ? secondProgram : program
  const automaton = useProgramEditor(shownProgram, currentAutomaton)
  useScrollTopOnViewChange(view, !wide)
  if (level === undefined) return null
  const testCase = selectedTestCase(level, selectedId, customWord)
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

  // A distinguish level shows both acceptors, one below the other, each with its name (ADR-099).
  const programs = (v: 'table' | 'graph') => {
    if (secondProgram === undefined || taskType(level) !== 'distinguish')
      return <ProgramPane store={program} simulation={simulation} showHelp={false} view={v} />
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
            <ProgramPane store={store} simulation={simulation} showHelp={false} view={v} />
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
        <span className="level-origin">{builtIn ? t('level.builtIn') : t('level.custom')}</span>
      </p>
      {newVersion && <p className="notice">{t('learn.newVersion')}</p>}
      <div className="level-actions">
        {builtIn ? (
          <button
            type="button"
            className="button"
            onClick={() => {
              const id = levelLibrary().getState().copyAsCustom(levelId)
              navigationStore().getState().navigate({ area: 'editLevel', levelId: id })
            }}
          >
            {t('level.copyAsCustom')}
          </button>
        ) : (
          <a className="button" href={formatRoute({ area: 'editLevel', levelId })}>
            {t('level.edit')}
          </a>
        )}
        <LevelReset levelId={levelId} title={level.metadata.title} onReset={onReset} />
      </div>
      <LevelCompleteDialog level={level} builtIn={builtIn} session={session} onRetry={onReset} />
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
      offerDemo={(pathEntry(levelId)?.concepts?.length ?? 0) > 0}
      demo={demoSession !== undefined}
    />
  )
  // The task always stands above the world (tester feedback, ADR-102; until then narrow screens
  // showed only the panda's line above the world and the task below it, ADR-035).
  const stage = (
    <>
      <TaskCard level={level} />
      <StartBanner level={level} session={session} onRestart={onReset} />
      {direct && stepGuide}
      <LevelStage
        level={level}
        session={session}
        program={program}
        simulation={simulation}
        onDebug={() => {
          // Wide: the debugger dock is always on screen; focus its single step.
          if (!wide) goTo('debugger')
          else document.querySelector<HTMLButtonElement>('.debugger.is-dock .step-button')?.focus()
        }}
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

  if (direct) {
    return (
      <main className="sandbox level-page level-page-direct" id="main">
        {header}
        <div className="direct-level">{stage}</div>
      </main>
    )
  }
  if (wide) {
    return (
      <main className="sandbox sandbox-wide level-page" id="main">
        {header}
        <div className="sandbox-grid">
          <div className="sandbox-column">{stage}</div>
          <section className="sandbox-program" aria-labelledby="program-heading">
            <h2 id="program-heading">{t('sandbox.programHeading')}</h2>
            {stepGuide}
            <Tabs
              levelId={levelId}
              views={['table', 'graph']}
              current={programView}
              label="sandbox.programViews"
            />
            {programs(programView)}
          </section>
        </div>
        {!runLocked && (
          <DebuggerPanel
            simulation={simulation}
            program={shownProgram}
            limitEditable={false}
            showSpeed={false}
            dock
          />
        )}
      </main>
    )
  }
  return (
    <main className="sandbox sandbox-narrow level-page" id="main">
      {header}
      <Tabs levelId={levelId} views={LEVEL_VIEWS} current={view} label="level.views" />
      {stepGuide}
      {view === 'task' && stage}
      {(view === 'table' || view === 'graph') && (
        <section className="sandbox-program" aria-labelledby="program-heading">
          <h2 id="program-heading">{t(VIEW_LABELS[view])}</h2>
          {programs(view)}
        </section>
      )}
      {view === 'debugger' && (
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
            <p className="notice">{t('question.runLocked')}</p>
          ) : (
            <DebuggerPanel simulation={simulation} program={shownProgram} limitEditable={false} dock />
          )}
          <section className="debugger-program" aria-labelledby="debugger-program-heading">
            <h2 id="debugger-program-heading">{t('sandbox.programHeading')}</h2>
            <ProgramPane store={shownProgram} simulation={simulation} showHelp={false} view="table" />
          </section>
        </div>
      )}
    </main>
  )
}
