// Step-by-step guide (PD-013, ADR-041, ADR-043). "Anleitung" levels show the current step all the
// time; other levels with a guide show it in "Hilfe" under "Ich komme gar nicht weiter" (ADR-047). A ring and the step itself
// lie over the element to use; they are drawn above the page and never change the controls.
// While testing, the guide follows the run (watch, resume, debug step by step, test all worlds).
import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react'
import {
  currentGuideStep,
  guideTargetKey,
  guideText,
  RUN_HINT_TARGETS,
  runHint,
  type GuideRunPhase,
  type GuideStep,
  type LevelGuide,
  type RunHint,
} from '../../core/guide'
import { taskType, type Level } from '../../core/types'
import { t, type MessageKey } from '../../i18n'
import { demoTick } from '../../state/guide-demo'
import {
  demo as demoStore,
  navigationStore,
  useDemo,
  useLevelSession,
  useProgramEditor,
  useProgress,
  useSimulation,
  watchDemo,
  type LevelSessionStoreApi,
  type ProgramEditorStoreApi,
  type SimulationStoreApi,
} from '../../state/hooks'
import { currentWorldResult } from '../../state/level-session'
import { statusOf } from '../../state/progress'
import { isTerminal } from '../../state/simulation'
import { markGuideBarIntroSeen } from '../../state/guide-bar'
import { currentAutomaton } from '../../state/program-editor'
import { Icon } from '../icons'
import { useMediaQuery } from '../useMediaQuery'
import '../styles/guide.css'

interface Props {
  readonly level: Level
  readonly guide: LevelGuide
  readonly session: LevelSessionStoreApi
  readonly program: ProgramEditorStoreApi
  readonly simulation: SimulationStoreApi
  /** Program view shown now; rule controls exist only in the table. */
  readonly view: 'task' | 'table' | 'graph' | 'debugger'
  /** Wide screens show table and task side by side. */
  readonly wide: boolean
  /** Inside "Hilfe" (ADR-047): the steps only, the help has the heading and the close button. */
  readonly embedded?: boolean
  /** New concepts with a guide: offer "Vorführung ansehen" while the program is still empty (ADR-045). */
  readonly offerDemo?: boolean
  /** This panel shows the demo: its session is the demo's, the steps happen by themselves. */
  readonly demo?: boolean
  /**
   * Slim guide (PD-060): a slim bar instead of the card while the guide runs. The step itself,
   * its number and its buttons stand in the bubble next to the element; the bar opens the full help.
   */
  readonly bar?: GuideBarOptions
  /** The card was opened from the slim bar: a chip in its header folds it back. */
  readonly onCollapse?: () => void
}

export interface GuideBarOptions {
  /** The full help is open (as a bottom sheet on phones); the bar stays as its handle. */
  readonly expanded: boolean
  readonly onToggle: () => void
  readonly onClose: () => void
  readonly closeLabel: string
  /** Show the one-line explanation (only the first time a guide runs). */
  readonly intro: boolean
}

/** Time to read a step of the demo before it happens. */
const DEMO_STEP_MS = 2600

const RUN_HINT_TEXT = {
  watch: 'guide.run.watch',
  resume: 'guide.run.resume',
  debug: 'guide.run.debug',
  step: 'guide.run.step',
  otherWorld: 'guide.run.otherWorld',
} as const satisfies Record<RunHint, MessageKey>

const RUN_HINT_TEXT_WORDS = {
  ...RUN_HINT_TEXT,
  debug: 'guide.run.debugWord',
  otherWorld: 'guide.run.otherWord',
} as const satisfies Record<RunHint, MessageKey>

/** Where a run hint's element is on phones: the single step only in the debugger. */
function hintView(hint: RunHint, view: Props['view']): 'debugger' | 'task' | undefined {
  switch (hint) {
    case 'watch':
      return undefined
    case 'step':
      return view === 'debugger' ? undefined : 'debugger'
    case 'resume':
      return view === 'debugger' || view === 'task' ? undefined : 'task'
    case 'debug':
    case 'otherWorld':
      return view === 'task' ? undefined : 'task'
  }
}

const GO_TO = {
  table: 'guide.goTo.table',
  debugger: 'guide.goTo.debugger',
  task: 'guide.goTo.task',
} as const

