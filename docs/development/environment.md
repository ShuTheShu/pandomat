# Arbeitsumgebung

## Geprüfte Umgebung (25.11.2026, M1)

| Werkzeug | Version | Hinweis |
|---|---|---|
| Windows 11 Pro | 10.0.26200 | Entwicklungsrechner |
| Git | 2.56.1.windows.1 | `.gitattributes` erzwingt LF im Arbeitsverzeichnis |
| Node.js | 26.13.1 | `package.json` verlangt `>=22.12.0` (Vitest 5, Capacitor 8) |
| npm | 11.20.0 | nur zur Installation von pnpm |
| pnpm | 12.23.0 | `packageManager` in `package.json`; Corepack ist ab Node 25 nicht mehr enthalten, daher `npm install -g pnpm@12.23.0` |
| Python | 3.9.7 | Spezifikations-Preflight; `jsonschema` (optional) für die Schema-Validierung der Fixtures |
| Playwright-Browser | Chromium 1255, Firefox 1572, WebKit 2388 | `pnpm exec playwright install chromium firefox webkit` |
| Android SDK / JDK / Emulator | – | noch nicht eingerichtet (M8, verschoben) |

### Versionsentscheidungen

- **TypeScript 6.0.3 statt 7.0.2:** `typescript-eslint` 8.74 unterstützt TypeScript nur `<6.1`. Ein Wechsel auf TypeScript 7 folgt, sobald `typescript-eslint` ihn unterstützt; die Architekturtests nutzen die JS-Compiler-API von TypeScript 6.
- **pnpm `minimumReleaseAge`:** pnpm 12 lehnt Pakete ab, die jünger als 24 Stunden sind. Statt Ausnahmen einzutragen, wurden die jeweils letzten älteren Versionen gewählt (`vitest`/`@vitest/coverage-v8` 5.1.1, `@types/node` 26.6.6, `@types/react` 19.3.0).
- **Ausstehende pnpm-Freigabe „pixi.js skills“:** `pixi.js` hat keine Install-Skripte; pnpm meldet nur ein mitgeliefertes `skills`-Verzeichnis für KI-Agenten. Es wird für die App nicht benötigt und bewusst **nicht** freigegeben (`pnpm approve` nicht ausführen).
- **ESLint statt oxlint:** Das aktuelle Vite-Gerüst bringt oxlint mit; gemäß Plan wird ESLint mit `typescript-eslint` verwendet (Modulgrenzen, typbasierte Regeln).

## Einrichtung

```bash
npm install -g pnpm@12.23.0       # falls pnpm fehlt
pnpm install                      # exakt nach pnpm-lock.yaml
pnpm exec playwright install chromium firefox webkit
```

## Befehle

| Befehl | Zweck |
|---|---|
| `pnpm dev` | Entwicklungsserver (http://localhost:5173) |
| `pnpm build` | Typecheck + Produktions-Build nach `dist/` |
| `pnpm preview` | Build lokal ausliefern (http://localhost:4173) |
| `pnpm typecheck` | `tsc -b` über core (ohne DOM), app, test, node |
| `pnpm lint` | ESLint, keine Warnungen erlaubt |
| `pnpm format` / `pnpm format:check` | Prettier |
| `pnpm test` / `pnpm test:coverage` | Vitest (Projekte `node` und `dom`), Coverage-Gate 90 % für `core`/`simulation` |
| `pnpm test:e2e` | Playwright gegen den Produktions-Build, 6 Browser-/Viewport-Projekte inkl. axe |
| `pnpm spec:check` | `tools/validate_bundle.py` mit `python3`, `python` oder `py -3` |
| `pnpm licenses:check` / `pnpm licenses:update` | Lizenzprüfung und Bericht nach ADR-027 |
| `pnpm check` | spec:check, typecheck, lint, format:check, test, licenses:check |
| `pnpm exec playwright test e2e/visual.spec.ts --update-snapshots` | Pixel-Baselines neu erzeugen – nur nach Sichtprüfung der Änderung |
| `python tools/update_asset_manifest.py` | Hashes/Abmessungen der Produktionsgrafiken im `assets-manifest.json` nachführen |

### Auf einem Tablet oder Telefon im lokalen Netz ausprobieren

```sh
pnpm build
pnpm preview --host 192.168.x.y   # eigene IP-Adresse; oder --host für alle Netzwerkschnittstellen
```

Auf dem Gerät dann `http://192.168.x.y:4173` öffnen.

- **Kein sicherer Kontext:** Über `http` mit einer IP-Adresse ist die Seite kein „sicherer Kontext“ (das sind nur `https` und `localhost`). Deshalb gilt:
  - Der Service Worker registriert sich nicht. Offline-Betrieb und „Neue Version verfügbar“ lassen sich so nicht prüfen.
  - `crypto.randomUUID` fehlt. Ids entstehen deshalb über `platform/ids.ts` (`randomId`), das auf `crypto.getRandomValues` ausweicht. Neuer Code darf `crypto.randomUUID` und `crypto.subtle` nicht direkt in der App verwenden.
- **Eigene Daten:** IndexedDB und Einstellungen gehören zur Adresse (Origin). Auf dem Tablet beginnt man also mit einem leeren Lernpfad.
- **Firewall:** Ist das Netzwerkprofil in Windows „Öffentlich“ und die Firewall dort aktiv, muss Node.js eingehende Verbindungen annehmen dürfen.
- **Port belegt:** `pnpm preview` nutzt fest Port 4173 (`strictPort`). Läuft dort noch eine alte Vorschau, bricht der Befehl mit „Port 4173 is already in use“ ab. Dann die alte Vorschau beenden oder `--port 4174` angeben.

Die E2E-Tests bauen die App mit `PANDA_RENDER_LAB=1`, damit die Testseite `render-lab.html` enthalten ist. Für eine Auslieferung immer `pnpm build` (ohne diese Variable) verwenden.

Vor einem Merge zusätzlich `pnpm build` und `pnpm test:e2e` (siehe Coding Guidelines §10).

## Android

Ein Android Virtual Device nach offizieller Capacitor-/Android-Dokumentation anlegen und dokumentieren: Android API-Level, Systemimage, Auflösung, Emulator-Version. Installieren/Starten/Orientierung/Dateiimport/Offline/Datenerhalt prüfen. Nie einen Emulator-Test behaupten, der mangels SDK nicht durchgeführt wurde. (Meilenstein M8, vom Projektinhaber verschoben.)
