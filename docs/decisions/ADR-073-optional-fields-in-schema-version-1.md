# ADR-073: New optional format fields stay in schema version 1 until 1.0 is published

**Status:** Accepted (2026-11-26; coding agent within the briefs of the project owner; recorded in PD-012)  
**Applies to:** Pandomat v1

## Context
ADR-012 and ADR-021 version every format with an integer `schemaVersion` and require migrations. M6.5 and later rounds added fields (`mode`, `metadata.story`, difficulty 0, acceptor fields, `blossoms[].kind`, `guide`). Version 1.0 has not been published; only the local release candidate `1.0.0-rc.1` exists.

## Decision
- New fields are added **optionally in schema version 1** as long as they are backward compatible and no version has been published.
- Older files stay valid, no migration is needed, and existing hashes stay unchanged (e.g. the default blossom kind `pink` is omitted from the canonical form, ADR-082).
- Only `1.0.0-rc.1` would reject new files (e.g. acceptor files) with `SCHEMA_VIOLATION`.
- A later incompatible change gets a real migration (ADR-021, ADR-032).

## Alternatives
- **New schema version 2 (with identity migration):** unnecessary effort before the first publication. The acceptor concept (`docs/concepts/acceptors-and-languages.md`) had recommended version 2 because it assumed an implementation after 1.0.

## Consequences
Applied to: `mode`, `metadata.story`, `difficulty` from 0 (ADR-072); acceptor fields and `blossoms[].kind` (ADR-083, ADR-082); `guide` (ADR-041); limits in `src/core/limits.ts` (`storyMaxLength`, `difficultyMin`/`difficultyMax`). `fixtures/schemas/level-v1.schema.json` was extended accordingly.

## Evidence
All fixtures pass the version-1 schemas (ADR-021); `python tools/validate_bundle.py`.

## History
- Precedent from ADR-035 (2026-11-26), applied again in ADR-040 and ADR-041 (2026-11-26). Merged into this record on 2026-11-26.
- 2026-12-09: applied to the criterion `noBlossomAt` (ADR-149).
