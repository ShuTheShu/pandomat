# Abschlussbericht Web/PWA – Version 1.0.0-rc.1 (M7)

**Datum:** 26.11.2026. **Umgebung:**

- Windows 11 Pro (Build 26200), Node.js 26.13.1, pnpm 12.23.0, Python 3.9.7 mit jsonschema 3.2.0
- Playwright 1.65.1 mit Chromium, Firefox und WebKit; sechs Projekte:
  - Chromium Desktop 1440 × 900, Tablet quer 1024 × 768, Tablet hoch 768 × 1024, Telefon 360 × 800
  - Firefox Desktop, WebKit Desktop

**Grundlage:** `docs/specification/acceptance-criteria.md` (harte Gates, Abnahmelauf, transparentes Berichtswesen), `docs/testing/acceptance-matrix.md`, `docs/specification/nonfunctional.md`, ADR-036.

Alles hier wurde auf dieser Maschine tatsächlich ausgeführt. Was nicht lief, steht als **offen** da und gilt nicht als bestanden.

## Ergebnis in Kürze
- **Die Web-/PWA-Version erfüllt die Gates 1–5 und 7–10.** Gate 5 ist automatisiert per Tastatur geprüft; der manuelle Durchgang steht aus.
- **Gate 6 (Android)** ist offen: vom Projektinhaber auf M8 verschoben.
- **Die CI** ist geschrieben, aber noch nie auf GitHub gelaufen (kein Remote). Jeder ihrer Befehle lief lokal.

## Harte Gates

| Gate | Nachweis (Befehl/Test) | Ergebnis |
|---|---|---|
| 1 Typprüfung, Lint, Unit/Integration, PWA-Build, Browser-E2E | `pnpm check`; `pnpm build`; `pnpm test:e2e --grep-invert "@pixels"` und `pnpm test:e2e … --grep "@pixels"` (wie die CI-Jobs) | ✅ 438 Unit-/Architektur-/Golden-Tests; Build mit 68 Dateien im Vorab-Cache; E2E 267 bestanden, 3 übersprungen, 0 fehlgeschlagen (Firefox-axe-Ausnahme unten; Tastaturtest nur in Chromium, Gate 5); Pixelvergleiche 24 bestanden |
| 2 Core ≥ 90 % Anweisungen/Zweige, alle Engine-Golden-Fälle | `pnpm test:coverage` (Schwelle in `vitest.config.ts`), `tests/golden/engine-cases.test.ts`, `automaton-cases.test.ts` | ✅ core 98,2 % / 95,3 %, simulation 98,1 % / 95,3 % (Funktionen je 100 %); 31 Engine- und 27 Automatenfälle |
| 3 Jedes eingebaute Level mit Referenzautomat, alle Pflichtwelten mit normalem Halt | `tests/golden/reference-levels.test.ts` mit der echten Engine | ✅ 32 von 32 Leveln, dazu Negativtests (REF-02/03) |
| 4 Alle 28 Fälle der Abnahmematrix nachweisbar | Tabelle unten | ✅ 28 von 28 automatisiert; „Web/Android“-Fälle nur Web |
| 5 Web, Tablet, Telefon ohne Maus | `e2e/keyboard-only.spec.ts` in den vier Chromium-Projekten, dazu `world-editor.spec.ts` (Welteditor per Tastatur), Tabelle als vollständiger Editor (PD-010) | ✅ automatisiert; ⏳ manueller Tastaturdurchgang durch einen Menschen offen |
| 6 Android-APK bauen, im Emulator testen | – | ⛔ offen (M8, vom Projektinhaber verschoben). Kein Android-Build vorhanden, keine Aussage zu Android. |
| 7 PWA offline nach Erstladung | `e2e/pwa.spec.ts` in allen sechs Projekten | ✅ |
| 8 Import-/Export-Roundtrip semantisch identisch, Backup ohne stilles Überschreiben | `src/persistence/import.test.ts`, `src/state/import-plan.test.ts`, `e2e/persistence.spec.ts`, `e2e/acceptance-run.spec.ts` | ✅ |
| 9 Lizenzen geklärt, Notices umgesetzt | `pnpm licenses:check` (ADR-027) | ✅ 622 Pakete geprüft, 51 ausgeliefert mit Lizenztext in `THIRD_PARTY_NOTICES.md`; Android-Lizenzen folgen mit M8 |
| 10 Eigene Grafiken mit Provenienz, vier Panda-Richtungen, gleiche Blütengröße | `docs/legal/asset-licenses.md`, `tests/spec/sprites.test.ts`, Render-Labor-Baselines | ✅ |

