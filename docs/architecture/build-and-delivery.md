# Build and delivery

The web app is a static bundle: Vite builds `dist/`, any static host serves it, and a service worker
keeps it available offline. This page covers the build pipeline, the Content Security Policy, the
update flow, CI and the test pyramid. Decisions:
[ADR-026](../decisions/ADR-026-pwa-update-strategy.md),
[ADR-027](../decisions/ADR-027-license-allowlist-and-tooling.md),
[ADR-033](../decisions/ADR-033-pwa-and-content-security-policy.md),
[ADR-036](../decisions/ADR-036-release-qa-ci-hosting-and-versioning.md),
[ADR-067](../decisions/ADR-067-service-worker-precache-and-update.md),
[ADR-078](../decisions/ADR-078-hosting-requirements.md),
[ADR-094](../decisions/ADR-094-relative-base-path.md). Hosting requirements are in
[`docs/development/deployment.md`](../development/deployment.md).

## Build pipeline

```mermaid
flowchart LR
  schemas["fixtures/schemas/*.json"]
  gen["pnpm schemas:build<br/>tools/build-schemas.mjs"]
  validators["src/persistence/generated/<br/>validators.js (not committed)"]
  tsc["pnpm typecheck<br/>tsc -b: core, app, test, node"]
  vite["vite build<br/>React plugin, CSP plugin,<br/>vite-plugin-pwa"]
  dist[("dist/<br/>index.html, chunks, sprites,<br/>manifest, sw.js")]
  schemas --> gen --> validators --> tsc --> vite --> dist
```

`pnpm build` runs `pnpm typecheck && vite build`; `typecheck`, `lint`, `test` and `dev` all run
`schemas:build` first, because the generated validators are imported by `persistence/import.ts`.

1. **Schema validators.** [`tools/build-schemas.mjs`](../../tools/build-schemas.mjs) compiles the JSON
   schemas with Ajv (draft 2020-12, strict) into standalone ESM. It inlines Ajv's two runtime helpers
   and fails if `require`, `eval` or `new Function` remain, so the output runs under the CSP.
2. **Type check.** [`tsconfig.json`](../../tsconfig.json) references four projects: `tsconfig.core.json`
   (`core` and `simulation` without DOM types), `tsconfig.app.json` (all of `src`),
   `tsconfig.test.json` and `tsconfig.node.json` (configs and `e2e`).
3. **Vite build** ([`vite.config.ts`](../../vite.config.ts)):
   - sets `base: './'`, so every asset URL in the build is relative to the page;
   - defines `__APP_VERSION__` (from `package.json`) and `__APP_TARGET__` (`web` or `android`, from
     `VITE_TARGET`);
   - defines `__APP_COMMIT__` and `__APP_COMMIT_DATE__` from `git rev-parse --short=7 HEAD` and
     `git log -1 --format=%cI` (empty without Git); the start page and the settings show them next to
     the version (PD-074, `src/ui/AppVersion.tsx`);
   - injects the CSP `<meta>` tag (build only);
   - generates the service worker and web manifest with `vite-plugin-pwa` (`generateSW`), precaching
     every `js`, `css`, `html`, `svg`, `png` and `webmanifest` file up to 4 MiB, except the render lab;
   - keeps sprites as files (`assetsInlineLimit: 0`);
   - adds `render-lab.html` as a second entry only with `PANDA_RENDER_LAB=1`.
4. **Code splitting.** Pages are `React.lazy` chunks, and React Flow is lazy inside the program pane,
   so the home page loads without PixiJS or React Flow. Every chunk is precached, so lazily loaded
   workspaces also work offline. The display font (one Latin `woff2` file, ADR-111) is bundled and
   precached the same way; no font is loaded from another server.

The build runs under any path: with `base: './'` scripts, styles, icons (also the links in
`index.html`), the manifest and the service worker resolve relative to the page, the manifest uses
relative `start_url` and `scope` (`.`), and the service worker's scope is the page's directory.
Navigation uses the URL hash, so the document URL never changes below the base and the shell needs
no server-side routes. This was verified by serving `dist/` under `/pandomat/`; before, the
build loaded `/assets/…` and `/sw.js` from the server root and stayed blank under a sub-path.

## Content Security Policy

The web build sets this policy via `<meta>` (`CONTENT_SECURITY_POLICY` in `vite.config.ts`):

```text
default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline';
img-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:;
manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'
```

| Directive | Why |
|---|---|
| `script-src 'self'`, no `'unsafe-eval'` | Imported files are untrusted; no code may be generated at run time. This is why Ajv validators are standalone and PixiJS runs through `pixi.js/unsafe-eval`. |
| `style-src 'unsafe-inline'` | React Flow and PixiJS set element styles. |
| `connect-src 'self'` | No external service is ever contacted; sprites are fetched from the same origin. |
| no `frame-ancestors` | Other pages, for example a learning platform, may embed the app (PD-040). The hosting guide recommends the same policy as an HTTP header; [`tests/spec/deployment.test.ts`](../../tests/spec/deployment.test.ts) keeps the guide and the build policy in sync. |

