// "Einstellungen und Hilfe" (security-and-recovery.md, ADR-026): storage status and data-safety
// notice, full backup export/import, quarantined records, restarting the introduction.
import { levelMode } from '../../core/types'
import { formatDateTime, t, tPlural } from '../../i18n'
import { GLOSSARY } from '../../state/learn-path'
import { saveRawJson, clearQuarantine, canKeepVersions } from '../../state/files'
import { exportBackup } from '../backup-export'
import { APP_VERSION } from '../app-version'
import {
  acceptorHelp,
  motion,
  navigationStore,
  onboarding,
  useAcceptorHelp,
  useAppUpdate,
  useLevelLibrary,
  useMotion,
  useProfiles,
  useStorage,
} from '../../state/hooks'
import type { StorageMode } from '../../state/storage'
import { ImportFlow } from '../files/ImportFlow'
import { profileName, ProfilesSection, ResetSection } from './ProfilesSection'
import { Icon } from '../icons'
import { OutfitSection } from './OutfitSection'
import { LanguageSection } from './LanguageSection'
import { GardenSection } from './GardenSection'
import '../styles/levels.css'

const MODE_TEXT = {
  writable: 'settings.mode.writable',
  readOnly: 'settings.mode.readOnly',
  unavailable: 'settings.mode.unavailable',
  memory: 'settings.mode.memory',
} as const satisfies Record<StorageMode, `settings.mode.${StorageMode}`>

export function SettingsPage() {
  const mode = useStorage((s) => s.mode)
  const persisted = useStorage((s) => s.persisted)
  const lastBackupAt = useStorage((s) => s.lastBackupAt)
  const quarantine = useStorage((s) => s.quarantine)
  const offlineReady = useAppUpdate((s) => s.offlineReady)
  const reduceMotion = useMotion((s) => s.reduceMotion)
  const rulesLayout = useAcceptorHelp((s) => s.standardLayout)
  const activeName = useProfiles((s) => {
    const index = s.profiles.findIndex((p) => p.id === s.activeId)
    const active = s.profiles[index]
    return active === undefined ? '' : profileName(active, index)
  })
  // The introduction is shown in the first program level (ADR-035).
  const firstLevel = useLevelLibrary((s) => s.builtIn.find((l) => levelMode(l) === 'program')?.id)

  return (
    <main className="levels-page" id="main">
      <h1>{t('settings.heading')}</h1>

      <ProfilesSection />

      <section className="editor-card" aria-labelledby="storage-heading">
        <h2 id="storage-heading">{t('settings.storageHeading')}</h2>
        <p>{t(MODE_TEXT[mode])}</p>
        <p>
          {persisted === true
            ? t('settings.persisted')
            : persisted === false
              ? t('settings.notPersisted')
              : t('settings.persistUnknown')}
        </p>
        <p>{offlineReady ? t('pwa.offlineReady') : t('pwa.offlineNotYet')}</p>
        <p className="notice">{t('settings.safetyNotice')}</p>
      </section>

      <section className="editor-card" aria-labelledby="backup-heading">
        <h2 id="backup-heading">{t('settings.backupHeading')}</h2>
        <p>{t('settings.backupIntro')}</p>
        <p className="muted">
          {lastBackupAt === undefined
            ? t('settings.noBackupYet')
            : t('settings.lastBackup', { time: formatDateTime(lastBackupAt) })}
        </p>
        <div className="level-actions">
          <button
            type="button"
            className="button primary"
            onClick={() => {
              void exportBackup()
            }}
          >
            <Icon name="download" /> {t('settings.exportBackup')}
          </button>
          <ImportFlow
            label={t('settings.importBackup')}
            expected={['backup']}
            mode="stored"
            disabled={mode === 'readOnly'}
          />
        </div>
      </section>

      {quarantine.length > 0 && (
        <section className="editor-card" aria-labelledby="quarantine-heading">
          <h2 id="quarantine-heading">{t('settings.quarantineHeading')}</h2>
          <p>{tPlural('settings.quarantineText', quarantine.length)}</p>
          <div className="level-actions">
            <button
              type="button"
              className="button"
              onClick={() => {
                saveRawJson('quarantaene.json', quarantine)
              }}
            >
              <Icon name="download" /> {t('settings.exportQuarantine')}
            </button>
            <button
              type="button"
              className="tool-button danger"
              disabled={!canKeepVersions()}
              onClick={() => {
                if (!window.confirm(t('settings.confirmClearQuarantine'))) return
                void clearQuarantine()
              }}
            >
              <Icon name="trash" />
              <span>{t('settings.clearQuarantine')}</span>
            </button>
          </div>
        </section>
      )}

      <ResetSection activeName={activeName} />

      <OutfitSection />

      <GardenSection />

      <LanguageSection />

      <section className="editor-card" aria-labelledby="display-heading">
        <h2 id="display-heading">{t('settings.displayHeading')}</h2>
        <label className="check-chip">
          <input
            type="checkbox"
            checked={reduceMotion}
            onChange={(e) => {
              motion().getState().setReduceMotion(e.target.checked)
            }}
          />
          <span>{t('settings.reduceMotion')}</span>
        </label>
        <p className="muted">{t('settings.reduceMotionHelp')}</p>
        {/* PD-073: the standard view of acceptor rules; switching above the table keeps it. */}
        <fieldset className="settings-choice">
          <legend>{t('settings.rulesLegend')}</legend>
          {(['long', 'short'] as const).map((layout) => (
            <label key={layout} className="check-chip">
              <input
                type="radio"
                name="rules-layout"
                checked={rulesLayout === layout}
                onChange={() => {
                  acceptorHelp().getState().setStandardLayout(layout)
                }}
              />
              <span>{t(layout === 'long' ? 'settings.rulesLong' : 'settings.rulesShort')}</span>
            </label>
          ))}
          <p className="muted">{t('settings.rulesHelp')}</p>
        </fieldset>
      </section>

      <section className="editor-card" aria-labelledby="help-heading">
        <h2 id="help-heading">{t('settings.helpHeading')}</h2>
        <p>{t('settings.helpText')}</p>
        <div className="level-actions">
          <button
            type="button"
            className="button"
            onClick={() => {
              onboarding().getState().start()
              if (firstLevel !== undefined)
                navigationStore().getState().navigate({ area: 'level', levelId: firstLevel, view: 'task' })
            }}
          >
            {t('learn.restartIntro')}
          </button>
        </div>
        <p className="muted">{t('settings.version', { version: APP_VERSION })}</p>
      </section>

      <section className="editor-card" aria-labelledby="glossary-heading">
        <h2 id="glossary-heading">{t('settings.glossaryHeading')}</h2>
        <p>{t('settings.glossaryIntro')}</p>
        <dl className="glossary">
          {GLOSSARY.map((term) => (
            <div key={term.id}>
              <dt>{term.term}</dt>
              <dd>{term.text}</dd>
            </div>
          ))}
        </dl>
      </section>
    </main>
  )
}
