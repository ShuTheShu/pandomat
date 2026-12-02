# Hosting the web/PWA version

**Status:** Normative for every publication of the web version (ADR-033, ADR-078, PD-040). No provider is required: Pandomat runs on any static web server with HTTPS, also on one that does not let you set HTTP headers (for example GitHub Pages). Schools may host an unmodified copy themselves (PD-039, PD-040).

## What is served
`pnpm build` produces `dist/`: purely static files (HTML, JS, CSS, SVG, PNG, web app manifest, service worker `sw.js`). There is no backend, no database on the server, and no runtime configuration. The app runs under any path, for example under `https://example.org/pandomat/`: the build uses relative URLs (Vite `base: './'`, ADR-094), so scripts, styles, icons, the manifest and the service worker load relative to the page, and the manifest's `start_url` and `scope` are relative (`.`). The service worker's scope is the directory of the page. Verified by serving `dist/` under `/pandomat/`.

## Required
1. **HTTPS** (or `http://localhost` on the same computer). Service worker, persistent storage, and installation as an app only work in a secure context.
2. **Serve all files from `dist/` unchanged**, with correct MIME types:
   - `.js` as `text/javascript`
   - `.webmanifest` as `application/manifest+json`
   - `.svg` as `image/svg+xml`
3. **Not from a file:** opening `index.html` by double-click (`file://`) does not work; browsers block module scripts and the service worker there.
4. **Keep the address.** Progress, programs and own levels are stored in the browser per origin (scheme, host and port). Moving the app to another domain starts with empty storage; learners keep their work only through „Backup exportieren“ (Export backup) and importing it at the new address.

## Recommended
The app works without the following, because the CSP is already set as a `<meta>` tag in the HTML (ADR-033). The headers add defense in depth; the cache rules make new versions appear sooner.

**HTTP headers** for all responses:

```text
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'
X-Content-Type-Options: nosniff
Referrer-Policy: no-referrer
Permissions-Policy: camera=(), microphone=(), geolocation=()
```

The header policy equals the `<meta>` policy of the build; `tests/spec/deployment.test.ts` keeps them the same. It sets **no `frame-ancestors`**: other pages, for example a school's learning platform, may embed the app in an `<iframe>` (PD-040).

**Caching:**

| File | `Cache-Control` | Reason |
|---|---|---|
| `index.html`, `sw.js`, `registerSW.js`, `manifest.webmanifest` | `no-cache` | New versions must be detected; „Neue Version verfügbar – neu laden“ (new version available – reload) (ADR-026) |
| `assets/*` (file names with content hash) | `public, max-age=31536000, immutable` | Never change under the same name |
| `icons/*` | `public, max-age=86400` | Rarely changed, no hash in the name |

Without these rules nothing breaks: browsers check `sw.js` for updates past the HTTP cache. A host that caches everything for a few minutes (GitHub Pages: 10 minutes) only delays the update notice by that time.

**No need to redirect all paths to `index.html`:** the app uses hash routes (`#/learn`). The service worker serves `index.html` itself when offline.

## Embedding in another page
Allowed (PD-040). Browsers give an embedded app **its own storage per embedding site** (storage partitioning): progress saved in the learning platform's frame is not visible when the app is opened directly, and the other way round. Some browsers, Safari in particular, may also delete such storage sooner. Learners on shared devices should export a backup either way. Running the app inside an `<iframe>` has **not been tested yet**.

## The project's closed test (Cloudflare Pages)
Invited testers use the app at `https://pandomat.pages.dev/` behind Cloudflare Access (ADR-110): they enter their e-mail address and get a one-time PIN; only addresses on the owner's list get in. After a push to `main`, once every check and E2E job passed, the `deploy` job uploads the tested `dist/`.

Set-up, once and in this order:

1. Repository secret `CLOUDFLARE_API_TOKEN` (custom token, only „Account → Cloudflare Pages → Edit“) and variable `CLOUDFLARE_ACCOUNT_ID`.
2. Run the workflow `cloudflare-pages-setup` by hand (`gh workflow run cloudflare-pages-setup.yml`). It creates the empty project and uploads nothing.
3. In Cloudflare Zero Trust, add a self-hosted Access application for `pandomat.pages.dev` and `*.pandomat.pages.dev` with an „Allow“ policy for the testers' e-mail addresses and the one-time PIN login.
4. Check from outside, without a login, that both a main and a preview address answer with the Access login, not with the app.
5. Set the repository variable `DEPLOY_CLOUDFLARE` to `true`; the next push to `main` deploys.

Adding a tester means adding the address in the Access policy; nothing changes in the repository.

## Download package
Every GitHub release carries `pandomat-web.zip` (ADR-127); the newest one is always at
`https://github.com/ShuTheShu/pandomat/releases/latest/download/pandomat-web.zip`. It is the `dist/`
that passed every gate of `web.yml`, packed by [`tools/package-web.mjs`](../../tools/package-web.mjs):

