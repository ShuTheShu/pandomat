# Arbeitsumgebung vorbereiten

## Voraussetzungen

Git, Node.js in von den gewählten Paketen unterstützter LTS-Version, `corepack`/pnpm, Android Studio, Android SDK und Emulator, passendes JDK/Gradle, Browser mit Playwright-Unterstützung sowie Python 3 für den Starter-Kit-Preflight.

## Preflight

```bash
python3 tools/validate_bundle.py
```

Dies validiert nur das Dokumentationspaket und die Fixtures, **nicht** die App.

## Initialisierung der Anwendung durch den Agenten

Siehe `bootstrap/commands.md`. Das App-Paket `package.json` und Lockfile werden erst dann generiert. Die bestehende Ordnerstruktur, Grafiken, ADRs und Git-Commits müssen erhalten bleiben. Vor allem keine Lizenzentscheidung automatisch treffen.

## Android

Ein Android Virtual Device nach offizieller Capacitor-/Android-Dokumentation anlegen und dokumentieren: Android API-Level, Systemimage, Auflösung, Emulator-Version. Installieren/Starten/Orientierung/Dateiimport/Offline/Datenerhalt prüfen. Nie einen Emulator-Test behaupten, der mangels SDK nicht durchgeführt wurde.
