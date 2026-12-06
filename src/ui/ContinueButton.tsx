// „Weiterspielen“ (PD-058): the start page leads straight to the next station of the
// learning path – the same station where the panda waits on the map. A new child sees „Los geht's“.
// After a finished path the next one begins with an invitation, not a silent „Weiterspielen“
// (PD-078): „Pfad 2 beginnen: …“ with „Pfad 1 geschafft ✓ – Pfad 2 wartet auf dich.“
import { t } from '../i18n'
import { useLevelLibrary, useProgress } from '../state/hooks'
import { levelEntryRoute } from '../state/lessons'
import { formatRoute } from '../state/navigation'
import { statusOf } from '../state/progress'
import { usePandaSprite } from './panda-sprite'
import { hasStarted, pathProgress, suggestion } from './learn/suggestion'

export function ContinueButton() {
  const builtIn = useLevelLibrary((s) => s.builtIn)
  const progress = useProgress((s) => s)
  const pandaSprite = usePandaSprite()
  const next = suggestion(builtIn, progress)
  if (next === undefined)
    return (
      <div className="continue">
        <a className="button primary continue-button" href={formatRoute({ area: 'learn' })}>
          {t('home.allDone')}
        </a>
      </div>
    )
  const { level } = next
  const route = levelEntryRoute(level.id, statusOf(progress, level.id, level.revision))
  const params = { n: next.number ?? '', title: level.metadata.title }
  const chapter = next.path.chapters[next.chapter - 1]
  // A later path not started yet: its first level is a beginning, not a continuation.
  const paths = pathProgress(builtIn, progress)
  const begins = next.pathNumber > 1 && paths[next.pathNumber - 1]?.started === false
  return (
    <div className="continue">
      <a className="button primary continue-button" href={formatRoute(route)}>
        <img src={pandaSprite('panda-south-happy')} alt="" width="48" height="48" />
        <span>
          {begins
            ? t('home.beginPath', { path: next.pathNumber, title: level.metadata.title })
            : t(hasStarted(progress) ? 'home.continue' : 'home.start', params)}
        </span>
      </a>
      {begins ? (
        <p className="continue-where">
          {t('home.pathWaiting', { done: next.pathNumber - 1, path: next.pathNumber })}
        </p>
      ) : (
        chapter !== undefined && (
          <p className="continue-where">
            {t('home.continueChapter', { path: next.pathNumber, n: next.chapter, title: chapter.title })}
          </p>
        )
      )}
      {next.kind === 'lesson' && <p className="continue-where">{t('home.withLesson')}</p>}
    </div>
  )
}