**Bekannte Ausnahme:** Die axe-Prüfung „Levelseite mit Ergebnis“ ist in Firefox ausgelassen, nach Entscheidung des Projektinhabers vom 26.11.2026. Playwrights Firefox stürzt dort im Prüfwerkzeug ab; dieselbe Prüfung besteht in Chromium und WebKit (`docs/testing/accessibility-audit.md`).

## Durchgehender Abnahmelauf
`e2e/acceptance-run.spec.ts` bildet den Lauf aus `acceptance-criteria.md` vollständig nach:

1. Neues Level mit 8 × 8 Welt und allen vier Objektarten.
2. Zweite Testwelt anlegen.
3. Automat mit zwei Zuständen und eigenen Sensoren je Zustand.
4. Hauptwelt besteht; Einzelschritt vor und zurück.
5. Zweite Welt scheitert am Schrittlimit; Fehler analysieren, Programm korrigieren.
6. Alle Pflichtwelten bestehen; der Fortschritt ist sichtbar.
7. Neu laden: Fortschritt und Programm sind erhalten.
8. Level exportieren, löschen, importieren; die Lösung erneut reproduzieren.

**Ergebnis:** ✅ in allen sechs Browser- und Viewport-Projekten. ⛔ Auf dem Android-Emulator offen (M8).

## Abnahmematrix (28 Fälle)

| Fälle | Nachweis | Status |
|---|---|---|
| TOR-01–04 Torus-Bewegung | `src/core/world.test.ts` („TOR-01..04“), Golden `TOR-EAST/WEST/NORTH/SOUTH` | ✅ |
| TOR-05/06 Sensoren über den Rand | Golden `SENSOR-ROCK-TORUS`, `SENSOR-BONSAI-TORUS` | ✅ |
| TOR-07/08 Schieben über den Rand, blockiert atomar | `src/core/actions.test.ts` („TOR-07/TOR-08“, in M7 ergänzt), Golden `PUSH-WRAP` | ✅ |
| TOR-09 Randüberquerung lesbar, ein Schritt | Pixel-Baselines `anim-move-wrap`, `torus-edges`; E2E „Über den Rand“ (L14) | ✅ |
| TOR-10 Toruswelt exportieren/importieren | Rundlauf aller eingebauten Level und von Welten (`src/persistence/import.test.ts`) | ✅ |
| EDIT-01 Levelerstellung ohne Login | `e2e/levels.spec.ts`, `e2e/acceptance-run.spec.ts` | ✅ Web, ⛔ Android offen |
| EDIT-02/03 Schreibschutz und Kopie | `src/state/levels.test.ts`, `e2e/levels.spec.ts` | ✅ |
| EDIT-04 Eigene Testwelt einzeln debuggen | `e2e/levels.spec.ts`, `e2e/acceptance-run.spec.ts` | ✅ |
| EDIT-05 Level-Datei | `src/persistence/import.test.ts`, `e2e/persistence.spec.ts` | ✅ |
| REF-01–04 Referenzlösungen in CI, Negativtest, Schrittlimit, Fehlerstatus | `tests/golden/reference-levels.test.ts` | ✅ |
| REF-05 „Lösbarkeit nicht bestätigt“ | `src/state/levels.test.ts`, `e2e/levels.spec.ts` | ✅ |
| PROG-01/02/03/07 Status und Schutz des Abschlusses | `src/state/levels.test.ts`, `src/state/persistence.test.ts` | ✅ |
| PROG-04 Revision | `src/state/levels.test.ts` | ✅ |
| PROG-05 Persistenz über Neustart | `src/persistence/database.test.ts`, `e2e/persistence.spec.ts`, `e2e/acceptance-run.spec.ts` | ✅ Web, ⛔ Android offen |
| PROG-06 Backup | `src/state/import-plan.test.ts`, `e2e/persistence.spec.ts` | ✅ |
| PROG-08 Paket ohne Lernergebnisse | `src/persistence/import.test.ts` | ✅ |

