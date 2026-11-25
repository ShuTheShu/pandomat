import { t, tPlural, type MessageKey } from '../i18n'

/** Main navigation areas from ui-and-interactions.md; interactive navigation follows in M4 (ADR-024). */
const PLANNED_AREAS = [
  'navigation.learn',
  'navigation.sandbox',
  'navigation.create',
  'navigation.projects',
  'navigation.settings',
] as const satisfies readonly MessageKey[]

export function App() {
  return (
    <div className="app-shell">
      <header className="app-header">
        <h1 className="app-title">{t('app.title')}</h1>
        <p className="app-tagline">{t('app.tagline')}</p>
      </header>
      <main className="app-main">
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
      <footer className="app-footer">
        <p>{t('foundation.privacyNote')}</p>
      </footer>
    </div>
  )
}
