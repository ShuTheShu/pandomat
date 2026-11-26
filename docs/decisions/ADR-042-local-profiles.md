# ADR-042: Local profiles – one IndexedDB database per profile

**Status:** Accepted (2026-11-26; wish of the project owner, implementation details by the coding agent; extends ADR-011, ADR-018, ADR-026 and ADR-032, implements PD-014)  
**Applies to:** Panda Garden v1

## Context
The project owner wants several profiles on the same PC. So far the app had exactly one local data set: one IndexedDB database `panda-garden` and flags in `localStorage`.

## Decision
- Every profile has its own IndexedDB database.
  - The first profile (`standard`) keeps `panda-garden`. Existing data thus belong to the first profile without migration.
  - Further profiles are called `panda-garden-profile-<uuid>`.
- The list and the active profile are stored in `localStorage` (`panda-garden:profiles`, `panda-garden:active-profile`), because the app must know before anything else which database to open (`state/bootstrap.ts`).
  - Faulty entries are ignored. The first profile always exists.
  - Databases without a list entry are taken up again at start (`findOrphanedProfileIds`).
- **Switching:** the app writes everything pending (`storageController().flush()`), sets the active profile and reloads. The stores are singletons created once from the loaded data (ADR-026). A reload safely separates the data of two profiles; no component can still hold data of the old profile.
- **Settings:** `readFlag`/`writeFlag` have a scope.
  - Learning settings apply per profile (prefix `profile-<id>:`; the first profile keeps the previous keys).
  - „Bewegung reduzieren“ (Reduce motion) applies to the device.
- **Deleting:** `indexedDB.deleteDatabase`, then the profile's settings are removed.
  - The active and the first profile cannot be deleted.
  - If the database is open in another tab (`blocked`), the app reports it and keeps the list entry.
- **Limits:** at most 20 profiles; names with 1–30 characters, unique ignoring upper and lower case.
- **UI:** section „Profile“ (Profiles) in „Einstellungen und Hilfe“ (Settings and help): create, rename, switch, delete with confirmation. The header shows „Profil: ‹Name› – wechseln“ (Profile: ‹name› – switch) as soon as there is a second profile.

## Alternatives
- **Profile ID in every record of one shared database:** rejected. Every query, import and backup would have to filter, and one bug would mix the data of two children. Separate databases separate safely and need no migration.
- **Switching without reload:** rejected. All stores, sessions and editors would have to be rebuilt. A reload is simple, fast and safe.
- **Password protection:** rejected (non-goal "no multi-user account", target group children on a family or school device). The settings say explicitly that profiles are no protection.

## Consequences
- New modules `platform/profiles.ts`, `state/profiles.ts`, `ui/settings/ProfilesSection.tsx`, `ui/settings/ProfileChip.tsx`.
- A backup contains only the active profile. An import goes into the active profile.

## Evidence
- `src/state/profiles.test.ts`: profile list and fallback to the first profile; settings per profile and per device; recovering lost profiles; creating, renaming, switching with saving first, deleting including the database.
- E2E `e2e/profiles.spec.ts`: two profiles with separate learning paths, switching back and forth, deleting.

## History
- Recorded 2026-11-26 as "Local profiles and resetting the learning path".
- Split on 2026-11-26: resetting the learning path → ADR-084.
