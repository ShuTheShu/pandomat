# Security, privacy and recovery

**Status: normative** (fulfills `requirements.md` §M). Basis: PD-004, PD-007, ADR-011, ADR-021, ADR-025, ADR-026.

## Threat model

Panda Garden has no backend, no accounts and no network communication apart from loading the app itself. The relevant risks are therefore **manipulated exchange files** (levels, packs, projects, backups from third parties), **data loss** on the device and **accidental overwriting** during import.

## Imported files

1. Check the file size before reading (PD-007), then `JSON.parse` – never `eval`, `new Function`, dynamic `import()` or HTML interpretation.
2. Check nesting depth and counts, then schema (Ajv standalone), migration, semantic validation.
3. All texts from files (titles, descriptions, hints, names) are rendered only as text; no `dangerouslySetInnerHTML`, no Markdown/HTML rendering in v1.
4. Conflicts (same ID) are never resolved silently: keep, import as a copy, or replace after explicit confirmation. Built-in levels cannot be replaced (PD-008).
5. Faulty files are rejected completely; there is no partial import within a document. For packs and backups, the preview shows the status of each item.

Malicious fixtures (too large, too deep, wrong format, unknown version, script-like texts) belong in the test suite (ADR-012).

## Content Security Policy

Target for the web build: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'` – **without `unsafe-eval`**. Implemented in M6 (ADR-033) as a `<meta>` tag (additionally `manifest-src 'self'`, `form-action 'none'`); `frame-ancestors` only works as an HTTP header and is set at hosting time (header values in `docs/development/deployment.md`, ADR-036). If a library still needs `unsafe-eval` (e.g. a PixiJS code path), its CSP-safe mode is used first (for PixiJS the `pixi.js/unsafe-eval` import); otherwise the exception is documented here.

## Privacy

No analytics, no telemetry, no third-party SDKs, no external fonts or CDNs. All data stays in IndexedDB on the device. Users create exports deliberately; level packs contain no learning results (PROG-08).

## Profiles (PD-014, ADR-042)

Profiles separate the data of several children on one device. They are **not access protection**: no password, anyone at the device can open any profile. Each profile has its own IndexedDB database (`panda-garden` for the first profile, `panda-garden-profile-<id>` for further ones). The list and the active profile are stored in `localStorage`. If the list is lost, the app finds existing profile databases again at startup (`indexedDB.databases()`, where available). Deleting a profile deletes its database; if it is open in another tab, the app reports this and deletes nothing.

## Data loss and recovery

- **Autosave:** valid documents are saved after 1 s of inactivity (debounce) and immediately on `visibilitychange`/app pause. Saving is transactional per document; an aborted write leaves the previous version intact.
- **Recent versions:** for each project and custom level, the last 5 saved versions are kept (a new version at most every 2 minutes, ADR-032); „Frühere Version wiederherstellen“ (Restore earlier version) in the project library.
- **Damaged entries:** records that fail validation when loaded are moved to a quarantine area, not deleted; the app still starts and offers to export the quarantine as a file.
- **Persistent storage:** `navigator.storage.persist()` is requested (ADR-026); the result and a note on clearing browser data, uninstalling and switching devices are shown in the settings and before the first save.
- **Backup:** a full backup (`.pgbackup.json`) is available at any time via the settings; the app does not nag, but shows the date of the last backup.
- **Migration and downgrade:** migrations run before the workspaces start; beforehand, an internal backup of the old database version is created automatically. A database newer than the app leads to read-only mode (ADR-026).

## Android

No signing keys, keystores or `local.properties` in Git (`.gitignore`). No storage permissions; export via the share menu (ADR-025). Debug builds are not intended for distribution.
