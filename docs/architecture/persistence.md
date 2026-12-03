# Persistence

All data stays on the device: documents in IndexedDB, a few small values in localStorage, and files
that the user exports or imports. There is no server. This page covers the storage layout, how
changes reach it, what happens at start-up, how untrusted data is checked, and how import, export
and backup work. Main decisions: [ADR-011](../decisions/ADR-011-offline-first.md),
[ADR-021](../decisions/ADR-021-schema-validation-and-migrations.md),
[ADR-025](../decisions/ADR-025-file-import-export.md),
[ADR-026](../decisions/ADR-026-pwa-update-strategy.md),
[ADR-032](../decisions/ADR-032-storage-exchange-and-recovery.md),
[ADR-042](../decisions/ADR-042-local-profiles.md).

## Where data lives

| Data | Storage | Code |
|---|---|---|
| Projects, custom levels, reference solutions, progress, earlier versions, quarantine, meta | IndexedDB, one database per profile | [`persistence/database.ts`](../../src/persistence/database.ts) |
| Profile list and active profile | localStorage `pandomat:profiles`, `pandomat:active-profile` | [`platform/profiles.ts`](../../src/platform/profiles.ts) |
| Flags of the profile (lesson seen, help seen, onboarding, guide-bar explanation seen, more acceptor help) and the outfit (`panda-outfit`) | localStorage `pandomat:<profile scope><name>` | [`platform/preferences.ts`](../../src/platform/preferences.ts) |
| Device flag „Bewegung reduzieren“ (reduce motion), shared by all profiles | localStorage `pandomat:<name>` (scope `device`) | [`state/motion.ts`](../../src/state/motion.ts) |
| Device preference „Garten“ (garden style, PD-068) as JSON, shared by all profiles | localStorage `pandomat:garden-style` (scope `device`) | [`state/garden-style.ts`](../../src/state/garden-style.ts) |
| Built-in levels, path, lessons | shipped in the bundle, read-only | [`src/content/`](../../src/content/) |
| Undo history, debugger runs, level session state | memory only | [`src/state/`](../../src/state/) |

The profile list is in localStorage because the app must know which database to open before
anything else starts. The first profile (`standard`) keeps the original database name
`pandomat`, so data from before profiles existed needs no migration; other profiles use
`pandomat-profile-<id>`.

### IndexedDB layout (database version 1)

| Object store | Key | Value |
|---|---|---|
| `projects` | `id` | `ProjectDocument` |
| `levels` | `id` | custom `Level` |
| `references` | `levelId` | `ReferenceSolution` of a custom level |
| `progress` | `[levelId, levelRevision]` | `ProgressRecord` |
| `versions` | auto-increment, index `byDocument` on `documentKey` (`project:<id>`, `level:<id>`) | `StoredVersion` with `savedAt` and the document |
| `quarantine` | auto-increment | `QuarantineEntry`: original store, raw value, diagnostics, time |
| `meta` | string key | `activeSandboxId`, `lastBackupAt`, `dataNoticeDismissed`, `persistenceRequestedAt` |

Every document is written in its own transaction. Writing a project or custom level also records a
version in the same transaction when the newest version is at least `VERSION_INTERVAL_MS` (2 minutes)
old, keeping `VERSIONS_KEPT` (5) per document for „Frühere Version wiederherstellen“ (restore an
earlier version, [`VersionList.tsx`](../../src/ui/files/VersionList.tsx)).

## Start-up

Stored data is opened, migrated and validated before any workspace renders, so no component ever
sees half-loaded or invalid data.

```mermaid
sequenceDiagram
  participant Main as app/start.tsx
  participant Boot as state/bootstrap.ts
  participant Prof as platform/profiles.ts
  participant Repo as persistence/database.ts
  participant IDB as IndexedDB
  participant Hooks as state/hooks.ts
  participant SW as app/pwa.ts
  Main->>Boot: bootstrapAppState()
  Boot->>Prof: readProfiles(), findOrphanedProfileIds()
  Prof-->>Boot: active profile id
  Boot->>Boot: setPreferenceScope(profile)
  par open database
    Boot->>Repo: openRepository(databaseName(profile))
    Repo->>IDB: openDB(name, DB_VERSION, upgrade)
    Repo->>IDB: read every store, validate every record
    Repo-->>Boot: writable, readOnly or unavailable, with LoadedData
  and storage status
    Boot->>Boot: isStoragePersisted()
  end
  Boot->>Hooks: initializeAppState(mode, data, repository)
  Hooks->>Hooks: create stores, connectPersistence()
  Boot->>Boot: onAppHidden(flush)
  alt bootstrap resolved
    Boot-->>Main: resolved
    Main->>SW: registerServiceWorker()
    Main->>Main: render ErrorBoundary around App
  else bootstrap rejected
    Boot-->>Main: error
    Main->>Main: console.error, render ErrorScreen (reload only)
  end
```

- **Start-up failure.** A rejected bootstrap (a programming error or a broken browser store) shows
  a screen with „Seite neu laden“ instead of a blank page; there is no backup button, because the
  stores were never created ([ADR-093](../decisions/ADR-093-error-boundary-and-start-failure-screen.md)).
