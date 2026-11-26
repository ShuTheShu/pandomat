// "Einführung" (owner feedback 26.11.2026, PD-016, ADR-046): a page of its own before a level with
// new concepts or controls. A little theory in a reading column, examples with the real editor to
// try ("Probier es aus"), then the puzzle – or first the demo, where the level has a guide.
import { useEffect, useState } from 'react'
import { lessonTaskDone, type LessonExample, type LessonSection, type LessonView } from '../../core/lesson'
import { t, type MessageKey } from '../../i18n'
import { demo, levelSession, navigationStore, useLevelLibrary, useProgramEditor } from '../../state/hooks'
import { LEARN_PATH, pathEntry } from '../../state/learn-path'
import { createLessonExample, lessonFor, markLessonSeen } from '../../state/lessons'
import { findLevel } from '../../state/level-library'
import { formatRoute } from '../../state/navigation'
import { currentAutomaton } from '../../state/program-editor'
import { SPRITE_URLS } from '../../render/sprite-urls'
import { Icon } from '../icons'
import { ProgramPane } from '../program/ProgramPane'
import { ConceptList } from './ConceptList'
import { StageIntro } from './StageIntro'
import '../styles/sandbox.css'
import '../styles/levels.css'
import '../styles/lesson.css'

const VIEW_LABELS = {
  table: 'sandbox.view.table',
  graph: 'sandbox.view.graph',
} as const satisfies Record<LessonView, MessageKey>

/** An example program with the real editor: everything can be tried, nothing is saved. */
function Example({
  example,
  task,
  levelId,
  label,
}: {
  readonly example: LessonExample
  readonly task: LessonSection['task']
  readonly levelId: string
  readonly label: string
}) {
  const [stores] = useState(() => createLessonExample(example, levelId))
  const [view, setView] = useState<LessonView>(example.views[0] ?? 'table')
  const automaton = useProgramEditor(stores.program, currentAutomaton)
  const done = task !== undefined && lessonTaskDone(task.done, automaton, example.automaton, view)
  return (
    <>
      <figure className="lesson-example">
        <figcaption>
          <span className="lesson-example-label">
            <Icon name="puzzle" />
            {t('lesson.example')}
          </span>
          {example.views.length > 1 && (
            <span className="lesson-views" role="group" aria-label={t('lesson.views')}>
              {example.views.map((v) => (
                <button
                  key={v}
                  type="button"
                  className="tool-button"
                  aria-pressed={view === v}
                  onClick={() => {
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
            className="tool-button lesson-reset"
            onClick={() => {
              stores.reset()
              setView(example.views[0] ?? 'table')
            }}
          >
            <Icon name="undo" />
            <span>{t('lesson.resetExample')}</span>
          </button>
        </figcaption>
        <div className="lesson-example-body" role="region" aria-label={label}>
          <ProgramPane store={stores.program} simulation={stores.simulation} view={view} example />
        </div>
      </figure>
      {task !== undefined && (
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
  return (
    <section className="lesson-section" aria-labelledby={id}>
      <h2 id={id}>
        <span className="lesson-number" aria-hidden="true">
          {index + 1}
        </span>
        {section.heading}
      </h2>
      {section.terms !== undefined && section.terms.length > 0 && (
        <div className="lesson-terms">
          <ConceptList ids={section.terms} />
        </div>
      )}
      {section.paragraphs.map((p) => (
        <p key={p}>{p}</p>
      ))}
      {section.example !== undefined && (
        <Example
          example={section.example}
          task={section.task}
          levelId={levelId}
          label={t('lesson.exampleLabel', { heading: section.heading })}
        />
      )}
    </section>
  )
}

export function LessonPage({ levelId }: { readonly levelId: string }) {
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
    demo().getState().start(levelId)
    toLevel()
  }
  // "Schritt für Schritt": the level opens with "Ich komme gar nicht weiter" (ADR-047).
  const startGuided = () => {
    levelSession(levelId).session.getState().askHelp('stuck')
    toLevel()
  }
  const tutorial = level.guide?.mode === 'tutorial'
  return (
    <main className="lesson-page" id="main">
      <p className="muted lesson-back">
        <a href={formatRoute({ area: 'learn' })}>{t('learn.backToList')}</a>
      </p>
      <header className="lesson-hero">
        <div>
          <p className="lesson-eyebrow">
            {entry?.number === undefined
              ? t('lesson.eyebrowOptional')
              : t('lesson.eyebrow', { n: entry.number })}
            {chapter !== undefined && ` · ${chapter.title}`}
          </p>
          <h1>{lesson.title ?? t('lesson.defaultTitle')}</h1>
          {lesson.lead !== undefined && <p className="lesson-lead">{lesson.lead}</p>}
        </div>
        <img src={SPRITE_URLS['panda-south-happy']} alt="" width="96" height="96" />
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
      {lesson.stageIntro && (
        <div className="lesson-section">
          <StageIntro level={level} inLesson />
        </div>
      )}
      {lesson.sections.map((section, i) => (
        <Section key={section.heading} section={section} index={i} levelId={levelId} />
      ))}
      {/* Three ways into the level (owner feedback, ADR-047): watch, step by step, alone. */}
      <footer className="lesson-actions" aria-labelledby="lesson-ready">
        <h2 id="lesson-ready">{t('lesson.ready')}</h2>
        <div className="lesson-action-buttons">
          {level.guide !== undefined && (
            <button type="button" className="button lesson-choice" onClick={startDemo}>
              <Icon name="play" />
              <span>{t('lesson.exit.demo')}</span>
            </button>
          )}
          {tutorial ? (
            <a className="button primary lesson-choice" href={levelRoute}>
              <Icon name="arrowRight" />
              <span>{t('lesson.exit.tutorial')}</span>
            </a>
          ) : (
            <>
              {level.guide !== undefined && (
                <button type="button" className="button lesson-choice" onClick={startGuided}>
                  <Icon name="stepForward" />
                  <span>{t('lesson.exit.guide')}</span>
                </button>
              )}
              <a className="button primary lesson-choice" href={levelRoute}>
                <Icon name="arrowRight" />
                <span>{t('lesson.exit.self')}</span>
              </a>
            </>
          )}
        </div>
        <p className="lesson-help-note">
          <Icon name="help" />
          <span>{t('lesson.helpNote')}</span>
        </p>
      </footer>
    </main>
  )
}
