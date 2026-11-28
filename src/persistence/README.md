# `src/persistence` – data and exchange

- `hash.ts`: content hashes over canonical forms (ADR-020).
- `generated/validators.js`: Ajv standalone validators from `fixtures/schemas`, generated with `pnpm schemas:build` (ADR-021). Not in Git; `typecheck`, `lint`, `test`, `dev` and the E2E build generate them beforehand.
- `documents.ts`: exchange and storage documents (world, level, project, pack, backup).
- `import.ts`: check chain for files and stored records: size → depth → `JSON.parse` → format → version/migration → schema → semantics. No `eval`, no partial import.
- `migrations.ts`: migration steps per format (currently all formats are at version 1).
- `export.ts`: canonically sorted, indented files and file names `<slug>.pm<type>.json` (`FILE_SUFFIXES` in `documents.ts`, e.g. `vor-dem-felsen.pmlevel.json`).
- `database.ts`: IndexedDB repository (`idb`) with versions, quarantine and read-only mode (ADR-032).

May import `core/` and types from `simulation/`.
