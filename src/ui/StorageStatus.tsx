// Save status in the header and storage notices (security-and-recovery.md, ADR-026): users always
// see whether their work is stored, and are told about the risk of deleted browser data.
import { formatTime, t } from '../i18n'
import { storageController, useAppUpdate, useStorage } from '../state/hooks'
import { formatRoute } from '../state/navigation'
import { Icon, type IconName } from './icons'

// Quiet chrome (PD-059): the save status is a small cloud icon with a tooltip and an
// accessible text; only problems stay visible as words. The backup notice is shown on the pages
// where backups live (settings, projects), not on every page.
export function SaveIndicator() {
  const mode = useStorage((s) => s.mode)
  const status = useStorage((s) => s.status)
  const lastSavedAt = useStorage((s) => s.lastSavedAt)
  const problem = mode !== 'writable' || status === 'error'
  const text =
    mode === 'readOnly'
      ? t('storage.indicator.readOnly')
      : mode === 'unavailable' || mode === 'memory'
        ? t('storage.indicator.notSaved')
        : status === 'error'
          ? t('storage.indicator.error')
          : status === 'saved'
            ? lastSavedAt === undefined
              ? t('storage.indicator.ready')
              : t('storage.indicator.saved', { time: formatTime(lastSavedAt) })
            : t('storage.indicator.saving')
  const icon: IconName = problem ? 'cloudOff' : status === 'saved' ? 'cloudCheck' : 'cloudSync'
  return (
    <p
      className={`save-indicator status-${mode === 'writable' ? status : mode}${problem ? ' is-problem' : ''}`}
      role="status"
      title={text}
    >
      <Icon name={icon} />
      <span className={problem ? 'save-indicator-text' : 'visually-hidden'}>{text}</span>
    </p>
  )
}

interface NoticeProps {
  /** The backup notice appears only where backups are made (settings, projects). */
  readonly showBackupNotice: boolean
  /** On the settings page itself the link to the settings is left out. */
  readonly linkToSettings: boolean
}

export function StorageNotices({ showBackupNotice, linkToSettings }: NoticeProps) {
  const mode = useStorage((s) => s.mode)
  const dismissed = useStorage((s) => s.dataNoticeDismissed)
  const databaseVersion = useStorage((s) => s.databaseVersion)
  const settings = linkToSettings ? (
    <a href={formatRoute({ area: 'settings' })}>{t('storage.toSettings')}</a>
  ) : null
  if (mode === 'readOnly')
    return (
      <div className="notice storage-notice" role="alert">
        <p>
          {t('storage.readOnly', { version: databaseVersion ?? '?' })} {settings}
        </p>
      </div>
    )
  if (mode === 'unavailable')
    return (
      <div className="notice storage-notice" role="alert">
        <p>
          {t('storage.unavailable')} {settings}
        </p>
      </div>
    )
  if (mode !== 'writable' || dismissed || !showBackupNotice) return null
  return (
    <div className="notice storage-notice">
      <p>
        {t('storage.dataNotice')} {settings}
      </p>
      <button
        type="button"
        className="icon-button"
        aria-label={t('storage.dismissNotice')}
        title={t('storage.dismissNotice')}
        onClick={() => {
          storageController().store.setState({ dataNoticeDismissed: true })
        }}
      >
        <Icon name="close" />
      </button>
    </div>
  )
}

/** "Neue Version verfügbar – neu laden" (ADR-026): offered, never forced; saves before reloading. */
export function UpdateNotice() {
  const available = useAppUpdate((s) => s.available)
  const activate = useAppUpdate((s) => s.activate)
  if (!available || activate === undefined) return null
  return (
    <div className="notice storage-notice update-notice" role="status">
      <p>
        {t('pwa.updateAvailable')}{' '}
        <button
          type="button"
          className="button primary"
          onClick={() => {
            void activate()
          }}
        >
          {t('pwa.reload')}
        </button>
      </p>
    </div>
  )
}
