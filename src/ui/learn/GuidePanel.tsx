// Step-by-step guide (PD-013, ADR-041, ADR-043). "Anleitung" levels show the current step all the
// time; the first levels after them show it on "Was muss ich jetzt tun?". A ring and a "Hier!"
// pointer lie over the element to use; they are drawn above the page and never change the controls.
// While testing, the guide follows the run (watch, resume, debug step by step, test all worlds). In
// the first program level it opens by itself once and explains how it works (the introduction).
import { useEffect, useState } from 'react'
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
import type { Level } from '../../core/types'
import { t, type MessageKey } from '../../i18n'
import {
  navigationStore,
  onboarding,
  useLevelSession,
  useProgramEditor,
  useProgress,
  useSimulation,
  type LevelSessionStoreApi,
  type ProgramEditorStoreApi,
  type SimulationStoreApi,
} from '../../state/hooks'
import { currentWorldResult } from '../../state/level-session'
import { statusOf } from '../../state/progress'
import { isTerminal } from '../../state/simulation'
import { currentAutomaton } from '../../state/program-editor'
import { Icon } from '../icons'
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
  /** The introduction (PD-009, ADR-043): open at once and explain how the help works. */
  readonly introduce?: boolean
}

const RUN_HINT_TEXT = {
  watch: 'guide.run.watch',
  resume: 'guide.run.resume',
  debug: 'guide.run.debug',
  step: 'guide.run.step',
  testAll: 'guide.run.testAll',
} as const satisfies Record<RunHint, MessageKey>

const RUN_HINT_TEXT_WORDS = {
  ...RUN_HINT_TEXT,
  debug: 'guide.run.debugWord',
  testAll: 'guide.run.testAllWords',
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
    case 'testAll':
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

/** Ring and pointer over the element of the current step; follows scrolling and layout changes. */
function GuideHighlight({ targetKey, label }: { readonly targetKey: string; readonly label?: string }) {
  const [box, setBox] = useState<Box | undefined>(undefined)
  useEffect(() => {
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
  if (box === undefined) return null
  return (
    <div className="guide-overlay" aria-hidden="true">
      <div
        className="guide-ring"
        style={{ top: box.top - 6, left: box.left - 6, width: box.width + 12, height: box.height + 12 }}
      />
      {label === undefined ? (
        <div
          className="guide-pointer"
          style={{ top: Math.max(4, box.top - 40), left: Math.max(4, box.left) }}
        >
          <Icon name="pointer" />
          {t('guide.here')}
        </div>
      ) : (
        // Phones: the step itself next to the element, above it or (near the top) below it.
        <div
          className={`guide-pointer is-text${box.top < 160 ? ' is-below' : ''}`}
          style={{ top: box.top < 160 ? box.top + box.height + 10 : box.top - 10, left: 8 }}
        >
          <Icon name="pointer" />
          <span>{label}</span>
        </div>
      )}
    </div>
  )
}

function needsTable(step: GuideStep): boolean {
  return ['stateName', 'sensor', 'addRule', 'condition', 'action', 'target'].includes(step.target.kind)
}

export function GuidePanel({ level, guide, session, program, simulation, view, wide, introduce }: Props) {
  const automaton = useProgramEditor(program, currentAutomaton)
  const confirmed = useLevelSession(session, (s) => s.guideConfirmed)
  const open = useLevelSession(session, (s) => s.guideOpen)
  const selected = useLevelSession(session, (s) => s.selectedTestCaseId)
  const worldResults = useLevelSession(session, (s) => s.worldResults)
  const ran = useSimulation(
    simulation,
    (s) => s.run !== undefined && !s.run.stale && s.run.history.length > 0,
  )
  // A stale run belongs to an older program: for the guide there is no run then.
  const phase = useSimulation(simulation, (s): GuideRunPhase => {
    const run = s.run
    if (run === undefined || run.stale) return 'none'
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
  const hint = runHint(guide, index, runInfo)
  const tutorial = guide.mode === 'tutorial'
  const shown = tutorial || open || introduce === true
  // The introduction ends with the level: the help stays open in this visit, but not the next.
  useEffect(() => {
    if (introduce === true && levelDone) {
      session.getState().setGuideOpen(true)
      onboarding().getState().finish()
    }
  }, [introduce, levelDone, session])
  const missingName = (n: number) => t('guide.newState', { n: n + 1 })
  // Rule controls exist only in the table; the single step only in the debugger.
  const elsewhere =
    step === undefined
      ? undefined
      : needsTable(step) && view !== 'table' && !(wide && view === 'task')
        ? 'table'
        : step.target.kind === 'addState' && !wide && view !== 'table' && view !== 'graph'
          ? 'table'
          : step.target.kind === 'step' && !wide && view !== 'debugger'
            ? 'debugger'
            : step.target.kind === 'testWorld' && !wide && view !== 'task'
              ? 'task'
              : undefined
  const goTo = (target: 'table' | 'debugger' | 'task') => {
    navigationStore().getState().navigate({ area: 'level', levelId: level.id, view: target })
  }

  if (!shown) {
    return (
      <div className="guide-request">
        <button
          type="button"
          className="button guide-button"
          aria-describedby={`guide-request-${level.id}`}
          onClick={() => {
            session.getState().setGuideOpen(true)
          }}
        >
          <Icon name="help" />
          <span>{t('guide.whatNow')}</span>
        </button>
        <span className="muted" id={`guide-request-${level.id}`}>
          {t('guide.requestHint')}
        </span>
      </div>
    )
  }

  const hintTexts = level.acceptor === undefined ? RUN_HINT_TEXT : RUN_HINT_TEXT_WORDS
  const text =
    hint !== undefined
      ? t(hintTexts[hint])
      : step === undefined
        ? undefined
        : guideText(step.text, automaton, missingName)
  const where = hint === undefined ? elsewhere : wide ? undefined : hintView(hint, view)
  const targetKey =
    hint !== undefined
      ? RUN_HINT_TARGETS[hint]
      : step === undefined || step.target.kind === 'none'
        ? undefined
        : guideTargetKey(step.target)

  return (
    <section className={`guide-panel${tutorial ? ' is-tutorial' : ''}`} aria-labelledby="guide-heading">
      <header className="guide-header">
        <h2 id="guide-heading">{tutorial ? t('guide.tutorialHeading') : t('guide.whatNow')}</h2>
        {!tutorial && (
          <button
            type="button"
            className="mini-button"
            aria-label={t('guide.close')}
            title={t('guide.close')}
            onClick={() => {
              session.getState().setGuideOpen(false)
              if (introduce === true) onboarding().getState().finish()
            }}
          >
            <Icon name="close" />
          </button>
        )}
      </header>
      {introduce === true && (
        <div className="guide-intro">
          <p>{t('guide.intro')}</p>
          <p>{t('guide.introClose')}</p>
        </div>
      )}
      {text === undefined ? (
        <p className="guide-done" role="status">
          <Icon name="check" /> {tutorial ? t('guide.tutorialDone') : t('guide.allDone')}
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
          {hint === undefined && step?.done.type === 'confirm' && (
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
              {...(wide ? {} : { label: text })}
            />
          )}
        </>
      )}
    </section>
  )
}
