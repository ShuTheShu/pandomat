# Abhängigkeiten – Vorprüfung und Installationsplan (25.11.2026)

**Wichtig:** Das vorliegende Starter-Repo ist ein **Dokumentationspaket**, nicht das installierte Softwareprojekt. Es gibt bewusst noch **kein** `pnpm-lock.yaml`, keine `node_modules/` und keine verifizierte konkrete Versionenkombination. `bootstrap/dependencies.json` listet zu installierende Pakete. Der Agent muss bei Implementierungsbeginn Versionen, Engine Requirements, Peer Dependencies und **Lizenz der konkreten Release-Version** prüfen, installieren, im Lockfile festhalten und Lizenzreport in Git dokumentieren. Es wäre irreführend, nicht installierte Versionen als geprüft zu markieren.

## Runtime / UI

| Paket | Funktion | Vorläufige Lizenz | Originalquelle |
|---|---|---|---|
| `react`, `react-dom` | UI | MIT | https://github.com/facebook/react/blob/main/LICENSE |
| `pixi.js` | Raster-/Sprite-Rendering | MIT | https://github.com/pixijs/pixijs/blob/dev/LICENSE |
| `@xyflow/react` | Graphischer Automateneditor | MIT (Library) | https://github.com/xyflow/xyflow/tree/main/packages/react |
| `zustand` | UI-State-Management | MIT | https://github.com/pmndrs/zustand/blob/main/LICENSE |
| `@capacitor/core` | Native Brücke | MIT | https://github.com/ionic-team/capacitor/blob/main/core/LICENSE |
| `idb` | IndexedDB-Wrapper (ADR-011) | ISC (Vorprüfung, vor Installation bestätigen) | https://github.com/jakearchibald/idb |
| `ajv` | JSON-Schema-Validierung, Standalone-Code zur Build-Zeit (ADR-021) | MIT (Vorprüfung) | https://github.com/ajv-validator/ajv |
| `@capacitor/app`, `@capacitor/filesystem`, `@capacitor/share` | Zurück-Taste/Lebenszyklus, Export über Teilen-Menü (ADR-024, ADR-025) | MIT (Vorprüfung, je Paket bestätigen) | https://github.com/ionic-team/capacitor-plugins |

**Nicht verwendet:** `zod` (ADR-021), i18n-Bibliotheken (ADR-023), Router-Bibliotheken (ADR-024).

## Build / Entwicklung / Test

| Paket / Tool | Funktion | Vorläufige Lizenz | Quelle |
|---|---|---|---|
| `vite`, `@vitejs/plugin-react` | Web-Build | Vite: MIT; Plugin getrennt prüfen | https://github.com/vitejs/vite/blob/main/LICENSE |
| `typescript` | Sprache/Compiler | vor Installation prüfen | https://github.com/microsoft/TypeScript |
| `@capacitor/cli`, `@capacitor/android` | Android-Integration | Capacitor-Hauptprojekt: MIT; konkrete Artefakte prüfen | https://github.com/ionic-team/capacitor/blob/main/LICENSE |
| `vitest`, `@vitest/coverage-v8` | Unit-Tests/Coverage | Vitest: MIT; konkret prüfen | https://github.com/vitest-dev/vitest/blob/main/LICENSE |
| `@playwright/test` | Browser-E2E | Apache-2.0 | https://github.com/microsoft/playwright/blob/main/LICENSE |
| `eslint`, `typescript-eslint` | Linting | ESLint: MIT; Plugins einzeln prüfen | https://github.com/eslint/eslint |
| `prettier` | Formatting | MIT | https://github.com/prettier/prettier/blob/main/LICENSE |
| `@testing-library/react`, `@testing-library/jest-dom` | DOM-Tests | konkret prüfen | https://github.com/testing-library |
| `@types/react`, `@types/react-dom`, `@types/node`, `jsdom` | Typen/DOM-Tests | konkret prüfen | Paket-Metadaten nach Installation |
| `vite-plugin-pwa` | Service Worker/Manifest (ADR-026) | MIT (Vorprüfung) | https://github.com/vite-pwa/vite-plugin-pwa |
| `@eslint/js`, `globals` | ESLint-Basisregeln und Globals | MIT (Vorprüfung) | https://github.com/eslint/eslint / https://github.com/sindresorhus/globals |
| `@testing-library/user-event` | Benutzerinteraktion in Komponententests | MIT (Vorprüfung) | https://github.com/testing-library/user-event |
| `@axe-core/playwright` | Barrierefreiheitsprüfung in E2E (PD-010) | MPL-2.0 (Vorprüfung; nur Entwicklung, laut ADR-027 erlaubt) | https://github.com/dequelabs/axe-core-npm |
| Node.js, pnpm | Toolchain | Tools gesondert prüfen | https://nodejs.org/ / https://pnpm.io/ |

**Wichtig:** React Flow Pro-Beispiele/Templates stehen unter gesonderten Bedingungen. Nutze nur die MIT-lizenzierte `@xyflow/react`-Bibliothek und selbst entwickelte Widgets.

## Android und Build-Toolchain

JDK, Android SDK/Build Tools, Gradle, Android Gradle Plugin und deren transitiven Maven/Gradle-Abhängigkeiten zur Buildzeit anhand der tatsächlichen Komponenten verifizieren. Gradle-Wrapper nur nach überprüfter Herkunft. Eine Debug-APK beweist kein erfolgreiches Emulator-Szenario; beides getrennt protokollieren.

## Installationsstrategie

1. Kompatible stabile Versionen und Node/JDK/Android-SDK-Anforderungen anhand offizieller Quellen festlegen.
2. Projekt mit `pnpm` initialisieren; Paketliste aus `bootstrap/dependencies.json` übernehmen.
3. `pnpm-lock.yaml`, `package.json`, Toolchain-Versionen und Android-Projekt-Gradle-Dateien **git-versionieren**.
4. `pnpm licenses list --json` (falls im gewählten pnpm verfügbar) bzw. verifiziertes License-Checker-Tool installieren; transitive Angaben prüfen.
5. Automatisierte unknown-/restricted-License-Policy gemäß ADR-027 (Allowlist, `tools/check-licenses.mjs`, `docs/legal/license-exceptions.md`) einrichten, Version und SPDX in `docs/legal/third-party-licenses.md` fortschreiben.
6. Runtime-/Dev-/Android-Lizenzhinweise in `THIRD_PARTY_NOTICES.md` und App-Distribution beifügen, wo erforderlich.

Die Webrecherche bestätigt nach heutigem Stand unter anderem MIT für React, PixiJS, React Flow, Zustand, Vite, Vitest und Capacitor sowie Apache-2.0 für Playwright. **Sie ersetzt kein versionsgenaues Audit**.
