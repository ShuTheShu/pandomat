// "Lernbuch" (owner feedback 26.11.2026, PD-018, ADR-048): every introduction of the path in one
// place, like a book, ordered by the chapters of the path. An entry turns golden once every required
// level of its introduction is completed; optional ("Knobel") levels are listed but not needed.
import { t } from '../../i18n'
import { useLevelLibrary, useProgress } from '../../state/hooks'
import { LEARN_PATH } from '../../state/learn-path'
import { lessonBook, lessonDone, lessonFor, lessonMissions, lessonSeen } from '../../state/lessons'
import { formatRoute } from '../../state/navigation'
import { statusOf } from '../../state/progress'
import { Icon } from '../icons'
import '../styles/lesson.css'

export function BookPage() {
  const levels = useLevelLibrary((s) => s.builtIn)
  const progress = useProgress((s) => s)
  const completed = (id: string) => {
    const level = levels.find((l) => l.id === id)
    return level !== undefined && statusOf(progress, id, level.revision) === 'completed'
  }
  let number = 0
  return (
    <main className="book-page" id="main">
      <header className="lesson-hero book-hero">
        <div>
          <h1>{t('book.heading')}</h1>
          <p className="lesson-lead">{t('book.intro')}</p>
        </div>
        <span className="book-icon" aria-hidden="true">
          <Icon name="book" />
        </span>
      </header>
      {lessonBook().map(({ chapter, lessons }) => {
        const chapterNumber = LEARN_PATH.findIndex((c) => c.id === chapter.id) + 1
        const partDone = lessons.every((id) => lessonDone(id, completed))
        const headingId = `book-${chapter.id}`
        return (
          <section
            key={chapter.id}
            className={`book-part${partDone ? ' is-done' : ''}`}
            aria-labelledby={headingId}
          >
            <h2 id={headingId}>
              <span className="chapter-number">{t('learn.chapter', { n: chapterNumber })}</span>{' '}
              {chapter.title}
              {partDone && <span className="book-gold">{t('book.chapterDone')}</span>}
            </h2>
            <ol className="book-entries">
              {lessons.map((id) => {
                number++
                const lesson = lessonFor(id)
                if (lesson === undefined) return null
                const required = lessonMissions(id).filter((m) => m.optional !== true)
                const doneCount = required.filter((m) => completed(m.levelId)).length
                const done = lessonDone(id, completed)
                return (
                  <li key={id} className={`book-entry${done ? ' is-done' : ''}`}>
                    <a href={formatRoute({ area: 'lesson', levelId: id })}>
                      <span className="book-number" aria-hidden="true">
                        {done ? <Icon name="check" /> : number}
                      </span>
                      <span className="book-title">{lesson.title}</span>
                    </a>
                    <span className="book-meta">
                      {t('book.progress', { done: doneCount, total: required.length })}
                      {' · '}
                      {t(lessonSeen(id) ? 'learn.lessonSeen' : 'learn.lessonUnseen')}
                      {done && (
                        <>
                          {' · '}
                          <strong>{t('learn.lessonDone')}</strong>
                        </>
                      )}
                    </span>
                  </li>
                )
              })}
            </ol>
          </section>
        )
      })}
    </main>
  )
}
