# ADR-012: Versioned JSON exchange formats

**Status:** Accepted (product/architecture decision, not proof of implementation)  
**Applies to:** Panda Garden v1

## Context
Worlds, levels and projects are shared offline; later schema changes are foreseeable.

## Decision
Separate, explicit `format` identifiers and `schemaVersion` for World/Level/Project/Pack/Backup, schema validation and migration paths.

## Alternatives
- Unversioned JSON: migration breaks.
- Executable JS level definitions: security risk.

## Consequences
Stable IDs, level revisions, limited import size, no dynamic code execution.

## Evidence
Roundtrips, version errors, migration and malicious import fixtures.

## History
- Translated to English on 2026-11-26.