The dev server does not apply the policy, because Vite injects inline scripts there.
[`e2e/pwa.spec.ts`](../../e2e/pwa.spec.ts) checks that the production build sets it and that no page
violates it.

## Service worker and updates

The service worker is registered in [`src/app/pwa.ts`](../../src/app/pwa.ts) after the bootstrap,
only when `__APP_TARGET__ === 'web'`. The first installation takes control of the open page at once
(`clientsClaim`), so the app works offline after the first visit. Later versions wait: a new version
is offered, never forced, and the reload happens only after autosave has written everything.

The browser itself looks for a new `sw.js` only when a page loads. An app on the iPhone home screen
is resumed rather than loaded and has no reload button, so `watchForUpdates` also calls
`registration.update()` when the page becomes visible again (at most once a minute) and once an hour
while it stays open ([ADR-137](../decisions/ADR-137-look-for-updates-on-resume.md)). Failures
(offline, an expired Access login) are silent; the next occasion looks again.

```mermaid
sequenceDiagram
  actor User
  participant Page as app (pwa.ts)
  participant Upd as appUpdateStore
  participant Notice as UpdateNotice
  participant Store as storage controller
  participant SW as waiting service worker
  SW-->>Page: onNeedRefresh (new version installed)
  Page->>Upd: available = true, activate = fn
  Upd-->>Notice: render "Neu laden" notice
  User->>Notice: click "Neu laden"
  Notice->>Upd: activate()
  Upd->>Store: flush() pending writes
  Store-->>Upd: written
  Upd->>SW: updateSW(true), skip waiting
  SW-->>Page: controller change, page reloads
```

`onOfflineReady` sets `offlineReady`, which the settings page shows as „jetzt auch ohne Internet“
(now also without internet). The Android build (`VITE_TARGET=android`, planned for M8) disables the
plugin and registers no service worker, because its assets are local.

## Continuous integration

[`.github/workflows/web.yml`](../../.github/workflows/web.yml) runs on pushes to `main` and on pull
requests, with pinned Node and pnpm versions and `pnpm install --frozen-lockfile`.

```mermaid
flowchart TD
  trigger(["push to main or pull request"])
  subgraph check["job check (ubuntu-24.04)"]
    c1["pnpm check:<br/>spec:check, typecheck, lint,<br/>format:check, test, licenses:check"]
    c2["pnpm test:coverage<br/>coverage gates per module"]
    c3["pnpm build"]
    c4["upload dist artifact"]
    c1 --> c2 --> c3 --> c4
  end
  subgraph e2e["job e2e (ubuntu-24.04, four shards in parallel)"]
    e1["Playwright, six projects plus<br/>webkit-phone (layout spec),<br/>all tests except @pixels"]
  end
  subgraph win["job e2e-windows (windows-2025)"]
    w1["Playwright @pixels on three<br/>Chromium projects"]
  end
  subgraph deploy["job deploy (push to main, DEPLOY_CLOUDFLARE)"]
    d1["download dist artifact"]
    d2["wrangler pages deploy<br/>to the closed test"]
    d1 --> d2
  end
  trigger --> check
  trigger --> e2e
  trigger --> win
  check --> deploy
  e2e --> deploy
  win --> deploy
```

- `spec:check` ([`tools/spec-check.mjs`](../../tools/spec-check.mjs)) finds a Python 3 interpreter and
  runs [`tools/validate_bundle.py`](../../tools/validate_bundle.py); CI installs `jsonschema` for it.
- The Linux E2E job runs as four parallel shards (`--shard=n/4`); in one job the ~600 tests took 28
  minutes on the 4-core runner.
- Pixel baselines are recorded on Windows (`*-win32.png`), so the `@pixels` tests run only in the
  Windows job; Linux would look for missing `*-linux.png` baselines.
- Playwright always builds a fresh production bundle and never reuses a running server
  ([`playwright.config.ts`](../../playwright.config.ts)); a leftover preview once made tests check an
  old build.
- On a push to `main` with the repository variable `DEPLOY_CLOUDFLARE` set to `true`, the `deploy`
  job uploads the tested `dist/` to Cloudflare Pages behind Cloudflare Access, once all three jobs
  passed ([ADR-110](../decisions/ADR-110-closed-test-on-cloudflare-pages.md)). The hand-started
  workflow `cloudflare-pages-setup.yml` only creates the empty project.
- [`.github/workflows/release.yml`](../../.github/workflows/release.yml) publishes the download
  package on a tag `v*` ([ADR-127](../decisions/ADR-127-download-package-on-github-releases.md)):

