// The task of a level: a line from the panda, the exact task, the terms new in this level and the
// hints. Hints are an obvious button ("Tipp anzeigen"), revealed one at a time so learners can try
// on their own first (owner feedback on M5); every built-in level has staged hints (ADR-035).
import { t, tPlural } from '../../i18n'
import { useLevelSession, type LevelSessionStoreApi } from '../../state/hooks'
import { pathEntry } from '../../state/learn-path'
import { SPRITE_URLS } from '../../render/sprite-urls'
import { Icon } from '../icons'
import type { Level } from '../../core/types'
import { ConceptList } from './ConceptList'

export function TaskCard({
  level,
  session,
}: {
  readonly level: Level
  readonly session: LevelSessionStoreApi
}) {
  const hintsShown = useLevelSession(session, (s) => s.hintsShown)
  const hints = level.hints ?? []
  const concepts = pathEntry(level.id)?.concepts ?? []
  return (
    <section className="task-card" aria-labelledby="task-heading">
      {level.metadata.story !== undefined && (
        <p className="panda-says">
          <img src={SPRITE_URLS['panda-south']} alt="" width="44" height="44" />
          <span>
            <span className="visually-hidden">{t('learn.pandaSays')} </span>
            {level.metadata.story}
          </span>
        </p>
      )}
      <h2 id="task-heading">{t('learn.taskHeading')}</h2>
      <p className="task-description">{level.metadata.description}</p>
      {concepts.length > 0 && (
        <div className="concepts">
          <h3 id="concepts-heading">
            <Icon name="book" /> {t('learn.newConcepts')}
          </h3>
          <ConceptList ids={concepts} headingId="concepts-heading" />
        </div>
      )}
      {hints.length > 0 && (
        <div className="hints" aria-live="polite">
          {hintsShown > 0 && (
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
          )}
          {hintsShown < hints.length ? (
            <button
              type="button"
              className="button hint-button"
              onClick={() => {
                session.getState().revealHint()
              }}
            >
              <Icon name="hint" />
              {hintsShown === 0
                ? tPlural('learn.showFirstHint', hints.length)
                : t('learn.showHint', { n: hintsShown + 1, total: hints.length })}
            </button>
          ) : (
            <p className="muted">{t('learn.allHintsShown')}</p>
          )}
        </div>
      )}
    </section>
  )
}
