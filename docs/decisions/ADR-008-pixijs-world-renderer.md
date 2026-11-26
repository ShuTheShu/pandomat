# ADR-008: PixiJS for the world view

**Status:** Accepted (product/architecture decision, not proof of implementation)  
**Applies to:** Panda Garden v1

## Context
Small two-dimensional grid worlds should have smooth animations and their own high-quality illustration.

## Decision
Use PixiJS as a pure renderer for the world, objects and animation state. Engine and editor semantics stay independent.

## Alternatives
- SVG only: possible for a prototype, less attractive for a richer sprite world.
- Phaser: unnecessary additional game-engine logic.

## Consequences
Test WebGL/fallback behavior on mobile WebViews; production assets as separate files; 20×20 zoom/pan.

## Evidence
Visual regression in 4 directions/20×20, Android emulator rendering, the same core without PixiJS.

## History
- Translated to English on 2026-11-26.
