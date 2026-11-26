# ADR-016: Level editor open to everyone as a separate mode

**Status:** Accepted (product/architecture decision, not proof of implementation)  
**Applies to:** Panda Garden v1

## Context
Panda Garden serves both self-directed learning and creating classroom tasks. Role or account management would be needlessly complex for the offline-first application.

## Decision
Everyone can use the separate mode „Level erstellen“ (Create level) without unlocking. It covers the world, metadata, success criteria, test worlds, preview, validation and file import/export. Bundled levels are read-only and can be edited only via „Als eigenes Level kopieren“ (Copy as own level). Authoring tools stay hidden in the normal learning views.

## Alternatives
- Teachers only: requires role management and hinders free experimentation.
- Level editor always visible: overloads the learning interface.

## Consequences
- Separate navigation, write-protection check and copy function.
- One data model for built-in and custom content; origin and revision remain traceable.
- All visible test worlds can run in the same debugger; definition and simulation snapshot stay separate.

## Evidence
Acceptance cases EDIT-01 to EDIT-05 (web and Android emulator).

## History
- Translated to English on 2026-11-26.
