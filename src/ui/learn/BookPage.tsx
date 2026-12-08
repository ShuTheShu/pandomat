// "Lernbuch" (owner feedback 26.11.2026, PD-018, ADR-048): every introduction of the path in one
// place, like a book, ordered by the chapters of the path. An entry turns golden once every required
// level of its introduction is completed; optional ("Knobel") levels are listed but not needed.
// One book in two parts like the two paths (PD-078); chapters and entries are numbered per part.
// A chapter whose main levels are all completed shows „Das kannst du jetzt“ (PD-090).
import { t } from '../../i18n'
import { useLevelLibrary, useProgress } from '../../state/hooks'
import { LEARN_PATHS } from '../../state/learn-path'
import { lessonBook, lessonDone, lessonFor, lessonMissions, lessonSeen } from '../../state/lessons'
import { formatRoute } from '../../state/navigation'
import { statusOf } from '../../state/progress'
import { Icon } from '../icons'
import { ChapterRecap } from './ChapterRecap'
import '../styles/lesson.css'

export function BookPage() {
  const levels = useLevelLibrary((s) => s.builtIn)
  const progress = useProgress((s) => s)
  const completed = (id: string) => {
    const level = levels.find((l) => l.id === id)
    return level !== undefined && statusOf(progress, id, level.revision) === 'completed'
  }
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
      {LEARN_PATHS.map((path, pathIndex) => {
        const parts = lessonBook().filter((part) => path.chapters.includes(part.chapter))
        let number = 0
        const partId = `book-path-${path.id}`
        return (
          <section key={path.id} className="book-path" aria-labelledby={partId}>
            <h2 id={partId}>{t('book.part', { n: pathIndex + 1, title: path.title })}</h2>
            {parts.map(({ chapter, lessons }) => {
              const chapterNumber = path.chapters.indexOf(chapter) + 1
              const partDone = lessons.every((id) => lessonDone(id, completed))
              const chapterDone = chapter.levels.every((l) => l.optional === true || completed(l.levelId))
              const headingId = `book-${chapter.id}`
              return (
                <section
                  key={chapter.id}
                  className={`book-part${partDone ? ' is-done' : ''}`}
                  aria-labelledby={headingId}
                >
                  <h3 id={headingId}>
                    <span className="chapter-number">{t('learn.chapter', { n: chapterNumber })}</span>{' '}
                    {chapter.title}
                    {partDone && <span className="book-gold">{t('book.chapterDone')}</span>}
                  </h3>
                  {chapter.recap !== undefined && chapterDone && (
                    <ChapterRecap recap={chapter.recap} headingLevel={4} />
                  )}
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
          </section>
        )
      })}
    </main>
  )
}
