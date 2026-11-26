// "Level erstellen" for everyone, without login (PD-002, ADR-016).
import { useState } from 'react'
import { validateLevel } from '../../core/level'
import { t, tPlural } from '../../i18n'
import { exportDocument, packOf } from '../../state/files'
import { dropLevelSession, levelLibrary, navigationStore, useLevelLibrary } from '../../state/hooks'
import { solvability } from '../../state/level-library'
import { formatRoute } from '../../state/navigation'
import { ImportFlow } from '../files/ImportFlow'
import { Icon } from '../icons'
import { DraftField } from './DraftField'
import { randomId } from '../../state/projects'
import '../styles/levels.css'

export function CreateListPage() {
  const custom = useLevelLibrary((s) => s.custom)
  const builtIn = useLevelLibrary((s) => s.builtIn)
  const library = useLevelLibrary((s) => s)
  const [selected, setSelected] = useState<readonly string[]>([])
  const [packTitle, setPackTitle] = useState(() => t('create.defaultPackTitle'))
  const packLevels = custom.filter((l) => selected.includes(l.id))
  const packInvalid = packLevels.some((l) => validateLevel(l).errors.length > 0)
  const open = (levelId: string) => {
    navigationStore().getState().navigate({ area: 'editLevel', levelId })
  }
  return (
    <main className="levels-page" id="main">
      <h1>{t('create.heading')}</h1>
      <p>{t('create.intro')}</p>
      <div className="level-actions">
        <button
          type="button"
          className="button primary"
          onClick={() => {
            open(levelLibrary().getState().createCustom())
          }}
        >
          <Icon name="plus" /> {t('create.newLevel')}
        </button>
        <ImportFlow label={t('create.import')} expected={['level', 'pack']} />
      </div>
      <section aria-labelledby="own-levels-heading">
        <h2 id="own-levels-heading">{t('learn.customHeading')}</h2>
        {custom.length === 0 ? (
          <p className="muted">{t('create.none')}</p>
        ) : (
          <ul className="level-list">
            {custom.map((level) => (
              <li key={level.id} className="level-card">
                <label className="check-chip pack-select">
                  <input
                    type="checkbox"
                    checked={selected.includes(level.id)}
                    onChange={(e) => {
                      setSelected(
                        e.target.checked ? [...selected, level.id] : selected.filter((id) => id !== level.id),
                      )
                    }}
                  />
                  <span>{t('create.selectForPack', { title: level.metadata.title })}</span>
                </label>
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
                    disabled={validateLevel(level).errors.length > 0}
                    onClick={() => {
                      void exportDocument({ kind: 'level', document: level }, level.metadata.title)
                    }}
                  >
                    {t('create.export', { title: level.metadata.title })}
                  </button>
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
        {custom.length > 0 && (
          <div className="pack-export">
            <DraftField
              label={t('create.packTitle')}
              value={packTitle}
              maxLength={80}
              onCommit={(title) => {
                setPackTitle(title.trim() === '' ? t('create.defaultPackTitle') : title)
              }}
            />
            <button
              type="button"
              className="button"
              disabled={packLevels.length === 0 || packInvalid}
              onClick={() => {
                const id = `pack-${randomId()}`
                void exportDocument({ kind: 'pack', document: packOf(id, packTitle, packLevels) }, packTitle)
              }}
            >
              <Icon name="download" /> {tPlural('create.exportPack', packLevels.length)}
            </button>
            {packInvalid && <p className="muted">{t('create.exportBlocked')}</p>}
          </div>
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