| Path in the ZIP | What it is |
|---|---|
| `pandomat/app/` | The unchanged `dist/`. This folder goes onto a web server. |
| `pandomat/Pandomat starten (Windows).cmd` | Double-click starter: runs `server/serve.ps1` with the Windows PowerShell 5.1 built into Windows 10 and 11. Nothing to install. |
| `pandomat/server/serve.ps1` | A small static web server (`System.Net.HttpListener`): serves only `app/`, only on `http://localhost:8317/`, with the MIME types and headers listed below, and opens the browser. |
| `pandomat/Pandomat starten (Mac, Linux).command` | Double-click starter on macOS (Terminal opens it); `sh "<file>"` on Linux. Runs `python3 -m http.server 8317 --bind 127.0.0.1` in `app/`. |
| `pandomat/LIESMICH.txt` | Read-me in German and English with the version. |
| `pandomat/lizenzen/` | `LICENSE`, `LICENSES/` and `THIRD_PARTY_NOTICES.md`, as the licenses of the bundled libraries require. |

**Why a fixed port:** browser storage belongs to the origin, including the port. With a changing port a
learner would find an empty app the next day. A busy port is therefore reported, never replaced by
another one. A newer ZIP started the same way finds the earlier progress.

**Why only this computer:** the starters bind to the loopback address, so the app is not offered to
the network (a school network is no place for an unmaintained server). `localhost` and `127.0.0.1`
count as secure contexts, so the service worker and offline use work.

**Security prompts:** the files are not signed. Windows SmartScreen may ask on first start („Weitere
Informationen“ → „Trotzdem ausführen“); macOS may block an unidentified developer (System Settings →
Privacy & Security → „Dennoch öffnen“). `LIESMICH.txt` explains both.

**Making a release** (project owner): set the version in `package.json` (and the release notes),
merge to `main`, then `git tag v<version> && git push origin v<version>`. [`release.yml`](../../.github/workflows/release.yml)
runs every gate, checks that the tag equals the version, and creates the release with the ZIP and
generated notes. Locally: `pnpm build && pnpm package:web` stages the same folder in `release/pandomat/`.

**Verified on Windows 11 (2026-12-02):** `serve.ps1` from the staged package answered `/`,
`index.html`, `manifest.webmanifest`, `sw.js`, an SVG and a hashed script with the right MIME types; 404
for a missing file; 403 for `..` paths; 400 when asked by the machine's LAN address; a second start
on the same port reported the busy port and exited. Chromium through it: secure context, service
worker active, the learning path loaded again offline, no console error. The macOS/Linux starter has
**not** been run on a Mac yet.

## Hosting it yourself (schools)
1. Get the files: take the `app/` folder of the [download package](#download-package), or build them with `pnpm build` (prerequisites in [`environment.md`](environment.md)) and take the contents of `dist/`.
2. Copy them unchanged into a folder of a web server with HTTPS, for example `https://schule.example/pandomat/`. Any static web server works: the school's server, a web hosting package, or GitHub Pages.
3. For a single computer without a server: use the starters of the [download package](#download-package), or run any local web server in the folder, for example `python -m http.server 8080`, and open `http://localhost:8080/`. `localhost` counts as secure, so offline use works too. Keep the port the same from day to day: progress is stored per address.
4. Run the checks below.

An unmodified copy may keep the name and icon; a modified one needs its own (PD-039).

## Examples
The examples show the principle; they are **not** tested against a real server.

**nginx**

```nginx
location /pandomat/ {
  add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'" always;
  add_header X-Content-Type-Options nosniff always;
  add_header Referrer-Policy no-referrer always;
  location ~ (index\.html|sw\.js|registerSW\.js|manifest\.webmanifest)$ { add_header Cache-Control "no-cache"; }
  location /pandomat/assets/ { add_header Cache-Control "public, max-age=31536000, immutable"; }
}
```

**Providers with a `_headers` file** (e.g., static hosting services): the file then belongs in `public/_headers` so that it ends up in `dist/`. It is only created once a provider is chosen for the demo.

## Checks after uploading
1. Open the page; no CSP violation in the console of the developer tools.
2. If headers are set: check the response headers of `index.html` (CSP, `no-cache`).
3. Load once completely, then go offline and reload: learning path, levels, sandbox, and settings work. Locally, `e2e/pwa.spec.ts` covers this.
4. „Einstellungen und Hilfe“ (settings and help) shows the expected version.
5. Upload a new version: the open app offers „Neu laden“ (reload) and reloads only after saving.

## What does not belong on the server
No sources other than `dist/`, no `.map` files (they are not generated), and no test reports. There are no signing keys for the web version.
