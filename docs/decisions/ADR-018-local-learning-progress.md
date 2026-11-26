# ADR-018: Locally stored learning progress

**Status:** Accepted (product/architecture decision, not proof of implementation)  
**Applies to:** Panda Garden v1

## Context
The application should work without sign-in or server. Learners still need a lasting overview of started and completed tasks.

## Decision
Progress is stored locally in IndexedDB. An entry is bound to a stable level ID and revision and has one of the statuses `notStarted`, `inProgress`, `completed`. `completed` requires successful execution of all required test worlds. Progress and the project work state are kept separately. A revised level is not automatically considered completed. An explicit backup export/import also covers progress and handles conflicts without silent overwriting.

## Alternatives
- No progress: less complexity, worse orientation.
- Backend/cloud: works across devices, but costs accounts, privacy and infrastructure.

## Consequences
- Versioned storage schema, migration and recovery tests.
- Clear notice: losing the device or deleting app data can destroy local data.
- No telemetry, no cross-device synchronization in version 1.

## Evidence
Acceptance cases PROG-01 to PROG-08; migration and backup conflict tests.

## History
- Translated to English on 2026-11-26.
- Progress status transitions: ADR-031; revision rule: ADR-055.
