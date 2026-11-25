# Drittanbieter-Lizenzen

**Stand: 25.11.2026, Meilenstein M1 (Toolchain).** Die npm-Abhängigkeiten sind installiert und in `pnpm-lock.yaml` fixiert. Maßgeblich und maschinell geprüft ist [`npm-license-report.json`](npm-license-report.json) (621 Pakete inkl. transitiver Abhängigkeiten), erzeugt mit `pnpm licenses:update` und in CI/lokal geprüft mit `pnpm licenses:check` gemäß ADR-027. Lizenztexte der ausgelieferten Pakete stehen in [`THIRD_PARTY_NOTICES.md`](../../THIRD_PARTY_NOTICES.md).

Lizenzangaben stammen aus den Paket-Metadaten (`pnpm licenses list`), nicht aus einer juristischen Einzelprüfung. **Android/Gradle-Artefakte sind noch nicht erfasst**; das Android-Projekt entsteht in M7.

## Direkte Abhängigkeiten

### Ausgeliefert (Web-Bundle bzw. APK)

| Paket | Version | Lizenz | Zweck |
|---|---|---|---|
| `@capacitor/android` | 8.6.2 | MIT | Android-Laufzeit (ADR-001) |
| `@capacitor/app` | 8.1.2 | MIT | Zurück-Taste/Lebenszyklus (ADR-024) |
| `@capacitor/core` | 8.6.2 | MIT | Native Brücke |
| `@capacitor/filesystem` | 8.1.5 | MIT | Export auf Android (ADR-025) |
| `@capacitor/share` | 8.0.3 | MIT | Teilen-Menü (ADR-025) |
| `@xyflow/react` | 13.0.3 | MIT | Grapheneditor (ADR-009); keine Pro-Templates |
| `ajv` | 8.20.0 | MIT | Schema-Validierung (ADR-021) |
| `idb` | 8.0.4 | ISC | IndexedDB (ADR-011) |
| `pixi.js` | 8.23.0 | MIT | Weltrenderer (ADR-008) |
| `react`, `react-dom` | 19.3.1 | MIT | UI |
| `workbox-window` (transitiv `workbox-core` 7.4.1, `@types/trusted-types` 2.0.7) | 7.4.1 | MIT | Service-Worker-Registrierung und Update-Hinweis der PWA (ADR-026, M6); Quelle npm/github.com/GoogleChrome/workbox; Notice in `THIRD_PARTY_NOTICES.md` |
| `zustand` | 5.1.0 | MIT | Anwendungszustand |

### Nur Entwicklung, Build und Test

| Paket | Version | Lizenz |
|---|---|---|
| `@axe-core/playwright` (transitiv `axe-core`) | 4.14.1 | MPL-2.0 – nur Test, unverändert genutzt, laut ADR-027 erlaubt |
| `@capacitor/cli` | 8.6.2 | MIT |
| `@eslint/js` | 10.0.1 | MIT |
| `@playwright/test` | 1.65.1 | Apache-2.0 |
| `@testing-library/dom` / `jest-dom` / `react` / `user-event` | 10.4.2 / 8.0.0 / 16.3.3 / 14.6.13 | MIT |
| `@types/node` / `@types/react` / `@types/react-dom` | 26.6.6 / 19.3.0 / 19.3.0 | MIT |
| `@vitejs/plugin-react` | 6.3.0 | MIT |
| `@vitest/coverage-v8`, `vitest` | 5.1.1 | MIT |
| `eslint` | 10.15.0 | MIT |
| `eslint-plugin-react-hooks` | 7.1.1 | MIT |
| `fake-indexeddb` | 6.2.8 | Apache-2.0 – nur Test: IndexedDB für Persistenz-Unit-Tests in Node (M6) |
| `globals` | 17.14.0 | MIT |
| `jsdom` | 31.0.1 | MIT |
| `prettier` | 3.10.1 | MIT |
| `typescript` | 6.0.3 | Apache-2.0 |
| `typescript-eslint` | 8.74.0 | MIT |
| `vite` | 8.3.8 | MIT |
| `vite-plugin-pwa` | 2.0.0 | MIT (transitiv Workbox, MIT) |

## Transitive Lizenzverteilung (alle 622 Pakete)

MIT 511, ISC 34, Apache-2.0 29, BlueOak-1.0.0 18, BSD-2-Clause 11, BSD-3-Clause 10, MPL-2.0 4, Unlicense 2, 0BSD 1, CC-BY-4.0 1, `(MIT OR CC0-1.0)` 1. Alle ausgelieferten Pakete (51) verwenden ausschließlich MIT, ISC, BSD-3-Clause oder 0BSD. MPL-2.0, Unlicense, CC-BY-4.0 und BlueOak-1.0.0 kommen nur in Entwicklungswerkzeugen vor. Ausnahmen nach ADR-027: keine.

## Werkzeuge außerhalb von npm

Node.js 26.13.1 (MIT), pnpm 12.23.0 (MIT, global über npm installiert), Git, Python 3.9.7 (Preflight), Playwright-Browser (Chromium 1255, Firefox 1572, WebKit 2388; nur Test, nicht ausgeliefert).
