# ADR-011: Offline-first with IndexedDB

**Status:** Accepted (product/architecture decision, not proof of implementation)  
**Applies to:** Panda Garden v1

## Context
The learning environment should be usable in classrooms independently of network and user accounts.

## Decision
IndexedDB for the local library, work state and progress; PWA cache for the app shell; Capacitor for Android. Data backup and transparent storage risks.

## Alternatives
- Cloud accounts: privacy and complexity.
- File export only, without autosave: risk of data loss.

## Consequences
Consider the service worker update strategy, data migrations, restore and the app lifecycle.

## Evidence
Offline restart, project roundtrip, Android resume and conflict backup.

## History
- Translated to English on 2026-11-26.