```mermaid
flowchart LR
  tag(["push tag v*"])
  gates["job gates:<br/>web.yml via workflow_call<br/>(check, e2e, e2e-windows)"]
  subgraph rel["job release (contents: write)"]
    r1["tag == v + package.json version"]
    r2["download dist artifact"]
    r3["node tools/package-web.mjs<br/>app/, starters, LIESMICH.txt, lizenzen/"]
    r4["zip pandomat-web.zip"]
    r5["gh release create --latest"]
    r1 --> r2 --> r3 --> r4 --> r5
  end
  tag --> gates --> rel
```

- There is no Android workflow yet; it follows with M8.

## Test pyramid

```mermaid
flowchart TD
  e2e["E2E: Playwright, 6 browser and viewport projects<br/>axe, offline, CSP, pixel baselines"]
  integ["Integration: long runs, state stores in jsdom"]
  golden["Golden and content tests: engine, automaton and acceptor cases,<br/>reference levels, learning path, lessons, guides"]
  python["Independent Python reference: validate_bundle.py"]
  unit["Unit tests beside the code: core, simulation, persistence,<br/>render layout, state, ui components"]
  arch["Architecture, i18n, spec and licence-policy tests"]
  e2e --- integ --- golden --- unit
  python --- golden
  arch --- unit
```

| Level | Where | What it guards |
|---|---|---|
| Unit | `src/**/*.test.ts(x)`, Vitest projects `node` and `dom` ([`vitest.config.ts`](../../vitest.config.ts)) | Every module; coverage gates for all of `src` and per module (`core`, `simulation`, `persistence`, `state`, `platform`, `ui`; ratchets, [testing.md](../testing.md#coverage-gates)). |
| Architecture | [`tests/architecture/`](../../tests/architecture/) | Module boundaries, no JSX text literals. |
| Golden fixtures | [`fixtures/golden/`](../../fixtures/golden/), [`tests/golden/`](../../tests/golden/) | Engine, validation and run cases from the specification; fixtures are never adapted to the code. |
| Content | `tests/golden/{reference-levels,acceptor-levels,learn-path,lessons,level-guides,level-descriptions,task-retell,content-feedback}.test.ts` | Built-in content is valid, solvable and consistent ([content.md](content.md#what-guards-the-content)). |
| Independent reference | [`tools/validate_bundle.py`](../../tools/validate_bundle.py) | Recomputes golden cases, built-in levels and reference solutions with its own Python implementation of the rules, including the further task types (PD-034: lock diff, state limit, predict answers with cycle proofs, acceptor equivalence); validates fixtures against the schemas; checks ADR numbering, asset hashes, that the root `LICENSE` is the MIT license and that `LICENSES/` matches `REUSE.toml` (PD-039). A bug shared by TypeScript code and tests cannot pass both. |
| Integration | [`tests/integration/long-run.test.ts`](../../tests/integration/long-run.test.ts) | 100 000 steps on 20 × 20 and exact rewind. |
| Spec consistency | [`tests/spec/`](../../tests/spec/), [`tests/i18n/`](../../tests/i18n/) | Limits match schemas, hosting guide matches the CSP, sprite rules, every message key used and every diagnostic code has a text. |
| E2E | [`e2e/`](../../e2e/) with [`playwright.config.ts`](../../playwright.config.ts) | User journeys on Chromium desktop, tablet landscape, tablet portrait and phone, Firefox and WebKit desktop, German locale; `webkit-phone` (iPhone 13) runs only `e2e/phone-layout.spec.ts`, which checks that no main page is wider than the screen. |
| Accessibility | `axeViolations` in [`e2e/support.ts`](../../e2e/support.ts) | No serious or critical WCAG 2.2 AA violation; not run in Firefox, where axe crashed the content process. |
| Offline and CSP | [`e2e/pwa.spec.ts`](../../e2e/pwa.spec.ts) | Works offline after the first visit, including lazy chunks; CSP set and not violated. |
| Pixels | [`e2e/visual.spec.ts`](../../e2e/visual.spec.ts), tag `@pixels` | Render lab worlds, animation frames, graph, table, 20 × 20 editor, path map; 1 % tolerance. |

## Licence checks

[`tools/check-licenses.mjs`](../../tools/check-licenses.mjs) (`pnpm licenses:check`) reads the real
dependency tree from pnpm and evaluates every package with the allowlists in
[`tools/license-policy.mjs`](../../tools/license-policy.mjs): shipped packages need a permissive
licence, dev-only packages have a slightly wider list, and exceptions are documented by exact name
and version in `docs/legal/license-exceptions.md`. It fails when the committed
`docs/legal/npm-license-report.json` or [`THIRD_PARTY_NOTICES.md`](../../THIRD_PARTY_NOTICES.md) is
out of date; `pnpm licenses:update` regenerates both. Negative cases are unit-tested in
[`tests/tools/license-policy.test.ts`](../../tests/tools/license-policy.test.ts). The project's own
licence was decided on 2026-11-27: MIT for code, CC BY 4.0 for content, name and icon reserved
([PD-039](../specification/accepted-product-decisions.md), [`docs/legal/project-license.md`](../legal/project-license.md)).