interface Box {
  readonly top: number
  readonly left: number
  readonly width: number
  readonly height: number
}

const sameBox = (a: Box | undefined, b: Box | undefined): boolean =>
  a?.top === b?.top && a?.left === b?.left && a?.width === b?.width && a?.height === b?.height

function findTarget(key: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[data-guide="${CSS.escape(key)}"]`)
}

/** Width of the step text beside the element on wide screens. */
const ANCHORED_WIDTH = 360

/**
 * From this width the step text stands beside the element, not across the screen (ADR-102): on
 * tablets a bar over the whole width covered the table the learner was working in.
 */
const ANCHOR_MIN_WIDTH = '(min-width: 600px)'

/**
 * Ring over the element of the current step and the step itself next to it, never only "Hier!"
 * (owner feedback, ADR-046): on phones across the screen, on wide screens beside the element. Follows
 * scrolling and layout changes.
 */
export function GuideHighlight({
  targetKey,
  label,
  anchored = false,
  heading,
  children,
  fallback,
}: {
  readonly targetKey: string
  readonly label: string
  readonly anchored?: boolean
  /** Small line above the step, e.g. „Schritt 1 von 2“; makes the bubble readable for assistive tech. */
  readonly heading?: string
  /** Buttons of the step inside the bubble (they take clicks; the rest of the bubble does not). */
  readonly children?: ReactNode
  /** Shown in place when the element is not on the page. */
  readonly fallback?: ReactNode
}) {
  const [box, setBox] = useState<Box | undefined>(undefined)
  const roomy = useMediaQuery(ANCHOR_MIN_WIDTH)
  const beside = anchored || roomy
  // Measured before paint, so the fallback does not flash when the element is there.
  useLayoutEffect(() => {
    const update = () => {
      const el = findTarget(targetKey)
      const r = el?.getBoundingClientRect()
      const next =
        r === undefined || r.width === 0
          ? undefined
          : { top: r.top, left: r.left, width: r.width, height: r.height }
      setBox((prev) => (sameBox(prev, next) ? prev : next))
    }
    update()
    // Bring the element into view once per step, without jumping when it is already visible.
    findTarget(targetKey)?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    const timer = setInterval(update, 150)
    window.addEventListener('scroll', update, true)
    window.addEventListener('resize', update)
    return () => {
      clearInterval(timer)
      window.removeEventListener('scroll', update, true)
      window.removeEventListener('resize', update)
    }
  }, [targetKey])
  if (box === undefined) return fallback ?? null
  const rich = heading !== undefined || children !== undefined
  return (
    <div className="guide-overlay" {...(rich ? {} : { 'aria-hidden': true })}>
      <div
        className="guide-ring"
        aria-hidden="true"
        style={{ top: box.top - 6, left: box.left - 6, width: box.width + 12, height: box.height + 12 }}
      />
      {/* The step next to the element, above it or (near the top) below it. */}
      <div
        className={`guide-pointer is-text${box.top < 160 ? ' is-below' : ''}${beside ? ' is-anchored' : ''}${rich ? ' is-rich' : ''}`}
        style={{
          top: box.top < 160 ? box.top + box.height + 10 : box.top - 10,
          left: beside ? Math.max(8, Math.min(box.left, window.innerWidth - ANCHORED_WIDTH - 8)) : 8,
        }}
        {...(rich ? { role: 'group', 'aria-label': heading ?? label } : {})}
      >
        <Icon name="pointer" />
        {rich ? (
          <span className="guide-pointer-body">
            {heading !== undefined && <span className="guide-pointer-step">{heading}</span>}
            <span>{label}</span>
            {children}
          </span>
        ) : (
          <span>{label}</span>
        )}
      </div>
    </div>
  )
}

function needsTable(step: GuideStep): boolean {
  return [
    'stateName',
    'sensor',
    'addRule',
    'condition',
    'action',
    'target',
    'symbolTarget',
    'endOfWord',
  ].includes(step.target.kind)
}

export function GuidePanel(props: Props) {
  const { level, guide, session, program, simulation, view, wide } = props
  const demo = props.demo === true
  const embedded = props.embedded === true
  const demoPlaying = useDemo((s) => s.playing)
  const demoFinished = useDemo((s) => s.finished)
  const automaton = useProgramEditor(program, currentAutomaton)
  const confirmed = useLevelSession(session, (s) => s.guideConfirmed)
  const selected = useLevelSession(session, (s) => s.selectedTestCaseId)
  const worldResults = useLevelSession(session, (s) => s.worldResults)
  const ran = useSimulation(simulation, (s) => s.run !== undefined && s.run.history.length > 0)
  const phase = useSimulation(simulation, (s): GuideRunPhase => {
    const run = s.run
    if (run === undefined) return 'none'
    const status = run.snapshot.status
    if (status === 'ready' || status === 'running' || status === 'paused') return status
    return isTerminal(status) ? 'ended' : 'none'
  })
  const levelDone = useProgress((s) => statusOf(s, level.id, level.revision) === 'completed')
  const outcome = currentWorldResult(worldResults, selected, automaton, level)?.outcome
  const passed = outcome === 'pass'
  const runInfo = { ran, passed, phase, failed: outcome !== undefined && !passed, levelDone }
  const index = currentGuideStep(guide, automaton, runInfo, new Set(confirmed))
  const step = guide.steps[index]
  const rawHint = runHint(guide, index, runInfo)
  // The demo only watches its own test; it ends when every step is done.
  const hint = demo ? (rawHint === 'watch' ? rawHint : undefined) : rawHint
  const tutorial = guide.mode === 'tutorial'
  // Built a program step by step, or only read along (a run to find, questions to answer): then the
  // learner's own part is still to come, unless the level is already solved.
  const doneText =
    taskType(level) !== 'build'
      ? t(levelDone ? 'guide.allDone' : 'guide.readDone')
      : t(tutorial ? 'guide.tutorialDone' : 'guide.allDone')
  // The demo plays the guide: read the step, then it happens.
  useEffect(() => {
    if (!demo || !demoPlaying) return
    const timer = setInterval(() => {
      const current = demoStore().getState().session
      if (current === undefined) return
      if (demoTick(level, guide, current, 'normal') === 'finished') demoStore().getState().finish()
    }, DEMO_STEP_MS)
    return () => {
      clearInterval(timer)
    }
  }, [demo, demoPlaying, level, guide])
  const missingName = (n: number) => t('guide.newState', { n: n + 1 })
  // Rule controls exist only in the table; the single step only in the debugger.
  const elsewhere =
    step === undefined
      ? undefined
      : needsTable(step) && view !== 'table' && !(wide && view === 'task')
        ? 'table'
        : step.target.kind === 'addState' && !wide && view !== 'table' && view !== 'graph'
          ? 'table'
          : (step.target.kind === 'step' || step.target.kind === 'runTable') && !wide && view !== 'debugger'
            ? 'debugger'
            : step.target.kind === 'testWorld' && !wide && view !== 'task'
              ? 'task'
              : undefined
  const goTo = (target: 'table' | 'debugger' | 'task') => {
    navigationStore().getState().navigate({ area: 'level', levelId: level.id, view: target })
  }
  const startDemo = () => {
    watchDemo(level.id)
  }

  const hintTexts = level.acceptor === undefined ? RUN_HINT_TEXT : RUN_HINT_TEXT_WORDS
  const text =
    hint !== undefined
      ? t(hintTexts[hint])
      : step === undefined
        ? undefined
        : guideText(step.text, automaton, missingName)
  const where = hint === undefined ? elsewhere : wide ? undefined : hintView(hint, view)
  const demoDone = demo && (step === undefined || demoFinished)
  // Every step done: the page shows the end below the world at once (DemoDone, ADR-102).
  useEffect(() => {
    if (demoDone) demoStore().getState().finish()
  }, [demoDone])
  // Where the learner watched the demo's test: the world is on screen unless a phone shows another view.
  const stageVisible = wide || view === 'task'
  const offer = !demo && props.offerDemo === true && automaton.transitions.length === 0
  const demoInHeader = !demo && !offer && props.offerDemo === true
  // Guide levels can be tried alone (tester feedback, ADR-102); "Hilfe" shows the card again.
  const hideable = tutorial && !demo && !embedded
  const targetKey =
    hint !== undefined
      ? RUN_HINT_TARGETS[hint]
      : step === undefined || step.target.kind === 'none'
        ? undefined
        : guideTargetKey(step.target)
  const bar = demo || embedded ? undefined : props.bar
  // The one-line explanation is shown once; the next guide starts without it.
  const barIntro = bar !== undefined && !bar.expanded && bar.intro
  useEffect(() => {
    if (barIntro) markGuideBarIntroSeen()
  }, [barIntro])
  const confirmStep = hint === undefined && step?.done.type === 'confirm'
  const stepButtons =
    where !== undefined || confirmStep ? (
      <span className="guide-step-actions">
        {where !== undefined && (
          <button
            type="button"
            className="button"
            onClick={() => {
              goTo(where)
            }}
          >
            <Icon name="arrowRight" />
            <span>{t(GO_TO[where])}</span>
          </button>
        )}
        {confirmStep && (
          <button
            type="button"
            className="button primary"
            onClick={() => {
              session.getState().confirmGuideStep(index)
            }}
          >
            {t('guide.next')}
          </button>
        )}
      </span>
    ) : undefined

  if (bar !== undefined) {
    const progress =
      step === undefined ? undefined : t('guide.progress', { n: index + 1, total: guide.steps.length })
    // The step without its element on the page (another view on phones, or no element): in the bar.
    const inline = (
      <div className="guide-bar-step">
        {progress !== undefined && <p className="guide-progress">{progress}</p>}
        <p className="guide-text">{text}</p>
        {stepButtons}
      </div>
    )
    return (
      <div
        className={`guide-bar${bar.expanded ? ' is-expanded' : ''}`}
        role="region"
        aria-label={t('levelHelp.heading')}
      >
        <div className="guide-bar-row">
          <button type="button" className="guide-chip" aria-expanded={bar.expanded} onClick={bar.onToggle}>
            <Icon name="help" />
            <span>{t('levelHelp.button')}</span>
            <span className="guide-chip-caret" aria-hidden="true">
              {bar.expanded ? '▴' : '▾'}
            </span>
          </button>
          <span className="guide-bar-end">
            {props.offerDemo === true && (
              <button type="button" className="tool-button" onClick={startDemo}>
                <Icon name="play" />
                <span>{t('demo.watchShort')}</span>
              </button>
            )}
            <button
              type="button"
              className="mini-button"
              aria-label={bar.closeLabel}
              title={bar.closeLabel}
              onClick={bar.onClose}
            >
              <Icon name="close" />
            </button>
          </span>
        </div>
        {!bar.expanded && (
          <>
            {barIntro && <p className="guide-bar-intro">{t('guide.barIntro')}</p>}
            {/* One announcement per step; the bubble and the bar show it on screen. */}
            <p className="visually-hidden" role="status" aria-live="polite">
              {text ?? doneText}
            </p>
            {text === undefined ? (
              <p className="guide-done">
                <Icon name="check" /> {doneText}
              </p>
            ) : targetKey !== undefined && where === undefined ? (
              <GuideHighlight
                key={`${String(index)}-${hint ?? ''}-${view}`}
                targetKey={targetKey}
                label={text}
                anchored={wide}
                {...(progress === undefined ? {} : { heading: progress })}
                fallback={inline}
              >
                {stepButtons}
              </GuideHighlight>
            ) : (
              inline
            )}
          </>
        )}
      </div>
    )
  }

  const body = (
    <>
      <DemoNavigation demo={demo} where={where} levelId={level.id} />
      {!embedded && (
        <header className="guide-header">
          <h2 id="guide-heading">{demo ? t('demo.heading') : t('guide.tutorialHeading')}</h2>
          {demo && !demoDone && (
            <span className="guide-header-actions">
              <button
                type="button"
                className="tool-button"
                onClick={() => {
                  demoStore().getState().setPlaying(!demoPlaying)
                }}
              >
                <Icon name={demoPlaying ? 'pause' : 'play'} />
                <span>{demoPlaying ? t('demo.pause') : t('demo.resume')}</span>
              </button>
              <button
                type="button"
                className="tool-button"
                onClick={() => {
                  demoStore().getState().stop()
                }}
              >
                <Icon name="close" />
                <span>{t('demo.stop')}</span>
              </button>
            </span>
          )}
          {(demoInHeader || hideable || props.onCollapse !== undefined) && (
            <span className="guide-header-actions">
              {props.onCollapse !== undefined && <CollapseChip onCollapse={props.onCollapse} />}
              {demoInHeader && (
                <button type="button" className="tool-button" onClick={startDemo}>
                  <Icon name="play" />
                  <span>{t('demo.watchShort')}</span>
                </button>
              )}
              {hideable && (
                <button
                  type="button"
                  className="tool-button"
                  onClick={() => {
                    session.getState().hideGuide()
                  }}
                >
                  <Icon name="close" />
                  <span>{t('guide.hide')}</span>
                </button>
              )}
            </span>
          )}
        </header>
      )}
      {embedded && !offer && props.offerDemo === true && (
        <p className="guide-demo-link">
          <button type="button" className="tool-button" onClick={startDemo}>
            <Icon name="play" />
            <span>{t('demo.watchShort')}</span>
          </button>
        </p>
      )}
      {demo && !demoDone && <p className="guide-demo-note">{t('demo.note')}</p>}
      {offer && (
        <div className="guide-offer">
          <p>{t('demo.offer')}</p>
          <button type="button" className="button primary" onClick={startDemo}>
            <Icon name="play" />
            <span>{t('demo.watch')}</span>
          </button>
        </div>
      )}
      {demoDone && stageVisible ? (
        // The way on is below the world, where the learner watched (DemoDone).
        <p className="guide-done" role="status">
          <Icon name="check" /> {t('demo.doneShort')}
        </p>
      ) : demoDone ? (
        <div className="guide-done-demo" role="status">
          <p className="guide-done">
            <Icon name="check" /> {t('demo.done')}
          </p>
          <button
            type="button"
            className="button primary"
            onClick={() => {
              demoStore().getState().stop()
            }}
          >
            {t('demo.yourTurn')}
          </button>
        </div>
      ) : text === undefined ? (
        <p className="guide-done" role="status">
          <Icon name="check" /> {doneText}
        </p>
      ) : (
        <>
          {tutorial && step !== undefined && (
            <p className="guide-progress">
              {t('guide.progress', { n: index + 1, total: guide.steps.length })}
            </p>
          )}
          <ol className="guide-dots" aria-hidden="true">
            {guide.steps.map((_, i) => (
              <li key={i} className={i < index ? 'is-done' : i === index ? 'is-current' : ''} />
            ))}
          </ol>
          <p className="guide-text" role="status" aria-live="polite">
            {text}
          </p>
          {where !== undefined && !demo && (
            <button
              type="button"
              className="button"
              onClick={() => {
                goTo(where)
              }}
            >
              <Icon name="arrowRight" />
              <span>{t(GO_TO[where])}</span>
            </button>
          )}
          {!demo && hint === undefined && step?.done.type === 'confirm' && (
            <button
              type="button"
              className="button primary"
              onClick={() => {
                session.getState().confirmGuideStep(index)
              }}
            >
              {t('guide.next')}
            </button>
          )}
          {targetKey !== undefined && where === undefined && (
            <GuideHighlight
              key={`${String(index)}-${hint ?? ''}-${view}`}
              targetKey={targetKey}
              label={text}
              anchored={wide}
            />
          )}
        </>
      )}
    </>
  )
  if (embedded) return <div className="guide-steps">{body}</div>
  return (
    <section
      className={`guide-panel${tutorial ? ' is-tutorial' : ''}${demo ? ' is-demo' : ''}`}
      aria-labelledby="guide-heading"
    >
      {body}
    </section>
  )
}

/** Folds the full help back into the slim bar (PD-060). */
export function CollapseChip({ onCollapse }: { readonly onCollapse: () => void }) {
  return (
    <button type="button" className="guide-chip" aria-expanded="true" onClick={onCollapse}>
      <span>{t('guide.collapse')}</span>
      <span className="guide-chip-caret" aria-hidden="true">
        ▴
      </span>
    </button>
  )
}

/** Phones show one view at a time: the demo goes to the view of its next step by itself. */
function DemoNavigation({
  demo,
  where,
  levelId,
}: {
  readonly demo: boolean
  readonly where: 'table' | 'debugger' | 'task' | undefined
  readonly levelId: string
}) {
  useEffect(() => {
    if (demo && where !== undefined)
      navigationStore().getState().navigate({ area: 'level', levelId, view: where })
  }, [demo, where, levelId])
  return null
}
