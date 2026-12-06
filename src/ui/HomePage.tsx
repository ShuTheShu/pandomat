import { t } from '../i18n'
import { useLevelLibrary, useProgress } from '../state/hooks'
import { formatRoute } from '../state/navigation'
import { HomeHero } from './HomeHero'
import { pathProgress } from './learn/suggestion'
import { OutfitPicker } from './OutfitPicker'
import './styles/home.css'

/**
 * Both learning paths with their progress (PD-078). A later path is „neu“ once the path before it
 * is done and it is not started yet.
 */
function HomePaths() {
  const builtIn = useLevelLibrary((s) => s.builtIn)
  const progress = useProgress((s) => s)
  const paths = pathProgress(builtIn, progress)
  return (
    <ul className="home-paths" aria-label={t('home.pathsLabel')}>
      {paths.map((p, i) => {
        const fresh = i > 0 && paths[i - 1]?.complete === true && !p.started
        const status = p.complete
          ? t('learn.pathCard.done')
          : fresh
            ? t('home.pathNew')
            : t('learn.pathCard.progress', { done: p.done, total: p.total })
        return (
          <li key={p.path.id} className={p.complete ? 'is-done' : fresh ? 'is-new' : undefined}>
            {t('home.pathLine', { n: p.number, title: p.path.title, progress: status })}
          </li>
        )
      })}
    </ul>
  )
}

export function HomePage({ unknownRoute }: { readonly unknownRoute: boolean }) {
  return (
    <main className="app-main" id="main">
      {unknownRoute && (
        <p className="notice" role="status">
          {t('home.unknownRoute')}
        </p>
      )}
      <HomeHero />
      <section className="card" aria-labelledby="learn-heading">
        <h2 id="learn-heading">{t('home.learnHeading')}</h2>
        <p>{t('home.learnText')}</p>
        <HomePaths />
        <a className="button primary" href={formatRoute({ area: 'learn' })}>
          {t('home.learnLink')}
        </a>
      </section>
      <section className="card" aria-labelledby="world-editor-heading">
        <h2 id="world-editor-heading">{t('home.worldEditorHeading')}</h2>
        <p>{t('home.worldEditorText')}</p>
        <a className="button" href={formatRoute({ area: 'sandbox', view: 'table' })}>
          {t('home.worldEditorLink')}
        </a>
      </section>
      {/* „Dein Panda“ (PD-042): the outfit is chosen right here, not only in the settings. Below
          the way into the learning path, so „Weiterspielen“ is the first thing (PD-058). */}
      <section className="card is-wide" aria-labelledby="outfit-home-heading">
        <h2 id="outfit-home-heading">{t('settings.outfit.heading')}</h2>
        <OutfitPicker />
      </section>
      <section className="card" aria-labelledby="create-heading">
        <h2 id="create-heading">{t('home.createHeading')}</h2>
        <p>{t('home.createText')}</p>
        <a className="button" href={formatRoute({ area: 'create' })}>
          {t('home.createLink')}
        </a>
      </section>
      <section className="card" aria-labelledby="status-heading">
        <h2 id="status-heading">{t('foundation.statusHeading')}</h2>
        <p>{t('foundation.statusText')}</p>
      </section>
    </main>
  )
}
