# ADR-137: The open app looks for a new version when it comes back and once an hour

**Status:** Accepted (2026-12-06; delegated to the coding agent after the project owner's report – detailed decision within ADR-026 and ADR-067)  
**Applies to:** Pandomat v1 (web/PWA build)

## Context
The browser looks for a new service worker only when a page is loaded (and on a few service worker events). The project owner uses Pandomat as an app on the iPhone home screen: iOS resumes such an app instead of loading it again, and a home-screen app has no reload button and no pull-to-refresh. So whether the newest version appeared was „ein Glücksspiel“ (a gamble): the notice „Neu laden“ of ADR-067 never came because nothing looked.

## Decision
- After the registration (`onRegisteredSW`), `watchForUpdates` in `src/app/pwa.ts` calls `registration.update()`
  - when the page becomes visible again (`visibilitychange`), at most once a minute (`RESUME_CHECK_GAP_MS`), and
  - once an hour while the page stays open (`UPDATE_CHECK_INTERVAL_MS`).
- It does not look while a version is already installing or when the browser reports no network. A failed look (offline, or the Cloudflare Access login of the closed test has run out, ADR-110) is silent; the next occasion looks again.
- A version found this way behaves like any other: it waits and is offered with „Neu laden“, which saves first (ADR-026, ADR-062, ADR-067). There is still no automatic reload and no new control.

## Alternatives
- **`registerType: 'autoUpdate'`:** would reload during editing (ADR-026).
- **A button „Nach neuer Version suchen“ in the settings:** a new control for something the app can do by itself; the version line (PD-074) already lets a tester see which build runs.
- **Looking on every `visibilitychange`:** switching apps quickly back and forth would fetch `sw.js` each time; one minute is enough for a human.

## Consequences
At most one small request for `sw.js` per minute of switching and one per hour of use. No new dependency, no data change.

## Evidence
`src/app/pwa.test.ts` („looking for a new version (ADR-137)“: hourly, on coming back but not within a minute, not while installing or offline, quiet failure, started by the registration). Two builds on one device are not tested automatically; the owner's iPhone is the check.

## History
- Written on 2026-12-06 after the project owner's report that the home-screen app on the iPhone showed new versions only by chance.
