// "Einführung" (owner feedback 26.11.2026, PD-016, ADR-046): a page of its own before a level with
// new concepts or controls. A little theory in a reading column, examples with the real editor to
// try ("Probier es aus"), then the puzzle – or first the demo, where the level has a guide.
import { useEffect, useRef, useState, type RefObject } from 'react'
import { lessonTaskDone, type LessonExample, type LessonSection, type LessonView } from '../../core/lesson'
import { t, type MessageKey } from '../../i18n'
import {
  levelSession,
  navigationStore,
  useLevelLibrary,
  useMotion,
  useProgramEditor,
  useProgress,
  watchDemo,
} from '../../state/hooks'
import { LEARN_PATH, pathEntry } from '../../state/learn-path'
import { FEATURES } from '../features'
import {
  createLessonExample,
  lessonDone,
  lessonFor,
  lessonMissions,
  markLessonSeen,
} from '../../state/lessons'
import { statusOf, type ProgressStatus } from '../../state/progress'
import { findLevel } from '../../state/level-library'
import { formatRoute } from '../../state/navigation'
import { currentAutomaton } from '../../state/program-editor'
import { usePandaSprite } from '../panda-sprite'
import { Icon } from '../icons'
import { ProgramPane } from '../program/ProgramPane'
import { SimulationWorldPane } from '../simulation/SimulationWorldPane'
import { useMediaQuery } from '../useMediaQuery'
import { ConceptList } from './ConceptList'
import { Figure, Play } from './LessonFigures'
import { AcceptorNews } from './AcceptorNews'
import '../styles/sandbox.css'
import '../styles/levels.css'
import '../styles/lesson.css'

const STATUS_LABELS = {
  notStarted: 'learn.status.notStarted',
  inProgress: 'learn.status.inProgress',
  completed: 'learn.status.completed',
} as const satisfies Record<ProgressStatus, MessageKey>

/** The levels this introduction leads to and how far the learner got (ADR-048). */
function Missions({ levelId }: { readonly levelId: string }) {
  const levels = useLevelLibrary((s) => s.builtIn)
  const progress = useProgress((s) => s)
  const status = (id: string): ProgressStatus => {
    const level = levels.find((l) => l.id === id)
    return level === undefined ? 'notStarted' : statusOf(progress, id, level.revision)
  }
  const done = lessonDone(levelId, (id) => status(id) === 'completed')
  return (
    <section className={`lesson-missions${done ? ' is-done' : ''}`} aria-labelledby="lesson-missions-heading">
      <h2 id="lesson-missions-heading">{t('lesson.missions')}</h2>
      <ul>
        {lessonMissions(levelId).map((m) => {
          const level = levels.find((l) => l.id === m.levelId)
          if (level === undefined) return null
          const s = status(m.levelId)
          return (
            <li key={m.levelId} className={`lesson-mission status-${s}`}>
              <span className="lesson-mission-mark" aria-hidden="true">
                {s === 'completed' ? (
                  <Icon name="check" />
                ) : m.optional === true ? (
                  <Icon name="puzzle" />
                ) : null}
              </span>
              <a href={formatRoute({ area: 'level', levelId: m.levelId, view: 'task' })}>
                {level.metadata.title}
              </a>
              {m.optional === true && <span className="station-badge">{t('learn.optionalBadge')}</span>}
              <span className={`progress-status status-${s}`}>{t(STATUS_LABELS[s])}</span>
            </li>
          )
        })}
      </ul>
      {done && <p className="lesson-missions-done">{t('lesson.missionsDone')}</p>}
    </section>
  )
}

const VIEW_LABELS = {
  table: 'sandbox.view.table',
  graph: 'sandbox.view.graph',
} as const satisfies Record<LessonView, MessageKey>

/**
 * True while the element is on screen: examples only play where someone can watch them.
 * Without IntersectionObserver (older browsers, tests) they count as visible.
 */
