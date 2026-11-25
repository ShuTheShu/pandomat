# Drittanbieter-Lizenzen – Vorprüfung (kein finales SBOM)

**Stand: 25.11.2026.** Es wurden noch **keine Dependencies installiert und keine konkreten Versionen/Transitive aufgelöst**. Die folgenden Angaben sind aus den öffentlich einsehbaren Projektlizenzen entnommen. Eine Versionsprüfung und ein vollständiges Android-/npm-Audit sind Voraussetzung für eine Veröffentlichung.

| Komponente | Projektlizenz (vorläufig) | Quelle | Status |
|---|---|---|---|
| React / React DOM | MIT | https://github.com/facebook/react/blob/main/LICENSE | Quelle geprüft, **Version offen** |
| PixiJS | MIT | https://github.com/pixijs/pixijs/blob/dev/LICENSE | Quelle geprüft, Version offen |
| React Flow (`@xyflow/react`) | MIT | https://github.com/xyflow/xyflow/blob/main/packages/react/package.json | Quelle geprüft, Version offen; Pro-Assets **separat** |
| Zustand | MIT | https://github.com/pmndrs/zustand/blob/main/LICENSE | Quelle geprüft, Version offen |
| Vite | MIT | https://github.com/vitejs/vite/blob/main/LICENSE | Quelle geprüft, Version offen |
| Vitest | MIT | https://github.com/vitest-dev/vitest/blob/main/LICENSE | Quelle geprüft, Version offen |
| Capacitor | MIT | https://github.com/ionic-team/capacitor/blob/main/LICENSE | Quelle geprüft, CLI/Android separat versionieren |
| Playwright | Apache-2.0 | https://github.com/microsoft/playwright/blob/main/LICENSE | Quelle geprüft, NOTICE prüfen |
| ESLint | MIT | https://github.com/eslint/eslint | Quelle geprüft, Version offen |
| Prettier | MIT | https://github.com/prettier/prettier/blob/main/package.json | Quelle geprüft, Version offen |
| Ajv | MIT | https://github.com/ajv-validator/ajv | Vorprüfung aus Wissensstand, **nicht online verifiziert**, Version offen |
| idb | ISC | https://github.com/jakearchibald/idb | Vorprüfung, nicht online verifiziert, Version offen |
| vite-plugin-pwa (inkl. Workbox) | MIT | https://github.com/vite-pwa/vite-plugin-pwa | Vorprüfung, nicht online verifiziert; Workbox transitiv prüfen |
| Capacitor-Plugins app/filesystem/share | MIT | https://github.com/ionic-team/capacitor-plugins | Vorprüfung, nicht online verifiziert |
| @axe-core/playwright, axe-core | MPL-2.0 | https://github.com/dequelabs/axe-core-npm | Vorprüfung; nur Entwicklung (ADR-027) |
| Android Gradle / Maven Artefakte | nicht pauschal geklärt | pro Artefakt | **offen** |
| Sonstige npm-Transitiven | nicht geklärt | pro lockfile-Eintrag | **offen** |

## Arbeitsauftrag an den Agenten

Nach `pnpm install` exakte installierte Versionen, Lizenz-ID, copyright/NOTICE und Laufzeitstatus in einem maschinenlesbaren Bericht erfassen; `THIRD_PARTY_NOTICES.md` automatisch/prüfbar aktualisieren. Auch Gradle-/Capacitor-Plugin-Bibliotheken auditieren. Kein generisches 'alle MIT' behaupten.
