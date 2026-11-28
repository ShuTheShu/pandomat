// „Weiterspielen“ (PD-058): the start page leads straight to the next station of the
// learning path – the same station where the panda waits on the map. A new child sees „Los geht's“.
import { t } from '../i18n'
import { useLevelLibrary, useProgress } from '../state/hooks'
import { LEARN_PATH } from '../state/learn-path'
import { levelEntryRoute } from '../state/lessons'
import { formatRoute } from '../state/navigation'
import { statusOf } from '../state/progress'
import { usePandaSprite } from './panda-sprite'
import { hasStarted, suggestion } from './learn/suggestion'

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
  const chapter = LEARN_PATH[next.chapter - 1]
  return (
    <div className="continue">
      <a className="button primary continue-button" href={formatRoute(route)}>
        <img src={pandaSprite('panda-south-happy')} alt="" width="48" height="48" />
        <span>{t(hasStarted(progress) ? 'home.continue' : 'home.start', params)}</span>
      </a>
      {chapter !== undefined && (
        <p className="continue-where">
          {t('home.continueChapter', { n: next.chapter, title: chapter.title })}
        </p>
      )}
      {next.kind === 'lesson' && <p className="continue-where">{t('home.withLesson')}</p>}
    </div>
  )
}
