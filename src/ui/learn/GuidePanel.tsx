// Step-by-step guide (PD-013, ADR-041). "Anleitung" levels show the current step all the time;
// the first levels after them show it on "Was muss ich jetzt tun?". A ring and a "Hier!" pointer
// lie over the element to use; they are drawn above the page and never change the controls.
import { useEffect, useState } from 'react'
import {
  currentGuideStep,
  guideTargetKey,
  guideText,
  type GuideStep,
  type LevelGuide,
} from '../../core/guide'
import type { Level } from '../../core/types'
import { t } from '../../i18n'
import {
  navigationStore,
  useLevelSession,
  useProgramEditor,
  useSimulation,
  type LevelSessionStoreApi,
  type ProgramEditorStoreApi,
  type SimulationStoreApi,
} from '../../state/hooks'
import { currentWorldResult } from '../../state/level-session'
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

export function GuidePanel({ level, guide, session, program, simulation, view, wide }: Props) {
  const automaton = useProgramEditor(program, currentAutomaton)
  const confirmed = useLevelSession(session, (s) => s.guideConfirmed)
  const open = useLevelSession(session, (s) => s.guideOpen)
  const selected = useLevelSession(session, (s) => s.selectedTestCaseId)
  const worldResults = useLevelSession(session, (s) => s.worldResults)
  const ran = useSimulation(
    simulation,
    (s) => s.run !== undefined && !s.run.stale && s.run.history.length > 0,
  )
  const passed = currentWorldResult(worldResults, selected, automaton, level)?.outcome === 'pass'
  const index = currentGuideStep(guide, automaton, { ran, passed }, new Set(confirmed))
  const step = guide.steps[index]
  const tutorial = guide.mode === 'tutorial'
  const shown = tutorial || open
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
          onClick={() => {
            session.getState().setGuideOpen(true)
          }}
        >
          <Icon name="help" />
          <span>{t('guide.whatNow')}</span>
        </button>
      </div>
    )
  }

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
            }}
          >
            <Icon name="close" />
          </button>
        )}
      </header>
      {step === undefined ? (
        <p className="guide-done" role="status">
          <Icon name="check" /> {tutorial ? t('guide.tutorialDone') : t('guide.allDone')}
        </p>
      ) : (
        <>
          {tutorial && (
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
            {guideText(step.text, automaton, missingName)}
          </p>
          {elsewhere !== undefined && (
            <button
              type="button"
              className="button"
              onClick={() => {
                goTo(elsewhere)
              }}
            >
              <Icon name="arrowRight" />
              <span>{t(GO_TO[elsewhere])}</span>
            </button>
          )}
          {step.done.type === 'confirm' && (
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
          {step.target.kind !== 'none' && elsewhere === undefined && (
            <GuideHighlight
              key={`${String(index)}-${view}`}
              targetKey={guideTargetKey(step.target)}
              {...(wide ? {} : { label: guideText(step.text, automaton, missingName) })}
            />
          )}
        </>
      )}
    </section>
  )
}
