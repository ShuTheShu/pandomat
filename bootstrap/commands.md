# Installations- und Bootstrap-Hinweise für Agenten

**Nicht als funktionierende App behandeln:** `package.template.json` enthält absichtlich nicht installierbare Platzhalter `&lt;RESOLVE_COMPATIBLE_VERSION&gt;` und ist nur ein Installationsplan. Es gibt noch keine App-Sources, kein Lockfile und kein `android/`-Projekt.

## Kontrollierter Ablauf

1. Git-Status prüfen und bestehende M0-Dokumentation bewahren.
2. Offizielle Kompatibilitätstabellen von React, PixiJS, React Flow, Vite, Capacitor/Gradle/Android sowie Node.js prüfen.
3. Im Root das echte `package.json` aus einem aktuellen React/Vite/TypeScript-Scaffold erstellen, **nicht** die Template-Platzhalter kopieren. Templates ggf. in temporärem Verzeichnis erzeugen und Quellen in dieses bestehende Repo integrieren.
4. Benötigte Pakete aus `bootstrap/dependencies.json` mit pnpm installieren, exakte Versionsstände und Lockfile committen. Optional-Pakete nur nach begründetem Bedarf.
5. `pnpm dev`, `pnpm build`, `pnpm test`, `pnpm test:e2e` als echte Scripts implementieren, nicht nur leer eintragen.
6. `npx cap init` und `npx cap add android` gemäß aktueller offizieller Dokumentation ausführen, Capacitor-Konfiguration und `android/`-Projekt committen. `assembleDebug`/Emulatorlauf tatsächlich überprüfen.
7. Eine echte Lizenzprüf-Pipeline wählen, die npm-/Gradle-Reports aus dem installierten Graph erzeugt. Unbekannte Lizenzen als Blocker behandeln.

## Empfohlene Reihenfolge der Kernpakete (Namen, **keine** Versionsgarantie)

```text
Runtime:      react react-dom pixi.js @xyflow/react zustand @capacitor/core
Build/Tests:  vite @vitejs/plugin-react typescript vitest @vitest/coverage-v8 @playwright/test
Android:      @capacitor/cli @capacitor/android
Quality:      eslint typescript-eslint prettier
Optional:     idb zod vite-plugin-pwa @capacitor/filesystem @capacitor/share
```

Android: dokumentiere AVD/API, genaue Gradle/JDK/SDK-Kombination und Testergebnisse. Vor einem öffentlichen Release Root-Lizenz, Drittanbieter-Notices, Signierung und Store-Regeln klären.
