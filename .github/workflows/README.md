# CI-Workflows

**Status (M7, 26.11.2026):** `web.yml` ist umgesetzt. Das Repository hat noch kein GitHub-Remote, daher ist der Workflow **noch nie auf GitHub gelaufen**. Jeder seiner Befehle wurde lokal unter Windows ausgeführt; das Ergebnis steht im Abschlussbericht `docs/development/release-report-web.md`.

## `web.yml` – Web/PWA (Gates 1–4 und 7–9 aus `docs/specification/acceptance-criteria.md`)

| Job | Läufer | Schritte |
|---|---|---|
| `check` | Ubuntu 24.04 | Python + `jsonschema`, Node 26.13.1, pnpm 12.23.0, `pnpm install --frozen-lockfile`, `pnpm check`, `pnpm test:coverage`, `pnpm build`, `dist` als Artefakt |
| `e2e` | Ubuntu 24.04 | Playwright-Browser mit Systempaketen, alle E2E-Tests ohne Pixelvergleiche (`--grep-invert "@pixels"`); Bericht als Artefakt bei Fehlern |
| `e2e-windows` | Windows 2025 | nur die Pixelvergleiche (`@pixels`) in den Chromium-Projekten mit Baselines |

`pnpm check` umfasst:

- die Spezifikationsprüfung (`tools/validate_bundle.py`)
- Typprüfung, Lint, Formatprüfung
- alle Unit-, Architektur- und Golden-Tests, darunter alle 32 Referenzlösungen mit der echten Engine und den Negativtest (REF-01/02)
- die Lizenzprüfung (ADR-027)

Ein fehlendes oder fehlschlagendes Referenzlevel macht die CI rot.

**Warum ein eigener Windows-Job:** Die Pixel-Baselines sind unter Windows aufgenommen (`*-win32.png`, ADR-036). Unter Linux bräuchte Playwright eigene `*-linux.png`. Weicht die Darstellung auf dem GitHub-Windows-Läufer trotzdem ab (Schriften, GPU), werden die Baselines dort einmal neu aufgenommen und gesichtet; das ist dann ein bewusster Commit.

## `android.yml` – folgt mit M8

Geplant: JDK und Android SDK in kompatiblen Versionen, `pnpm install`, Web-Build, `cap sync`, `gradlew assembleDebug`, APK als Artefakt, Emulator-Smoke. Android ist vom Projektinhaber verschoben (25.11.2026). Bis dahin gibt es keine Aussage zu Android als geprüft.

## Regeln

- Änderungen an Abhängigkeiten oder Assets machen das Lizenzinventar ungültig. `pnpm licenses:check` schlägt dann fehl, bis Bericht und Hinweise aktualisiert sind.
- Die verwendeten GitHub-Actions (`actions/checkout`, `actions/setup-node`, `actions/setup-python`, `actions/upload-artifact`) laufen nur in der CI und werden nicht ausgeliefert.
