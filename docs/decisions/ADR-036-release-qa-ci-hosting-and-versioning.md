# ADR-036: Release-QA der Web-Version: CI, Hosting-Anforderungen und Versionsnummer

**Status:** Accepted (26.11.2026; Coding-Agent im Auftrag des Projektinhabers, der die Ausführung von M7 ohne weitere Rückfrage freigegeben hat: „triff sinnvolle Entscheidungen“)  
**Gültig für:** Panda Garden v1, Web/PWA

## Kontext
M7 verlangt CI-Workflows, versionsgenaue Drittanbieter-Lizenzen, Dokumentation und einen Abschlussbericht für die Web-/PWA-Version (`docs/development/roadmap.md`). Dabei waren drei Fragen offen:

- wie die CI mit plattformabhängigen Pixel-Baselines umgeht
- welche Anforderungen an das Hosting gelten, wenn der Anbieter noch nicht feststeht
- welche Versionsnummer die erste vollständige Web-Version trägt

Außerdem gilt: Das Repository hat noch kein GitHub-Remote, Android ist auf M8 verschoben (25.11.2026), und ein manueller Screenreader-Durchgang ist in dieser Umgebung nicht möglich.

## Entscheidung

### CI (`.github/workflows/web.yml`)
- **Drei Jobs.**
  - `check` (Ubuntu): Spezifikationsprüfung, Typprüfung, Lint, Format, alle Unit-/Golden-Tests inklusive aller Referenzlevel, Lizenzen, Coverage-Gate, Build.
  - `e2e` (Ubuntu): alle Playwright-Projekte ohne Pixelvergleiche.
  - `e2e-windows` (Windows): nur die Pixelvergleiche.
- **Pixel-Baselines:** Sie bleiben unter Windows aufgenommen (`*-win32.png`), weil sie dort entstanden und gesichtet sind. Die Vergleiche tragen das Tag `@pixels` und laufen nur im Windows-Job.
  - Weicht der GitHub-Läufer ab, werden die Baselines einmal dort neu aufgenommen, gesichtet und bewusst committet.
  - Linux-Baselines entstehen nicht ungeprüft.
- **Feste Versionen:** Node 26.13.1 und pnpm 12.23.0, wie `docs/development/environment.md`; `pnpm install --frozen-lockfile`.
- **Kein Erfolg ohne Lauf:** Der Workflow ist auf GitHub noch nie gelaufen. Bis ein Remote existiert, belegen die lokal ausgeführten Einzelbefehle (Abschlussbericht) den Stand. Nichts wird als „CI grün“ bezeichnet.

### Hosting
- `docs/development/deployment.md` legt verbindlich fest:
  - HTTPS
  - CSP als **HTTP-Header** inklusive `frame-ancestors 'none'`
  - `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`
  - `no-cache` für `index.html`, `sw.js` und Manifest; `immutable` für gehashte Assets
- Ein Test hält den dokumentierten Header-Wert und die CSP des Builds gleich.
- **Kein Anbieter wird gewählt:** Der Ort der Veröffentlichung ist eine Entscheidung des Projektinhabers. Anbieter-spezifische Dateien (`_headers`, Server-Konfiguration) entstehen erst danach.

### Versionsnummer
- Die Web-Version heißt **`1.0.0-rc.1`** (Release-Kandidat).
- Bedingungen für `1.0.0`:
  - die dokumentierte manuelle Barrierefreiheitsprüfung (Tastatur und Screenreader, PD-010)
  - ein erster Lauf der CI auf GitHub
  - eine Veröffentlichung nach `deployment.md`
- Android (M8) bekommt eine eigene Versionierung, sobald der Build existiert.
- Die Version erscheint in „Einstellungen und Hilfe“ und in Backups (`appVersion`).

### Durchgehender Abnahmelauf
Der Abnahmelauf aus `docs/specification/acceptance-criteria.md` ist als E2E-Test `e2e/acceptance-run.spec.ts` automatisiert und läuft in allen sechs Browser- und Viewport-Projekten.

## Alternativen
- **Pixel-Baselines unter Linux in der CI erzeugen:** Neue Baselines entstünden ohne Sichtung (gegen ADR-034 und die Regel „Behauptungen nur mit Nachweis“).
- **Pixelvergleiche ganz aus der CI nehmen:** Die visuelle Regression wäre dann nur noch lokal geschützt.
- **Version `1.0.0` sofort:** Die manuelle Barrierefreiheitsprüfung und der erste CI-Lauf fehlen; ein „fertig“ ohne Nachweis widerspricht `AGENTS.md`.
- **Hosting-Konfiguration für einen bestimmten Anbieter:** Das wäre eine Produktentscheidung, die nicht beim Coding-Agenten liegt.

## Konsequenzen
- `package.json` trägt `1.0.0-rc.1`.
- `e2e/visual.spec.ts` markiert die Pixelvergleiche mit `@pixels`.
- Neue Dateien: `tests/spec/deployment.test.ts`, `e2e/acceptance-run.spec.ts`, `docs/development/deployment.md`, `docs/development/release-report-web.md`, `docs/user-guide.md`, `docs/release-notes.md`.
- Die CI nutzt GitHub-Actions (`actions/checkout`, `setup-node`, `setup-python`, `upload-artifact`). Sie laufen nur in der CI und werden nicht ausgeliefert, also keine Notice-Pflicht im Bundle.

## Test-/Compliance-Nachweis
- `tests/spec/deployment.test.ts` (CSP-Header gleich Build-CSP, kein `unsafe-eval`).
- `e2e/acceptance-run.spec.ts` (alle sechs Projekte).
- Abschlussbericht `docs/development/release-report-web.md`: jeder Befehl des Workflows lokal ausgeführt, mit Ergebnis.

## Ablösung
Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
