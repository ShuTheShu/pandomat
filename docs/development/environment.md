# Development environment

## Verified environment (2026-11-25, M1)

| Tool | Version | Note |
|---|---|---|
| Windows 11 Pro | 10.0.26200 | development machine |
| Git | 2.56.1.windows.1 | `.gitattributes` enforces LF in the working tree |
| Node.js | 26.13.1 | `package.json` requires `>=22.12.0` (Vitest 5, Capacitor 8) |
| npm | 11.20.0 | only for installing pnpm |
| pnpm | 12.23.0 | `packageManager` in `package.json`; Corepack is no longer included from Node 25 on, hence `npm install -g pnpm@12.23.0` |
| Python | 3.9.7 | specification preflight; `jsonschema` (optional) for schema validation of the fixtures |
| Playwright browsers | Chromium 1255, Firefox 1572, WebKit 2388 | `pnpm exec playwright install chromium firefox webkit` |
| Android SDK / JDK / emulator | – | not set up yet (M8, postponed) |

### Version decisions

- **TypeScript 6.0.3 instead of 7.0.2:** `typescript-eslint` 8.74 supports TypeScript only `<6.1`. A switch to TypeScript 7 follows as soon as `typescript-eslint` supports it; the architecture tests use the JS compiler API of TypeScript 6.
- **pnpm `minimumReleaseAge`:** pnpm 12 rejects packages younger than 24 hours. Instead of adding exceptions, the latest older version was chosen in each case (`vitest`/`@vitest/coverage-v8` 5.1.1, `@types/node` 26.6.6, `@types/react` 19.3.0).
- **Pending pnpm approval "pixi.js skills":** `pixi.js` has no install scripts; pnpm only reports a bundled `skills` directory for AI agents. The app does not need it, and it is deliberately **not** approved (do not run `pnpm approve`).
- **ESLint instead of oxlint:** the current Vite scaffold comes with oxlint; according to the plan, ESLint with `typescript-eslint` is used (module boundaries, type-aware rules).

## Setup

```bash
npm install -g pnpm@12.23.0       # if pnpm is missing
pnpm install                      # exactly according to pnpm-lock.yaml
pnpm exec playwright install chromium firefox webkit
```

## Commands

| Command | Purpose |
|---|---|
| `pnpm dev` | development server (http://localhost:5173) |
| `pnpm build` | typecheck + production build to `dist/` |
| `pnpm preview` | serve the build locally (http://localhost:4173) |
| `pnpm typecheck` | `tsc -b` over core (without DOM), app, test, node |
| `pnpm lint` | ESLint, no warnings allowed |
| `pnpm format` / `pnpm format:check` | Prettier |
| `pnpm schemas:build` | generate the Ajv validators in `src/persistence/generated/` (not in Git); `dev`, `typecheck`, `lint` and `test*` run it first |
| `pnpm test` / `pnpm test:watch` / `pnpm test:coverage` | Vitest (projects `node` and `dom`); coverage gates per module ([testing.md](../testing.md#coverage-gates)) |
| `pnpm test:e2e` | Playwright against the production build, 6 browser/viewport projects including axe |
| `pnpm spec:check` | `tools/validate_bundle.py` with `python3`, `python`, or `py -3` |
| `pnpm licenses:check` / `pnpm licenses:update` | license check and report according to ADR-027 |
| `pnpm check` | spec:check, typecheck, lint, format:check, test, licenses:check |
| `pnpm exec playwright test e2e/visual.spec.ts --update-snapshots` | regenerate pixel baselines – only after visually reviewing the change |
| `python tools/update_asset_manifest.py` | update hashes/dimensions of the production graphics in `assets-manifest.json` |

### Trying it on a tablet or phone on the local network

```sh
pnpm build
pnpm preview --host 192.168.x.y   # your own IP address; or --host for all network interfaces
```

Then open `http://192.168.x.y:4173` on the device.

- **No secure context:** over `http` with an IP address, the page is not a "secure context" (only `https` and `localhost` are). Therefore:
  - The service worker does not register. Offline operation and „Neue Version verfügbar“ (new version available) cannot be checked this way.
  - `crypto.randomUUID` is missing. IDs are therefore created through `platform/ids.ts` (`randomId`), which falls back to `crypto.getRandomValues`. New code must not use `crypto.randomUUID` and `crypto.subtle` directly in the app.
- **Separate data:** IndexedDB and settings belong to the address (origin). On the tablet you therefore start with an empty learning path.
- **Firewall:** if the Windows network profile is "Public" and the firewall is active there, Node.js must be allowed to accept incoming connections.
- **Port in use:** `pnpm preview` always uses port 4173 (`strictPort`). If an old preview is still running there, the command aborts with "Port 4173 is already in use". Then stop the old preview or pass `--port 4174`. The E2E tests start their own preview on `PLAYWRIGHT_PORT` (default 4173); give each parallel checkout (git worktree) its own, e.g. `PLAYWRIGHT_PORT=4184 pnpm test:e2e`.

The E2E tests build the app with `PANDA_RENDER_LAB=1` so that the test page `render-lab.html` is included. For a release, always use `pnpm build` (without this variable).

Before a merge, additionally run `pnpm build` and `pnpm test:e2e` (see coding guidelines §10). How to run single tests, projects and the pixel comparisons: [`docs/testing.md`](../testing.md#commands).

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| `Cannot find module './generated/validators.js'` when running a single test or `tsc` directly | The validators are generated, not committed. Run `pnpm schemas:build` once (the `pnpm` scripts do it themselves). |
| `pnpm spec:check` finds no Python | `tools/spec-check.mjs` tries `python3`, `python` and `py -3`; install Python 3 with `jsonschema` (CI: 3.12 with `jsonschema` 4.23.0). |
| `pnpm licenses:check` fails after a dependency change | The license report and the notices are out of date: `pnpm licenses:update`, review the diff, commit it with the dependency. |
| Pixel comparisons (`@pixels`) fail on Linux or macOS | The baselines are Windows files (`*-win32.png`, ADR-052); CI runs them on Windows only. Do not renew them on another system. |
| Single WebKit E2E tests time out at 30 s in a full local run | Load: they pass alone, e.g. `pnpm test:e2e e2e/levels.spec.ts --project webkit-desktop`; or run with fewer workers (`--workers 4`). |
| The browser shows an old version after a deployment | The service worker serves the cached build until „Neu laden“ (reload) in the update notice is pressed (ADR-067). While developing, use `pnpm dev`, which registers no service worker. |
| The header shows „Speichern fehlgeschlagen“ (saving failed) | A write to IndexedDB failed (often a full disk or a private window). The cause is in the browser console (`Pandomat: saving failed`); changes stay queued and are retried with the next change. The app does not reload or switch profiles while changes are unsaved. |
| The app starts with „Nicht lesbare Einträge“ (unreadable entries) in the settings | A stored record failed validation and was set aside (ADR-064); export it there as `quarantaene.json` before deleting it. |

## Android

Create and document an Android Virtual Device according to the official Capacitor/Android documentation: Android API level, system image, resolution, emulator version. Check install/start/orientation/file import/offline/data retention. Never claim an emulator test that was not carried out for lack of an SDK. (Milestone M8, postponed by the project owner.)