- **Orphaned profiles.** If localStorage was cleared but `pandomat-profile-*` databases still
  exist, `findOrphanedProfileIds` lists them again instead of losing them silently.
- **Storage modes** (`StorageMode` in [`state/storage.ts`](../../src/state/storage.ts)):
  `writable`; `readOnly` when the database was written by a newer app version (`VersionError`):
  data is shown and can be exported, nothing is written; `unavailable` without IndexedDB: work stays
  in memory; `memory` for tests and tools. The header and the settings say which mode is active
  ([`StorageStatus.tsx`](../../src/ui/StorageStatus.tsx)).

## Validation on read and quarantine

`readAll` in [`database.ts`](../../src/persistence/database.ts) passes every stored record through
`readValue(record, { mode: 'stored' })` from [`import.ts`](../../src/persistence/import.ts), the same
check used for files. Progress and reference records are wrapped in a minimal backup document so the
backup schema can check them.

```mermaid
flowchart LR
  rec["stored record"]
  check["readValue in mode stored<br/>format, version, schema, semantics"]
  ok{"valid?"}
  use["LoadedData for the stores"]
  q["move to quarantine store<br/>(read-only mode: list only)"]
  ui["Settings: count, save as<br/>quarantaene.json, delete"]
  rec --> check --> ok
  ok -->|"yes"| use
  ok -->|"no"| q --> ui
```

Records that fail are moved, never deleted, so nothing is lost because of a bug in a validator.
`quarantineInvalid` adds the quarantine entry and deletes the original record in **one**
transaction over the data store and `quarantine`: if the quarantine cannot be written (for example
`QuotaExceededError`), the transaction is aborted, the record stays where it was, and the app starts
in the `unavailable` mode for this session; the next start tries again (tested in
[`database.test.ts`](../../src/persistence/database.test.ts)). Until 2026-11-28 the two writes were
separate transactions, and a failed quarantine write lost the record. This includes records whose id names an `Object.prototype` member (`constructor`, `toString`, …):
the shared id pattern rejects them, because id-keyed lookups would otherwise return inherited
functions ([ADR-095](../decisions/ADR-095-ids-never-name-object-prototype-members.md)). The
*stored* mode is more lenient than *exchange*: custom levels may have level errors and automata may
have semantic errors (overlaps, missing rules), because both are work in progress; structure and
worlds must still be valid.

## Autosave

Writes are driven by store changes, not by explicit "save" calls.

```mermaid
flowchart TD
  change["store change<br/>progress, level library,<br/>project library, storage meta"]
  diff["persistence-sync.ts<br/>diff by key: changed or removed"]
  schedule["storage.schedule(key, write)<br/>later write with same key replaces earlier"]
  timer["debounce 1 s"]
  flush["flush()"]
  write["write each queued document<br/>repository.put... or delete..."]
  result{"all writes<br/>succeeded?"}
  saved["status saved, lastSavedAt"]
  retry["status error,<br/>failed writes stay queued"]
  triggers["app hidden or closed,<br/>before export, before update reload,<br/>before profile switch, after resets"]

  change --> diff --> schedule --> timer --> flush
  triggers --> flush
  flush --> write --> result
  result -->|"yes"| saved
  result -->|"no"| retry
```

- [`persistence-sync.ts`](../../src/state/persistence-sync.ts) subscribes to the progress, level
  library, project library and storage stores and compares records by reference. Because documents
  are immutable, an unchanged document is the same object and produces no write.
- The workspace writes editor changes into the project library (`upsert`) only when the document
  changes. A project is therefore created by its first change, not when an empty editor opens.
- The storage controller ([`storage.ts`](../../src/state/storage.ts)) serialises flushes, keeps the
  queue per key and exposes `status` (`saved`, `pending`, `saving`, `error`) for the header. The
  debounced write takes one batch; an explicit `flush()` also writes what changed while it was
  writing and resolves `false` while a write failed (its cause goes to the console). A failed write
  stays queued and is retried with the next change or flush, unless a newer change of the same
  document replaces it.
- Callers that reload the page check the result: the profile switch and the update reload
  (`activate` in [`app/pwa.ts`](../../src/app/pwa.ts)) do not reload after a failed flush, because
  the queued changes exist only in memory. Until 2026-11-28 they reloaded anyway and lost them.
- After the first successful write it asks `navigator.storage.persist()` once and does **not** wait
  for the answer: Firefox shows a prompt, and an unanswered prompt must not block saving or export.

## Import

Imported files are untrusted. Every file goes through the same chain
([`import.ts`](../../src/persistence/import.ts)); a file is accepted or rejected as a whole.

```mermaid
flowchart LR
  size["size<br/>before reading"]
  depth["nesting depth<br/>text scan"]
  parse["JSON.parse"]
  format["format<br/>known kind?"]
  version["schemaVersion<br/>migrate or reject"]
  schema["Ajv standalone<br/>schema validator"]
  semantic["semantic checks<br/>validateLevel, validateWorld,<br/>automatonStructureErrors"]
  doc(["typed document"])
  size --> depth --> parse --> format --> version --> schema --> semantic --> doc
```

