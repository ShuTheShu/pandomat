# ADR-002: Framework-independent core engine

**Status:** Accepted (product/architecture decision, not proof of implementation)  
**Applies to:** Panda Garden v1

## Context
Rendering and editor frameworks change faster than formal game rules. Reference tests need an identical headless engine.

## Decision
The core contains only TypeScript data types and pure simulation/validation functions; no React, PixiJS, Flow or Capacitor imports. The UI connects through typed commands/selectors.

## Alternatives
- Game rules in React components: fast initial development, hard to test.
- Duplicate implementation for runner and UI: inconsistency.

## Consequences
Clear dependency direction; speed and animation controls do not change the semantics.

## Evidence
Import ban via lint/architecture test, and identical golden results in headless and UI runs.

## History
- Translated to English on 2026-11-26.
