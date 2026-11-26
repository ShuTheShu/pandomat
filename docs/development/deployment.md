# Hosting the web/PWA version

**Status:** Normative for every publication of the web version (ADR-033, ADR-078). Where and with which provider Panda Garden will be published is **not decided yet**; this guide applies to any static web server.

## What is served
`pnpm build` produces `dist/`: purely static files (HTML, JS, CSS, SVG, PNG, web app manifest, service worker `sw.js`). There is no backend, no database on the server, and no runtime configuration. The app runs under any path, for example under `https://example.org/panda-garden/`: the build uses relative URLs (Vite `base: './'`, ADR-094), so scripts, styles, icons, the manifest and the service worker load relative to the page, and the manifest's `start_url` and `scope` are relative (`.`). The service worker's scope is the directory of the page. Verified by serving `dist/` under `/panda-garden/`.

## Required
1. **HTTPS.** Service worker, persistent storage, and installation as an app only work over HTTPS (or `localhost`).
2. **Serve all files from `dist/` unchanged**, with correct MIME types:
   - `.js` as `text/javascript`
   - `.webmanifest` as `application/manifest+json`
   - `.svg` as `image/svg+xml`
3. **HTTP headers** for all responses:

```text
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'
X-Content-Type-Options: nosniff
Referrer-Policy: no-referrer
Permissions-Policy: camera=(), microphone=(), geolocation=()
```

The CSP is also included as a `<meta>` tag in the HTML (ADR-033). `frame-ancestors`, however, works **only** as an HTTP header and prevents third-party pages from embedding the app. The test `tests/spec/deployment.test.ts` ensures that this header value matches the CSP of the build.

4. **Caching:**

| File | `Cache-Control` | Reason |
|---|---|---|
| `index.html`, `sw.js`, `registerSW.js`, `manifest.webmanifest` | `no-cache` | New versions must be detected; „Neue Version verfügbar – neu laden“ (new version available – reload) (ADR-026) |
| `assets/*` (file names with content hash) | `public, max-age=31536000, immutable` | Never change under the same name |
| `icons/*` | `public, max-age=86400` | Rarely changed, no hash in the name |

5. **No need to redirect all paths to `index.html`:** the app uses hash routes (`#/learn`). The service worker serves `index.html` itself when offline.

## Examples
The examples show the principle; they are **not** tested against a real server.

**nginx**

```nginx
location /panda-garden/ {
  add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'" always;
  add_header X-Content-Type-Options nosniff always;
  add_header Referrer-Policy no-referrer always;
  location ~ (index\.html|sw\.js|registerSW\.js|manifest\.webmanifest)$ { add_header Cache-Control "no-cache"; }
  location /panda-garden/assets/ { add_header Cache-Control "public, max-age=31536000, immutable"; }
}
```

**Providers with a `_headers` file** (e.g., static hosting services): the file then belongs in `public/_headers` so that it ends up in `dist/`. It is only created once the provider is decided.

## Checks after uploading
1. Open the page; no CSP violation in the console of the developer tools.
2. Check the response headers of `index.html` (CSP with `frame-ancestors`, `no-cache`).
3. Load once completely, then go offline and reload: learning path, levels, sandbox, and settings work. Locally, `e2e/pwa.spec.ts` covers this.
4. „Einstellungen und Hilfe“ (settings and help) shows the expected version.
5. Upload a new version: the open app offers „Neu laden“ (reload) and reloads only after saving.

## What does not belong on the server
No sources other than `dist/`, no `.map` files (they are not generated), and no test reports. There are no signing keys for the web version.
