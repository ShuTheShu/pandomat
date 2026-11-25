// "Level erstellen" for everyone, without login (PD-002, ADR-016).
import { t } from '../../i18n'
import { dropLevelSession, levelLibrary, navigationStore, useLevelLibrary } from '../../state/hooks'
import { solvability } from '../../state/level-library'
import { formatRoute } from '../../state/navigation'
import { Icon } from '../icons'
import '../styles/levels.css'

export function CreateListPage() {
  const custom = useLevelLibrary((s) => s.custom)
  const builtIn = useLevelLibrary((s) => s.builtIn)
  const library = useLevelLibrary((s) => s)
  const open = (levelId: string) => {
    navigationStore().getState().navigate({ area: 'editLevel', levelId })
  }
  return (
    <main className="levels-page" id="main">
      <h1>{t('create.heading')}</h1>
      <p>{t('create.intro')}</p>
      <p className="notice">{t('learn.storageNotice')}</p>
      <button
        type="button"
        className="button primary"
        onClick={() => {
          open(levelLibrary().getState().createCustom())
        }}
      >
        <Icon name="plus" /> {t('create.newLevel')}
      </button>
      <section aria-labelledby="own-levels-heading">
        <h2 id="own-levels-heading">{t('learn.customHeading')}</h2>
        {custom.length === 0 ? (
          <p className="muted">{t('create.none')}</p>
        ) : (
          <ul className="level-list">
            {custom.map((level) => (
              <li key={level.id} className="level-card">
                <h3>{level.metadata.title}</h3>
                <p className="level-meta">
                  <span>{t('levelEditor.revision', { revision: level.revision })}</span>
                  <span>
                    {solvability(library, level.id) === 'confirmed'
                      ? t('learn.confirmed')
                      : t('learn.unconfirmed')}
                  </span>
                </p>
                <div className="level-actions">
                  <a className="button" href={formatRoute({ area: 'editLevel', levelId: level.id })}>
                    {t('create.edit', { title: level.metadata.title })}
                  </a>
                  <a
                    className="button"
                    href={formatRoute({ area: 'level', levelId: level.id, view: 'task' })}
                  >
                    {t('create.tryOut', { title: level.metadata.title })}
                  </a>
                  <button
                    type="button"
                    className="button"
                    onClick={() => {
                      if (window.confirm(t('create.confirmDelete', { title: level.metadata.title }))) {
                        levelLibrary().getState().deleteCustom(level.id)
                        dropLevelSession(level.id)
                      }
                    }}
                  >
                    {t('create.delete', { title: level.metadata.title })}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="copy-heading">
        <h2 id="copy-heading">{t('create.copyHeading')}</h2>
        <p className="muted">{t('create.copyIntro')}</p>
        <ul className="copy-list">
          {builtIn.map((level) => (
            <li key={level.id}>
              <span>{level.metadata.title}</span>
              <button
                type="button"
                className="tool-button"
                onClick={() => {
                  open(levelLibrary().getState().copyAsCustom(level.id))
                }}
              >
                {t('create.copy', { title: level.metadata.title })}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </main>
  )
}
