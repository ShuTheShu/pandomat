import { t } from '../i18n'
import { formatRoute } from '../state/navigation'
import { OutfitPicker } from './OutfitPicker'

export function HomePage({ unknownRoute }: { readonly unknownRoute: boolean }) {
  return (
    <main className="app-main" id="main">
      <h1 className="visually-hidden">{t('app.title')}</h1>
      {unknownRoute && (
        <p className="notice" role="status">
          {t('home.unknownRoute')}
        </p>
      )}
      {/* „Dein Panda“ (PD-042): the outfit is chosen right here, not only in the settings. */}
      <section className="card is-wide" aria-labelledby="outfit-home-heading">
        <h2 id="outfit-home-heading">{t('settings.outfit.heading')}</h2>
        <OutfitPicker />
      </section>
      <section className="card" aria-labelledby="learn-heading">
        <h2 id="learn-heading">{t('home.learnHeading')}</h2>
        <p>{t('home.learnText')}</p>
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
