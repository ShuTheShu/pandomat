# ADR-079: The first complete web version is `1.0.0-rc.1`

**Status:** Accepted (2026-11-26; coding agent on behalf of the project owner, who released M7: „triff sinnvolle Entscheidungen“ – make sensible decisions)  
**Applies to:** Pandomat v1, web/PWA

## Context
M7 completes the web/PWA version. Not all release conditions can be met in this environment: there is no GitHub remote for a first CI run, and a manual screen-reader pass is not possible.

## Decision
- The web version is called **`1.0.0-rc.1`** (release candidate).
- Conditions for `1.0.0`:
  - the documented manual accessibility review (keyboard and screen reader, PD-010);
  - a first CI run on GitHub;
  - a publication according to `deployment.md` (ADR-078).
- Android (M8) gets its own versioning once the build exists.
- The version appears in „Einstellungen und Hilfe“ (Settings and help) and in backups (`appVersion`).

## Alternatives
- **Version `1.0.0` right away:** the manual accessibility review and the first CI run are missing; "done" without evidence contradicts `AGENTS.md`.

## Consequences
`package.json` carries `1.0.0-rc.1`. Because 1.0 is unpublished, new optional fields can still go into schema version 1 (ADR-073).

## Evidence
`package.json`; the version shown in the settings and stored in backups.

## History
- Split from ADR-036 on 2026-11-26.
- 2026-12-09: the second download package is `1.0.0-rc.2`, because the manual accessibility review is still open. Each further candidate counts up the same way until the conditions above are met.