function useOnScreen(ref: RefObject<HTMLElement | null>): boolean {
  const [visible, setVisible] = useState(typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    const element = ref.current
    if (element === null || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver((entries) => {
      setVisible(entries.some((e) => e.isIntersecting))
    })
    observer.observe(element)
    return () => {
      observer.disconnect()
    }
  }, [ref])
  return visible
}

/**
 * An example of an introduction (tester feedback 2026-11-27, #10; ADR-113): the panda plays the
 * program slowly and over and over in a small garden, and the table marks the rule in use. „Selbst
 * ausprobieren“ makes it editable; every change plays at once. With „Bewegung reduzieren“ it waits
 * for „Abspielen“. Nothing is saved.
 */
function Example({
  example,
  task,
  levelId,
  heading,
  label,
}: {
  readonly example: LessonExample
  readonly task: LessonSection['task']
  readonly levelId: string
  readonly heading: string
  readonly label: string
}) {
  const [stores] = useState(() => createLessonExample(example, levelId))
  const [view, setView] = useState<LessonView>(example.views[0] ?? 'table')
  const reduceMotion = useMotion((s) => s.reduceMotion)
  const systemReduced = useMediaQuery('(prefers-reduced-motion: reduce)')
  const [paused, setPaused] = useState(reduceMotion || systemReduced)
  const [editing, setEditing] = useState(false)
  // An example with table and graph shows the switch by itself (tester feedback on L49): after each
  // run the next view is pressed, until the learner picks a view or edits the example.
  const [switching, setSwitching] = useState(example.views.length > 1)
  const autoSwitch = switching && !editing
  const switchingRef = useRef(autoSwitch)
  useEffect(() => {
    switchingRef.current = autoSwitch
  }, [autoSwitch])
  const figureRef = useRef<HTMLElement>(null)
  const onScreen = useOnScreen(figureRef)
  const automaton = useProgramEditor(stores.program, currentAutomaton)
  const playing = !paused && onScreen
  useEffect(() => {
    if (!playing) return undefined
    return stores.loop(() => {
      if (!switchingRef.current) return
      setView((v) => example.views[(example.views.indexOf(v) + 1) % example.views.length] ?? v)
    })
  }, [playing, stores, example.views])
  const done = task !== undefined && lessonTaskDone(task.done, automaton, example.automaton, view)
  return (
    <>
      <figure className="lesson-example lesson-demo" ref={figureRef}>
        <figcaption>
          <span className="lesson-example-label">
            <Icon name="play" />
            {t('lesson.example')}
          </span>
          {example.views.length > 1 && (
            <span className="lesson-views" role="group" aria-label={t('lesson.views')}>
              {example.views.map((v) => (
                <button
                  key={v}
                  type="button"
                  className={`tool-button${autoSwitch && view === v ? ' is-demo-press' : ''}`}
                  aria-pressed={view === v}
                  onClick={() => {
                    setSwitching(false)
                    setView(v)
                  }}
                >
                  {t(VIEW_LABELS[v])}
                </button>
              ))}
            </span>
          )}
          <button
            type="button"
            className="tool-button"
            aria-pressed={!paused}
            onClick={() => {
              setPaused(!paused)
            }}
          >
            <Icon name={paused ? 'play' : 'pause'} />
            <span>{t(paused ? 'lesson.examplePlay' : 'lesson.examplePause')}</span>
          </button>
          {editing ? (
            <button
              type="button"
              className="tool-button lesson-reset"
              onClick={() => {
                stores.reset()
                setView(example.views[0] ?? 'table')
              }}
            >
              <Icon name="undo" />
              <span>{t('lesson.resetExample')}</span>
            </button>
          ) : (
            <button
              type="button"
              className="tool-button lesson-try"
              onClick={() => {
                stores.tryIt()
                setEditing(true)
                // Now the learner switches: the example starts again in its first view.
                setView(example.views[0] ?? 'table')
              }}
            >
              <Icon name="pencil" />
              <span>{t('lesson.tryIt')}</span>
            </button>
          )}
        </figcaption>
        <div className="lesson-example-body lesson-demo-body" role="region" aria-label={label}>
          <SimulationWorldPane
            simulation={stores.simulation}
            baseWorld={example.world}
            heading={t('lesson.exampleGarden', { heading })}
            compact
          />
          <ProgramPane store={stores.program} simulation={stores.simulation} view={view} example />
        </div>
      </figure>
      {editing && task !== undefined && (
        <div className={`lesson-task${done ? ' is-done' : ''}`}>
          <p>
            <strong>{t('lesson.task')}</strong> {task.text}
          </p>
          <p className="lesson-task-status" role="status">
            {done && (
              <>
                <Icon name="check" /> {t('lesson.taskDone')}
              </>
            )}
          </p>
        </div>
      )}
    </>
  )
}

