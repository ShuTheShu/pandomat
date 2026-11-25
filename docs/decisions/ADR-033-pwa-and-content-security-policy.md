# ADR-033: PWA, Offline-Betrieb und Content Security Policy

**Status:** Accepted (25.11.2026; vom Projektinhaber delegiert und freigegeben – Detailentscheidungen innerhalb von ADR-011, ADR-026, ADR-027 und `security-and-recovery.md`, nicht Implementierungsnachweis)  
**Gültig für:** Panda Garden v1 (Web-/PWA-Build)

## Kontext
ADR-026 legt `vite-plugin-pwa` mit `registerType: 'prompt'` fest; `security-and-recovery.md` nennt die Ziel-CSP ohne `unsafe-eval`. Offen waren der Cache-Umfang, die Update-Bedienung, die Icons und die praktischen Folgen der CSP.

## Entscheidung
- **Service Worker:**
  - `generateSW` mit Vorab-Cache für alle Build-Dateien (JS, CSS, HTML, SVG, PNG, Manifest), also auch die nachgeladenen Arbeitsbereiche. Ohne Render-Labor.
  - Die erste Installation übernimmt die offene Seite sofort (`clientsClaim`). Spätere Versionen warten.
- **Update:**
  - Bei wartender Version erscheint „Eine neue Version von Panda Garden ist verfügbar … Neu laden“.
  - „Neu laden“ speichert zuerst ausstehende Änderungen und aktiviert dann die neue Version. Es gibt nie ein automatisches Neuladen.
  - Die Einstellungen zeigen, ob die App offline funktioniert.
- **Android (M8):** Bei `VITE_TARGET=android` wird kein Service Worker gebaut oder registriert.
- **Registrierung:** über `virtual:pwa-register` im Modul `app`. Die Architekturregel erlaubt `app` dieses virtuelle Build-Modul. Neue Laufzeitabhängigkeit `workbox-window` 7.4.1 (MIT, transitiv `workbox-core`, `@types/trusted-types`), mit Notices.
- **Icons:** 192/512, „maskable“ mit Sicherheitsrand, Apple-Touch-Icon und SVG-Favicon. Sie werden mit `tools/render-icons.mjs` aus dem eigenen Panda-Sprite gerendert und im Asset-Manifest geführt.
- **CSP:**
  - Per `<meta>` im Web-Build: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'`.
  - `frame-ancestors` wirkt nur als HTTP-Header und gehört in die Hosting-Konfiguration (M7).
  - Nicht im Entwicklungsserver, denn Vite setzt dort Inline-Skripte.
- **Folgen der CSP:**
  - PixiJS läuft über `pixi.js/unsafe-eval` (Polyfills statt `new Function`).
  - Ajv-Validatoren sind Standalone-Code.
  - Assets werden nicht mehr als `data:`-URLs eingebettet (`assetsInlineLimit: 0`), weil PixiJS Sprites per `fetch` lädt und `connect-src` sonst `data:` bräuchte.

## Alternativen
- **`autoUpdate`:** unterbricht die Bearbeitung (ADR-026).
- **CSP mit `connect-src data:`:** würde die Ursache verdecken; eigene Dateien sind sauberer und werden ebenfalls offline gecacht.
- **Ohne CSP:** widerspräche `security-and-recovery.md`.

## Konsequenzen
- Jeder Build enthält `sw.js` und `manifest.webmanifest`. Ein Update braucht einen Klick des Nutzers.
- Bibliotheken, die künftig `eval` brauchen, scheitern sichtbar; der E2E-Test meldet jede CSP-Verletzung.

## Test-/Compliance-Nachweis
`e2e/pwa.spec.ts` in allen sechs Playwright-Projekten: CSP gesetzt und ohne Verletzung (WebGL-Welt, Graph, Lernmodus, Einstellungen); nach dem ersten Besuch funktionieren Neuladen, Lernmodus und Graph ohne Netz.

## Ablösung
Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
