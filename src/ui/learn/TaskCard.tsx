// The task of a level: a line from the panda, the exact task, the terms new in this level and the
// hints. Hints are an obvious button ("Tipp anzeigen"), revealed one at a time so learners can try
// on their own first (owner feedback on M5); every built-in level has staged hints (ADR-035).
import { t, tPlural } from '../../i18n'
import { demo, useLevelSession, type LevelSessionStoreApi } from '../../state/hooks'
import { glossaryTerm, pathEntry } from '../../state/learn-path'
import { SPRITE_URLS } from '../../render/sprite-urls'
import { Icon } from '../icons'
import type { Level } from '../../core/types'
import { ConceptList } from './ConceptList'
import { StageIntro } from './StageIntro'

/** The panda's line above the task (ADR-035). */
export function PandaSays({ level }: { readonly level: Level }) {
  if (level.metadata.story === undefined) return null
  return (
    <p className="panda-says">
      <img src={SPRITE_URLS['panda-south']} alt="" width="44" height="44" />
      <span>
        <span className="visually-hidden">{t('learn.pandaSays')} </span>
        {level.metadata.story}
      </span>
    </p>
  )
}

export function TaskCard({
  level,
  session,
  withStory = true,
}: {
  readonly level: Level
  readonly session: LevelSessionStoreApi
  /** Narrow screens show the panda's line above the world instead (world visible at once). */
  readonly withStory?: boolean
}) {
  const hintsShown = useLevelSession(session, (s) => s.hintsShown)
  const hints = level.hints ?? []
  const concepts = pathEntry(level.id)?.concepts ?? []
  return (
    <section className="task-card" aria-labelledby="task-heading">
      {withStory && <PandaSays level={level} />}
      <h2 id="task-heading">{t('learn.taskHeading')}</h2>
      <p className="task-description">{level.metadata.description}</p>
      <StageIntro level={level} />
      {concepts.length > 0 && (
        // Folded by default so the world stays visible at once (owner feedback on M5); the summary
        // names the new terms and looks like a button.
        <details className="concepts">
          <summary>
            <Icon name="book" />
            <span>
              {t('learn.newConcepts')}: {concepts.map((id) => glossaryTerm(id)?.term ?? id).join(', ')}
            </span>
          </summary>
          <ConceptList ids={concepts} />
          {level.guide !== undefined && (
            // New concepts are shown once before learners try them (tester feedback, ADR-045).
            <button
              type="button"
              className="button primary"
              onClick={() => {
                demo().getState().start(level.id)
              }}
            >
              <Icon name="play" />
              <span>{t('demo.watch')}</span>
            </button>
          )}
        </details>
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