## Nichtfunktionale Anforderungen

| Anforderung | Messung/Nachweis | Ergebnis |
|---|---|---|
| **Leistung 20 × 20** | Produktions-Build, Chromium headless auf dieser Maschine, Sandbox mit 20 × 20 Welt (110 Felsen, 30 Bonsais, 80 Blüten), laufendes Programm mit Animation; Bildabstände per `requestAnimationFrame`, lange Tasks per `PerformanceObserver`, je 6 s | Tempo „schnell“: Median 16,7 ms, 95 % 16,7 ms, 1 langer Task (68 ms). „Sehr schnell“: Median 16,7 ms, 95 % 16,8 ms, längster Abstand 83 ms, 4 lange Tasks (≤ 70 ms). Das ist eine Messung auf diesem Rechner, **keine** Aussage über „typische Geräte“, insbesondere nicht über Schultablets. |
| **Bundle** | `dist/` nach `pnpm build` | 68 Dateien, 1,6 MiB (gzip 542 KiB). Einstieg 411 KiB (gzip 103 KiB); Renderer und Zustandsdiagramm werden bei Bedarf nachgeladen. |
| **Offline** | `e2e/pwa.spec.ts` | ✅ |
| **Eingabesicherheit, CSP** | `src/persistence/import.test.ts` (Größe, Tiefe, Schema, Semantik, bösartige Dateien); `e2e/pwa.spec.ts` (keine CSP-Verletzung); `tests/spec/deployment.test.ts` | ✅ |
| **Datenschutz** | CSP `connect-src 'self'`, keine externen Schriften/CDNs/SDKs (Lizenzbericht) | ✅ |
| **Barrierefreiheit** | `docs/testing/accessibility-audit.md`: axe (WCAG 2.2 AA) in allen Hauptansichten, Tastatur-E2E, reduzierte Bewegung | ✅ automatisiert; ⏳ Screenreader manuell offen |
| **Lokalisierbarkeit** | `tests/i18n/completeness.test.ts` | ✅ |
| **Lesbarkeit für Kinder** | `tests/golden/learn-path.test.ts` (Satzlänge, du-Form) | ✅ |

## CI
- `.github/workflows/web.yml` hat drei Jobs: `check`, `e2e` und `e2e-windows` (ADR-036).
- **Nicht auf GitHub gelaufen:** Das Repository hat kein Remote.
- **Lokal ausgeführt** wurden alle Befehle des Workflows:
  - `pnpm install --frozen-lockfile` (Exit 0)
  - `pnpm check`, `pnpm test:coverage`, `pnpm build`
  - beide E2E-Aufrufe mit `@pixels`-Filter
- Die YAML-Datei ist syntaktisch geprüft (Python `yaml.safe_load`).
- **Risiken beim ersten echten Lauf:**
  - Abweichungen der Pixeldarstellung auf dem Windows-Läufer
  - Unterschiede der Browser-Builds unter Linux
  - die neuere `jsonschema`-Version 4.23 gegenüber 3.2 lokal

## Offen bis 1.0.0
1. **Manueller Barrierefreiheitsdurchgang:** nur Tastatur, NVDA oder vergleichbar (PD-010). In dieser Umgebung gibt es keinen Screenreader.
2. **Erster CI-Lauf auf GitHub:** braucht ein Remote; ob und wo, entscheidet der Projektinhaber.
3. **Veröffentlichung nach `docs/development/deployment.md`:** Ort und Anbieter entscheidet der Projektinhaber.

## Weiter offen (nicht Teil von 1.0.0 Web)
- **Android (M8):** Build, Emulator-Tests, Teilen-Menü, Android-Lizenzen.
- **Dekorationen:** werden gespeichert, aber nicht gezeichnet; die Gestaltung ist noch nicht entschieden.
- **Mehrere offene Tabs:** gleichen sich nicht ab; je Dokument gewinnt die letzte Speicherung (ADR-032).
- **Geräusche:** vom Projektinhaber zurückgestellt.
