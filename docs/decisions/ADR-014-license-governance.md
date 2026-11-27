# ADR-014: License and asset governance

**Status:** Accepted (product/architecture decision, not proof of implementation)  
**Applies to:** Panda Garden v1

## Context
Source code and assets should be created independently; many libraries and Android tools bring separate license obligations.

## Decision
No root LICENSE until a project license is explicitly chosen. Document every installed npm/Android dependency with version, SPDX identifier, source, notices and runtime/dev classification; asset provenance per file.

## Alternatives
Unchecked dependencies, or blanket MIT for everything: legal and compliance risk.

## Consequences
License audit in CI; check transitive licenses and Android Gradle dependencies after the lockfile is chosen; avoid React Flow Pro.

## Evidence
CI license report and notice reconciliation; an unknown/restricted dependency leads to a documented blocker.

## History
- Translated to English on 2026-11-26.
- 2026-11-27: the project license is chosen (PD-039, [`project-license.md`](../legal/project-license.md)); the root `LICENSE` now exists, and `tools/validate_bundle.py` checks `REUSE.toml` against `LICENSES/` instead of the absence of `LICENSE`.