- Size limits (PD-007): backups up to 50 MiB, every other kind up to 5 MiB, even when a backup would
  have been accepted. Depth is limited to 32 before parsing, so deeply nested input cannot exhaust the
  parser. At most 20 diagnostics are reported.
- Schema validators are generated ahead of time from [`fixtures/schemas/`](../../fixtures/schemas/)
  by [`tools/build-schemas.mjs`](../../tools/build-schemas.mjs) as plain ESM without `eval` or
  `new Function`, so validation works under the CSP ([build-and-delivery.md](build-and-delivery.md)).
- *Exchange* mode (levels, packs, projects, worlds): levels must be free of errors, worlds valid;
  automata in projects only need a valid structure. *Stored* mode (backups, IndexedDB) allows drafts.

After the checks, the UI never writes directly. [`ImportFlow.tsx`](../../src/ui/files/ImportFlow.tsx)
asks [`import-plan.ts`](../../src/state/import-plan.ts) for a plan and shows it for review:

```mermaid
sequenceDiagram
  actor User
  participant Btn as FileImportButton
  participant Files as state/files.ts
  participant Imp as persistence/import.ts
  participant Flow as ImportFlow
  participant Plan as state/import-plan.ts
  participant Stores as library, projects, progress
  User->>Btn: choose file
  Btn->>Files: readImportFile(file, expected kinds)
  Files->>Imp: checkFileSize, readDocument
  Imp-->>Files: document or diagnostics
  Files-->>Flow: typed document
  Flow->>Plan: planImport(source, stores)
  Plan-->>Flow: items with status new, identical, conflict, builtIn, levelProgram
  Flow-->>User: list with default choices
  User->>Flow: adjust choices, confirm Importieren
  Flow->>Plan: applyImport(plan, choices)
  Plan->>Stores: putCustom, setReference, upsert, merge
  Stores-->>Flow: outcome counts
```

- Item status is decided by comparing canonical forms. Defaults never overwrite: `new` → add,
  `identical` → skip, `conflict` → keep the local version (copy or replace on request), `builtIn` →
  copy, because built-in levels are read-only (PD-008).
- `levelProgram`: a project with a new id for a level that already has a program in this profile
  (`levelProjectFor`; the newest project of a level is its program). Choices are only „Vorhandenes
  behalten“ (skip, the default) and „Vorhandenes ersetzen“, which removes the current program before
  adding the imported one; a copy would become the program as well. If the canonical automata are
  equal, the item is `identical` instead. Sandbox projects never get this status.
- Replacing a custom level whose success rules differ never reuses a revision; copies get new ids,
  and level projects in the same file are remapped to the copied level ids.
- Progress from a backup is merged with `mergeProgress`, which never loses a completion.
- After applying, the autosave writes the changed stores; affected level sessions and the sandbox are
  reloaded so no open editor writes stale data back.

## Export and backup

`exportDocument` in [`state/files.ts`](../../src/state/files.ts) first flushes the write queue, so the
file matches what the user sees, then serializes canonically and offers a download:

- `serializeDocument` ([`export.ts`](../../src/persistence/export.ts)) writes canonical JSON with
  two-space indentation; `fileName` builds `<slug>.<suffix>` from the title (ASCII, German umlauts
  transliterated), for example `vor-dem-felsen.pmlevel.json`.
- `saveTextFile` ([`platform/files.ts`](../../src/platform/files.ts)) uses a Blob and a download link.
  The Android variant (Capacitor Filesystem and Share) is **planned**.
- A full backup (`createBackup` in [`state/backup.ts`](../../src/state/backup.ts)) contains all
  projects, custom levels, reference solutions and progress of the active profile. It is imported
  through the same review flow. Levels with errors cannot be exported as single files; the button is
  disabled and says why.

## Profiles

Switching profile (`switchTo` in [`state/profiles.ts`](../../src/state/profiles.ts)) flushes pending
writes, stores the new active id and reloads the app, which then opens the other database. If the
flush fails, it stays on the current profile and reports the problem `unsaved`. Deleting a
profile deletes its database (`blocked` while another tab has it open) and its preference keys. The
first profile cannot be deleted. „Lernpfad zurücksetzen“ (reset the learning path) removes level
projects and progress of the active profile, clears the profile's "seen" flags (PD-065; settings
such as the outfit stay) and flushes at once.

## Migrations

There are two independent version numbers:

- **Document schema versions** (`schemaVersion` in every file and record). `readValue` applies the
  pure `vN → vN+1` steps registered in [`migrations.ts`](../../src/persistence/migrations.ts) before
  schema validation and rejects versions newer than `SCHEMA_VERSIONS`. All formats are at version 1,
  so the registry is empty; the first format change adds its step together with before/after
  fixtures.
- **Database version** (`DB_VERSION = 1`). The `upgrade` callback of `openRepository` creates the
  stores. A later version must back up the data before migrating (ADR-032). A database newer than the
  app opens read-only.
