# Hosting der Web-/PWA-Version

**Status:** Normativ für jede Veröffentlichung der Web-Version (ADR-033, ADR-036). Wo und bei welchem Anbieter Panda Garden veröffentlicht wird, ist **noch nicht entschieden**; diese Anleitung gilt für jeden statischen Webserver.

## Was ausgeliefert wird
`pnpm build` erzeugt `dist/`: rein statische Dateien (HTML, JS, CSS, SVG, PNG, Web-App-Manifest, Service Worker `sw.js`). Es gibt kein Backend, keine Datenbank auf dem Server und keine Laufzeit-Konfiguration. Die App läuft unter jedem Pfad (`start_url` und `scope` sind relativ), zum Beispiel unter `https://example.org/panda-garden/`.

## Pflicht
1. **HTTPS.** Service Worker, dauerhafter Speicher und die Installation als App funktionieren nur über HTTPS (oder `localhost`).
2. **Alle Dateien aus `dist/` unverändert ausliefern**, mit korrekten MIME-Typen:
   - `.js` als `text/javascript`
   - `.webmanifest` als `application/manifest+json`
   - `.svg` als `image/svg+xml`
3. **HTTP-Header** für alle Antworten:

```text
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'
X-Content-Type-Options: nosniff
Referrer-Policy: no-referrer
Permissions-Policy: camera=(), microphone=(), geolocation=()
```

Die CSP steht zusätzlich als `<meta>`-Tag im HTML (ADR-033). `frame-ancestors` wirkt aber **nur** als HTTP-Header und verhindert, dass fremde Seiten die App einbetten. Der Test `tests/spec/deployment.test.ts` stellt sicher, dass dieser Header-Wert mit der CSP des Builds übereinstimmt.

4. **Caching:**

| Datei | `Cache-Control` | Grund |
|---|---|---|
| `index.html`, `sw.js`, `registerSW.js`, `manifest.webmanifest` | `no-cache` | Neue Versionen müssen erkannt werden; „Neue Version verfügbar – neu laden“ (ADR-026) |
| `assets/*` (Dateinamen mit Inhalts-Hash) | `public, max-age=31536000, immutable` | Ändern sich nie unter demselben Namen |
| `icons/*` | `public, max-age=86400` | Selten geändert, ohne Hash im Namen |

5. **Keine Weiterleitung aller Pfade auf `index.html` nötig:** Die App nutzt Hash-Routen (`#/learn`). Der Service Worker liefert offline selbst `index.html` aus.

## Beispiele
Die Beispiele zeigen das Prinzip; sie sind **nicht** gegen einen echten Server getestet.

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

**Anbieter mit `_headers`-Datei** (z. B. statische Hosting-Dienste): Die Datei gehört dann nach `public/_headers`, damit sie in `dist/` landet. Sie wird erst angelegt, wenn der Anbieter feststeht.

## Prüfung nach dem Hochladen
1. Seite öffnen; in den Entwicklerwerkzeugen keine CSP-Verletzung in der Konsole.
2. Response-Header von `index.html` prüfen (CSP mit `frame-ancestors`, `no-cache`).
3. Einmal vollständig laden, dann offline schalten und neu laden: Lernpfad, Level, Sandbox und Einstellungen funktionieren. Lokal deckt das `e2e/pwa.spec.ts` ab.
4. „Einstellungen und Hilfe“ zeigt die erwartete Version.
5. Eine neue Version hochladen: Die geöffnete App bietet „Neu laden“ an und lädt erst nach dem Speichern neu.

## Was nicht auf den Server gehört
Keine Quelltexte außer `dist/`, keine `.map`-Dateien (sie werden nicht erzeugt) und keine Testberichte. Signaturschlüssel gibt es für die Web-Version nicht.
