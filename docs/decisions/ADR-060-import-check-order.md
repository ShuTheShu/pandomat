# ADR-060: Fixed check order for imported files

**Status:** Accepted (2026-11-25; delegated to the coding agent and approved by the project owner – detailed decision within PD-007, ADR-021, ADR-025 and `security-and-recovery.md`)  
**Applies to:** Panda Garden v1

## Context
Imported files are untrusted. PD-007 requires the size check before `JSON.parse` and depth and counts before any further processing; ADR-021 requires standalone validators without `eval`.

## Decision
- **Check chain on import:** size (before reading) → nesting depth (text scan before `JSON.parse`) → `JSON.parse` → format → version/migration → schema (JSON Pointer in the error) → semantics.
- **Size:** backups may be 50 MiB; every other recognized file at most 5 MiB, even if a backup would have been allowed.
- **Validators:** `tools/build-schemas.mjs` generates Ajv standalone code from `fixtures/schemas` (not in Git). Despite `esm`, Ajv emits two CommonJS `require` calls for runtime helpers; the generator replaces them with embedded pure functions (counting in code points, deep JSON comparison) and aborts if `require`, `eval` or `new Function` remain. `date-time` is checked with a regular expression, without `ajv-formats`.

## Alternatives
No alternatives were recorded.

## Consequences
A broken or hostile file is rejected at the cheapest step that detects it; the error names the JSON Pointer.

## Evidence
`src/persistence/import.test.ts` (manipulated files, migration, roundtrip); `e2e/persistence.spec.ts` (broken files).

## History
- Split from ADR-032 on 2026-11-26.
