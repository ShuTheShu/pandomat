# ADR-019: Project structure and module boundaries

**Status:** Accepted (2026-11-25; delegated to the coding agent and approved by the project owner – product/architecture decision, not proof of implementation)  
**Applies to:** Pandomat v1

## Context
ADR-002 requires a framework-free core engine, `AGENTS.md` names `core` and `simulation`, and `architecture.md` only names layers. Without fixed directories, module boundaries cannot be checked and coding guidelines cannot be written.

## Decision
A single pnpm package (no monorepo) with the following modules under `src/`:

| Module | Content | May import |
|---|---|---|
| `core/` | World, sensors, actions, automaton model and commands, validation, diagnostics, limits, canonical serialization | nothing except `core/` |
| `simulation/` | Step function, run state machine, history, level checker | `core/` |
| `persistence/` | Generated schema validators, import/export, migrations, hashing, IndexedDB repositories | `core/`, `simulation/` (types only) |
| `platform/` | Web and Capacitor adapters (files, sharing, lifecycle, back button) behind interfaces | `core/` (types only) |
| `i18n/` | Dictionary `de.json`, `t()`, formatting | `core/` (types only) |
| `state/` | Zustand stores, use cases, undo/redo, navigation | `core/`, `simulation/`, `persistence/`, `platform/`, `i18n/`, `content/` |
| `render/` | PixiJS world renderer, reads snapshots only | `core/` (types only), `assets/` |
| `ui/` | React components | `state/`, `render/`, `i18n/`, `core/` |
| `assets/` | Own production graphics with provenance | – |
| `content/` | Shipped content (built-in levels, from M5) as validated JSON data | `core/` (types only) |
| `app/` | Entry point and composition | everything |

`core/` and `simulation/` are checked with a separate `tsconfig.core.json` (`lib: ["ES2023"]`, `types: []`; written as ES2022 until 2026-11-28, see History), so DOM, Node and framework APIs do not compile there. Tests: unit tests as `*.test.ts` next to the code, golden adapters in `tests/golden/`, integration in `tests/integration/`, architecture tests in `tests/architecture/`, E2E in `e2e/`.

## Alternatives
- pnpm workspace with one package per layer: hard boundaries, but more build configuration without benefit for a single-app project.
- Unregulated folders: boundaries erode unnoticed.

## Consequences
Boundaries are enforced twice: ESLint `no-restricted-imports` per directory, and an architecture test that evaluates imports with the TypeScript compiler API (no extra dependency). New modules require an addition to this table.

## Evidence
The architecture test fails on every forbidden edge; `tsc -p tsconfig.core.json` runs in CI.

## History
- Translated to English on 2026-11-26.
- 2026-11-28 (quality round, editorial): `tsconfig.core.json` has used `lib: ["ES2023"]` since M1; the text said ES2022.
