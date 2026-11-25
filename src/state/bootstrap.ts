// App start (ADR-026): open and migrate the database, load and validate all records, then create
// the stores – before any workspace renders. Without IndexedDB the app runs in memory and says so.
import { openRepository } from '../persistence/database'
import { isStoragePersisted, onAppHidden, requestPersistentStorage } from '../platform/storage'
import { initializeAppState, storageController } from './hooks'

export async function bootstrapAppState(): Promise<void> {
  const [opened, persisted] = await Promise.all([openRepository(), isStoragePersisted()])
  const common = persisted === undefined ? {} : { persisted }
  switch (opened.mode) {
    case 'writable':
      initializeAppState({
        mode: 'writable',
        data: opened.data,
        repository: opened.repository,
        requestPersistence: requestPersistentStorage,
        ...common,
      })
      onAppHidden(() => {
        void storageController().flush()
      })
      break
    case 'readOnly':
      initializeAppState({
        mode: 'readOnly',
        data: opened.data,
        databaseVersion: opened.databaseVersion,
        ...common,
      })
      break
    case 'unavailable':
      initializeAppState({ mode: 'unavailable', ...common })
      break
  }
}
