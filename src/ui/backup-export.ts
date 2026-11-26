// Exports the full backup of the active profile (ADR-018). Shared by the settings page and the
// error screen, so a learner can save their work even when a page fails to render.
import { t } from '../i18n'
import { createBackup } from '../state/backup'
import { exportDocument } from '../state/files'
import { levelLibrary, progress, projectLibrary, storageController } from '../state/hooks'
import { APP_VERSION } from './app-version'

export async function exportBackup(): Promise<void> {
  const createdAt = new Date().toISOString()
  const backup = createBackup(
    {
      library: levelLibrary().getState(),
      projects: projectLibrary().getState(),
      progress: progress().getState(),
    },
    createdAt,
    APP_VERSION,
  )
  await exportDocument(
    { kind: 'backup', document: backup },
    t('settings.backupFileTitle', { date: createdAt.slice(0, 10) }),
  )
  storageController().store.setState({ lastBackupAt: createdAt })
}
