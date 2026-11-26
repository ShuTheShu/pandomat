# ADR-021: JSON Schema as the only structure source, validation and migrations

**Status:** Accepted (2026-11-25; delegated to the coding agent and approved by the project owner – product/architecture decision, not proof of implementation)  
**Applies to:** Panda Garden v1

## Context
`fixtures/schemas/` contains JSON Schemas; `dependencies.json` also listed `zod`. Two structure sources would drift apart. The `$id` values did not match the file names, so `$ref`s could not be resolved.

## Decision
- The JSON Schemas (draft 2020-12) in `fixtures/schemas/` are the **only** normative structure description. `$id` is `https://panda-garden.invalid/schemas/<file name>`; references are relative file names; schemas are referenced, never copied.
- The app validates with **Ajv** (MIT). The validators are generated at build time as standalone code (`pnpm schemas:build`), so no `new Function`/`eval` is needed at runtime and a Content Security Policy without `unsafe-eval` stays possible. The generated code is not committed.
- Semantic rules (occupancy, overlap, reachability, limits) are checked by `core` according to `diagnostics-and-run-status.md`.
- `zod` is not used.
- `schemaVersion` is an integer per format. Migrations are pure functions `migrate<Format>V<n>ToV<n+1>` in `persistence/migrations/` with before/after fixtures in `fixtures/migrations/`. Higher unknown versions are rejected with `UNSUPPORTED_SCHEMA_VERSION`.

## Alternatives
- zod as the source, generating JSON Schema from it: an extra dependency, and the fixtures would no longer be independent.
- Compiling Ajv at runtime: requires `unsafe-eval`.

## Consequences
New dependency `ajv` (runtime helper modules are bundled); document its license per ADR-027. The Python preflight checks `$id`/`$ref` consistency and validates fixtures if `jsonschema` is available.

## Evidence
All fixtures pass the schemas; malicious and oversized import fixtures are rejected; every migration has a fixture test.

## History
- Translated to English on 2026-11-26.
- New optional fields in schema version 1 before 1.0: ADR-073.
