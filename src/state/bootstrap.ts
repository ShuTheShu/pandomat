// App start (ADR-026): open and migrate the database of the active profile (PD-014, ADR-042), load
// and validate all records, then create the stores – before any workspace renders. Without
// IndexedDB the app runs in memory and says so.
import { openRepository } from '../persistence/database'
import { setPreferenceScope } from '../platform/preferences'
import {
  databaseName,
  findOrphanedProfileIds,
  preferenceScopeOf,
  readActiveProfileId,
  readProfiles,
  writeProfiles,
} from '../platform/profiles'
import { isStoragePersisted, onAppHidden, requestPersistentStorage } from '../platform/storage'
import { initializeAppState, storageController } from './hooks'

/** The active profile; profiles whose list entry was lost are listed again first. */
async function activeProfile(): Promise<string> {
  const known = readProfiles()
  const orphans = await findOrphanedProfileIds(known)
  if (orphans.length > 0) {
    writeProfiles([...known, ...orphans.map((id) => ({ id, name: '', createdAt: '' }))])
  }
  return readActiveProfileId(readProfiles())
}

export async function bootstrapAppState(): Promise<void> {
  const profile = await activeProfile()
  setPreferenceScope(preferenceScopeOf(profile))
  const [opened, persisted] = await Promise.all([
    openRepository({ name: databaseName(profile) }),
    isStoragePersisted(),
  ])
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