function Section({
  section,
  index,
  levelId,
}: {
  readonly section: LessonSection
  readonly index: number
  readonly levelId: string
}) {
  const id = `lesson-section-${String(index)}`
  const terms = section.terms ?? []
  const more = section.more ?? []
  return (
    <section className="lesson-section" aria-labelledby={id}>
      <h2 id={id}>
        <span className="lesson-number" aria-hidden="true">
          {index + 1}
        </span>
        {section.heading}
      </h2>
      {section.paragraphs.map((p) => (
        <p key={p}>{p}</p>
      ))}
      {/* Only the core is always shown (tester feedback 2026-11-27, #11): terms and further
          explanation wait behind „Mehr lesen“. */}
      {(terms.length > 0 || more.length > 0) && (
        <details className="lesson-more">
          <summary>{t('lesson.more')}</summary>
          {terms.length > 0 && (
            <div className="lesson-terms">
              <ConceptList ids={terms} />
            </div>
          )}
          {more.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </details>
      )}
      {section.figure !== undefined && <Figure figure={section.figure} />}
      {section.play !== undefined && (
        <Play
          play={section.play}
          task={section.task}
          label={t('lesson.playRegion', { heading: section.heading })}
        />
      )}
      {section.example !== undefined && (
        <Example
          example={section.example}
          task={section.task}
          levelId={levelId}
          heading={section.heading}
          label={t('lesson.exampleLabel', { heading: section.heading })}
        />
      )}
    </section>
  )
}

export function LessonPage({ levelId }: { readonly levelId: string }) {
  const pandaSprite = usePandaSprite()
  const level = useLevelLibrary((s) => findLevel(s, levelId)?.level)
  const lesson = lessonFor(levelId)
  // Seen once opened: the next visit of the level opens the puzzle directly.
  useEffect(() => {
    if (lesson !== undefined) markLessonSeen(levelId)
  }, [levelId, lesson])
  const levelRoute = formatRoute({ area: 'level', levelId, view: 'task' })
  if (level === undefined || lesson === undefined) {
    return (
      <main className="levels-page" id="main">
        <h1>{t('lesson.heading')}</h1>
        <p className="notice" role="status">
          {t('lesson.none')}{' '}
          <a href={level === undefined ? formatRoute({ area: 'learn' }) : levelRoute}>
            {level === undefined ? t('learn.backToList') : t('lesson.toLevel')}
          </a>
        </p>
      </main>
    )
  }
  const entry = pathEntry(levelId)
  const chapter = LEARN_PATH.find((c) => c.id === entry?.chapterId)
  const toLevel = () => {
    navigationStore().getState().navigate({ area: 'level', levelId, view: 'task' })
  }
  const startDemo = () => {
    watchDemo(levelId)
    toLevel()
  }
  // "Schritt für Schritt": the level opens with "Ich komme gar nicht weiter" (ADR-047).
  const startGuided = () => {
    levelSession(levelId).session.getState().askHelp('stuck')
    toLevel()
  }
  const tutorial = level.guide?.mode === 'tutorial'
  // Guide levels can be tried alone too (tester feedback, ADR-102): the level then opens with its
  // step-by-step card hidden; „Los geht's mit der Anleitung“ brings it back if it was hidden.
  const setGuideHidden = (hidden: boolean) => {
    const session = levelSession(levelId).session.getState()
    if (hidden) session.hideGuide()
    else session.showGuide()
  }
  return (
    <main className="lesson-page" id="main">
      <p className="muted lesson-back">
        <a href={formatRoute({ area: 'learn' })}>{t('learn.backToList')}</a>
      </p>
      <header className="lesson-hero">
        <div>
          {/* What kind of page this is, named the same way as on the path map (ADR-102). */}
          <p className="page-kind is-lesson">
            <span className="page-kind-chip">
              <Icon name="book" />
              {t('learn.kind.lesson')}
            </span>
            <span className="page-kind-text">{t('learn.kind.lessonText')}</span>
          </p>
          <p className="lesson-eyebrow">
            {entry?.number === undefined
              ? t('lesson.eyebrowOptional')
              : entry.pathNumber > 1
                ? t('lesson.eyebrowInPath', { n: entry.number, path: entry.pathNumber })
                : t('lesson.eyebrow', { n: entry.number })}
            {chapter !== undefined && ` · ${chapter.title}`}
          </p>
          <h1>{lesson.title}</h1>
          {lesson.lead !== undefined && <p className="lesson-lead">{lesson.lead}</p>}
        </div>
        <img src={pandaSprite('panda-south-happy')} alt="" width="96" height="96" />
      </header>
      {lesson.terms.length > 0 && (
        <section className="lesson-section" aria-labelledby="lesson-terms-heading">
          <h2 id="lesson-terms-heading">
            <Icon name="book" />
            {t('lesson.termsHeading')}
          </h2>
          <div className="lesson-terms">
            <ConceptList ids={lesson.terms} />
          </div>
        </section>
      )}
      {lesson.acceptorNews && (
        <div className="lesson-section">
          <AcceptorNews level={level} inLesson />
        </div>
      )}
      {lesson.sections.map((section, i) => (
        <Section key={section.heading} section={section} index={i} levelId={levelId} />
      ))}
      {/* Three ways into the level (owner feedback, ADR-047): watch, step by step, alone. Watching and
          the guide are optional, so trying alone is always offered (tester feedback, ADR-102). */}
      <footer className="lesson-actions" aria-labelledby="lesson-ready">
        <h2 id="lesson-ready">{t('lesson.ready')}</h2>
        <div className="lesson-action-buttons">
          {FEATURES.guideDemo && level.guide !== undefined && (
            <button type="button" className="button lesson-choice" onClick={startDemo}>
              <Icon name="play" />
              <span>{t('lesson.exit.demo')}</span>
            </button>
          )}
          {tutorial ? (
            <a
              className="button primary lesson-choice"
              href={levelRoute}
              onClick={() => {
                setGuideHidden(false)
              }}
            >
              <Icon name="stepForward" />
              <span>{t('lesson.exit.tutorial')}</span>
            </a>
          ) : (
            level.guide !== undefined && (
              <button type="button" className="button lesson-choice" onClick={startGuided}>
                <Icon name="stepForward" />
                <span>{t('lesson.exit.guide')}</span>
              </button>
            )
          )}
          <a
            className={`button lesson-choice${tutorial ? '' : ' primary'}`}
            href={levelRoute}
            onClick={() => {
              if (tutorial) setGuideHidden(true)
            }}
          >
            <Icon name="arrowRight" />
            <span>{t('lesson.exit.self')}</span>
          </a>
        </div>
        {level.guide !== undefined && (
          <p className="lesson-optional-note">
            {FEATURES.guideDemo
              ? t(tutorial ? 'lesson.optionalNoteTutorial' : 'lesson.optionalNote')
              : t(tutorial ? 'lesson.optionalNoteTutorialNoDemo' : 'lesson.optionalNoteNoDemo')}
          </p>
        )}
        <p className="lesson-help-note">
          <Icon name="help" />
          <span>{t('lesson.helpNote')}</span>
        </p>
      </footer>
      <Missions levelId={levelId} />
    </main>
  )
}
