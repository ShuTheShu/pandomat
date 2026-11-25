import { t, tPlural, type MessageKey } from '../i18n'
import { formatRoute } from '../state/navigation'

/** Main navigation areas from ui-and-interactions.md; the remaining ones follow in M4–M6. */
const PLANNED_AREAS = [
  'navigation.learn',
  'navigation.sandbox',
  'navigation.create',
  'navigation.projects',
  'navigation.settings',
] as const satisfies readonly MessageKey[]

export function HomePage({ unknownRoute }: { readonly unknownRoute: boolean }) {
  return (
    <main className="app-main" id="main">
      <h1 className="visually-hidden">{t('app.title')}</h1>
      {unknownRoute && (
        <p className="notice" role="status">
          {t('home.unknownRoute')}
        </p>
      )}
      <section className="card" aria-labelledby="world-editor-heading">
        <h2 id="world-editor-heading">{t('home.worldEditorHeading')}</h2>
        <p>{t('home.worldEditorText')}</p>
        <a className="button primary" href={formatRoute({ area: 'sandbox', view: 'world' })}>
          {t('home.worldEditorLink')}
        </a>
      </section>
      <section className="card" aria-labelledby="status-heading">
        <h2 id="status-heading">{t('foundation.statusHeading')}</h2>
        <p>{t('foundation.statusText')}</p>
      </section>
      <section className="card" aria-labelledby="areas-heading">
        <h2 id="areas-heading">{t('foundation.areasHeading')}</h2>
        <p>{tPlural('foundation.areaCount', PLANNED_AREAS.length)}</p>
        <ul className="area-list">
          {PLANNED_AREAS.map((key) => (
            <li key={key}>{t(key)}</li>
          ))}
        </ul>
      </section>
    </main>
  )
}
