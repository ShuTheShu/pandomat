# Security, privacy and recovery

**Status: normative** (fulfills `requirements.md` §M). Basis: PD-004, PD-007, ADR-011, ADR-021, ADR-025, ADR-026, ADR-064, ADR-066, ADR-093, ADR-095.

## Threat model

Pandomat has no backend, no accounts and no network communication apart from loading the app itself. The relevant risks are therefore **manipulated exchange files** (levels, packs, projects, backups from third parties), **data loss** on the device and **accidental overwriting** during import.

## Imported files

1. Check the file size before reading (PD-007), then `JSON.parse` – never `eval`, `new Function`, dynamic `import()` or HTML interpretation.
2. Check nesting depth and counts, then schema (Ajv standalone), migration, semantic validation. IDs never name a member of `Object.prototype` (`constructor`, `toString`, …): the app keys records by ID, and such an ID would make lookups return inherited functions (ADR-095). The shared ID pattern (schema `common-v1` `$defs.id`, `ID_PATTERN` in `src/core/limits.ts`, navigation, Python check) rejects them, and the lookup of reference solutions reads own keys only.
3. All texts from files (titles, descriptions, hints, names) are rendered only as text; no `dangerouslySetInnerHTML`, no Markdown/HTML rendering in v1.
4. Conflicts (same ID) are never resolved silently: keep, import as a copy, or replace after explicit confirmation. Built-in levels cannot be replaced (PD-008). A project for a level that already has a program in this profile has the status `levelProgram`: „Vorhandenes behalten“ (Keep existing) is the default, „Vorhandenes ersetzen“ (Replace existing) removes the current program first; a copy is not offered, because the newest project would become the level's program anyway.
5. Faulty files are rejected completely; there is no partial import within a document. For packs and backups, the preview shows the status of each item.

Malicious fixtures (too large, too deep, wrong format, unknown version, script-like texts) belong in the test suite (ADR-012).

## Content Security Policy

Target for the web build: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'self'` – **without `unsafe-eval`**. Implemented in M6 (ADR-033) as a `<meta>` tag (additionally `manifest-src 'self'`, `form-action 'none'`); there is no `frame-ancestors`, because other pages may embed the app (PD-040); the same policy as an HTTP header is recommended, not required (`docs/development/deployment.md`, ADR-078). If a library still needs `unsafe-eval` (e.g. a PixiJS code path), its CSP-safe mode is used first (for PixiJS the `pixi.js/unsafe-eval` import); otherwise the exception is documented here.

## Privacy

No analytics, no telemetry, no third-party SDKs, no external fonts or CDNs. All data stays in IndexedDB on the device. Users create exports deliberately; level packs contain no learning results (PROG-08).

## Profiles (PD-014, ADR-042)

Profiles separate the data of several children on one device. They are **not access protection**: no password, anyone at the device can open any profile. Each profile has its own IndexedDB database (`pandomat` for the first profile, `pandomat-profile-<id>` for further ones). The list and the active profile are stored in `localStorage`. If the list is lost, the app finds existing profile databases again at startup (`indexedDB.databases()`, where available). Deleting a profile deletes its database; if it is open in another tab, the app reports this and deletes nothing.

## Data loss and recovery

- **Autosave:** valid documents are saved after 1 s of inactivity (debounce) and immediately on `visibilitychange`/`pagehide` (on Android also on app pause, with M8). Saving is transactional per document; an aborted write leaves the previous version intact.
- **Recent versions:** for each project and custom level, the last 5 saved versions are kept (a new version at most every 2 minutes, ADR-063); „Frühere Version wiederherstellen“ (Restore earlier version) in the project library.
- **Damaged entries:** records that fail validation when loaded (including records whose ID names an `Object.prototype` member) are moved to a quarantine area in one transaction, never deleted (if the move fails, the record stays where it was); the app still starts and offers to export the quarantine as a file (ADR-064).
- **Programming errors:** an error while rendering a page shows a rescue screen instead of a blank page, with „Zur Startseite“ (To the start page), „Seite neu laden“ (Reload page) and „Backup exportieren“ (Export backup); the error is logged to the console. A failed start-up shows a screen that offers reloading (ADR-093).
- **Persistent storage:** `navigator.storage.persist()` is requested (ADR-026); the result and a note on clearing browser data, uninstalling and switching devices are shown in the settings and before the first save.
- **Backup:** a full backup (`.pmbackup.json`) is available at any time via the settings; the app does not nag, but shows the date of the last backup.
- **Migration and downgrade:** migrations run before the workspaces start. The database layout is still at its first version, so no layout migration exists yet; the first one must create an internal backup of the old database before it changes anything (ADR-032, `DB_VERSION` in `src/persistence/database.ts`). Document migrations (`schemaVersion`) are pure functions on a copy and never touch stored data. A database newer than the app leads to read-only mode (ADR-065).

## Android

No signing keys, keystores or `local.properties` in Git (`.gitignore`). No storage permissions; export via the share menu (ADR-025). Debug builds are not intended for distribution.
