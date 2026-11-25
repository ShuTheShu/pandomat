// Save status in the header and storage notices (security-and-recovery.md, ADR-026): users always
// see whether their work is stored, and are told about the risk of deleted browser data.
import { formatTime, t } from '../i18n'
import { storageController, useAppUpdate, useStorage } from '../state/hooks'
import { formatRoute } from '../state/navigation'
import { Icon } from './icons'

export function SaveIndicator() {
  const mode = useStorage((s) => s.mode)
  const status = useStorage((s) => s.status)
  const lastSavedAt = useStorage((s) => s.lastSavedAt)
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
  return (
    <p className={`save-indicator status-${mode === 'writable' ? status : mode}`} role="status">
      {text}
    </p>
  )
}

export function StorageNotices() {
  const mode = useStorage((s) => s.mode)
  const dismissed = useStorage((s) => s.dataNoticeDismissed)
  const databaseVersion = useStorage((s) => s.databaseVersion)
  const settings = <a href={formatRoute({ area: 'settings' })}>{t('storage.toSettings')}</a>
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
  if (mode !== 'writable' || dismissed) return null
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
