# ADR-127: A download package with local starters on GitHub releases

**Status:** Accepted (2026-12-02; requirement by the project owner, design by the coding agent)  
**Applies to:** Pandomat v1

## Context
- The project owner makes the repository public and wants an easy way to download the pre-built web app, plus easy instructions to run it locally. The closed test on Cloudflare Pages (ADR-110) stays closed, so there is no public demo to point to.
- PD-040 lets anyone host the app on a static web server; `deployment.md` asked people to build it themselves (`pnpm build`), which needs Node.js and pnpm – too much for most teachers.
- The app cannot run from `file://` (module scripts, service worker), and browser storage is per origin: a local server with a changing port would lose the learners' progress.
- `web.yml` has a spec test that it grants no write rights (ADR-110); creating a release needs `contents: write`.

## Decision
- **Package:** `pandomat-web.zip` with one folder `pandomat/`: `app/` (the unchanged `dist/`), `server/serve.ps1`, `Pandomat starten (Windows).cmd`, `Pandomat starten (Mac, Linux).command`, `LIESMICH.txt` (German and English, with the version) and `lizenzen/` (`LICENSE`, `LICENSES/`, `THIRD_PARTY_NOTICES.md`). [`tools/package-web.mjs`](../../tools/package-web.mjs) stages it; it never builds.
- **Starters:** Windows uses a small `HttpListener` server in Windows PowerShell 5.1 (built into Windows 10/11, nothing to install); macOS and Linux use `python3 -m http.server`. Both serve only `app/`, only on the loopback address, on the fixed port **8317**, and open the browser. A busy port is reported, never swapped for another.
- **Release workflow:** [`release.yml`](../../.github/workflows/release.yml) runs on tags `v*`, calls `web.yml` as a reusable workflow (all gates; the Cloudflare deploy stays off because the ref is not `main`), checks that the tag equals `v` + the `package.json` version, packs the tested `dist` artifact and creates the release with `gh release create … --latest`. Only this job has `contents: write`; `web.yml` keeps no write rights.
- **Stable link:** the asset name never changes, so `releases/latest/download/pandomat-web.zip` always gives the newest version. Releases are marked latest, also for release candidates; a pre-release would not be found by that link.

## Alternatives
- **A public demo on GitHub Pages:** rejected for now; the owner keeps the hosted app closed (ADR-110). The package works with any host later.
- **Only `dist.zip` and "run any web server":** rejected; teachers would have to find and configure a server, and a random port loses progress.
- **A bundled Node.js or a native server binary:** rejected; tens of megabytes, platform builds, and an unsigned executable triggers stronger warnings than a script.
- **Electron/Tauri desktop app:** rejected; a new dependency and build chain for something a browser already does.
- **Release job inside `web.yml`:** rejected; it would give the workflow that runs on every pull request write rights.

## Consequences
- No new dependency: `zip` and `gh` are preinstalled on the GitHub runner; the actions are the ones `web.yml` already uses.
- The starters are not signed: Windows SmartScreen and macOS Gatekeeper may ask once; `LIESMICH.txt` says what to click.
- `serve.ps1` keeps a UTF-8 BOM and CRLF (`.gitattributes`, `.editorconfig`) so Windows PowerShell 5.1 reads its German messages correctly.
- A tag whose version differs from `package.json` fails the release before anything is published.

## Evidence
- `tests/tools/package-web.test.ts`: the build lands unchanged under `app/`, the read-me names the version, the licenses and notices are included, the macOS starter is executable, stale files are removed; the starters use port 8317, the loopback address, only `app/`, and the MIME types of `deployment.md`.
- `tests/spec/deployment.test.ts` (`download package on GitHub releases`): tag trigger, gates first, the tested `dist`, the version check, the stable asset name, write rights only in the release job.
- Manual check on Windows 11 (2026-12-02), recorded in [`deployment.md`](../development/deployment.md#download-package): MIME types, 404, blocked `..` paths, no answer to the LAN address, busy port; Chromium through the server with service worker and offline reload.

## History
- 2026-12-02: recorded when the repository was prepared for going public.
