# ADR-024: Navigation without a router library

**Status:** Accepted (2026-11-25; delegated to the coding agent and approved by the project owner – product/architecture decision, not proof of implementation)  
**Applies to:** Panda Garden v1

## Context
The app has five areas („Lernen“ (Learn), „Sandbox“, „Level erstellen“ (Create level), „Projekte“ (Projects), „Einstellungen/Hilfe“ (Settings/Help)) and, on phones, subviews (world, table, graph, debugger). It runs as a PWA without server rewrites and in the Capacitor WebView; Android needs the back button.

## Decision
- Navigation is a typed state in the store (a discriminated union per area), synchronized with `location.hash` (e.g. `#/learn/L01-vor-dem-felsen/table`). Path segments are stable English identifiers; visible labels come from i18n.
- Browser back/forward and reload restore the view; invalid hashes lead to the start view with a notice.
- Android back via `@capacitor/app` (`backButton`): close an open dialog → previous view → in the start view, confirm before exiting. Thanks to autosave there are no unsaved changes; running simulations are paused.

## Alternatives
- React Router or similar: an extra dependency for a few routes.
- History API paths: require a server fallback, problematic offline.

## Consequences
New dependency `@capacitor/app` (ADR-027). Deep links to levels work on the web.

## Evidence
E2E: reload keeps the view, back navigation; emulator: the back button closes a dialog, switches the view and asks before exiting.

## History
- Translated to English on 2026-11-26.
