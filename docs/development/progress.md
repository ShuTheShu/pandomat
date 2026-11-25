# Entwicklungsfortschritt

Meilensteine gemäß [`roadmap.md`](roadmap.md) (M0–M7). Der Coding-Agent aktualisiert diese Tabelle nach jeder wirklichen Umsetzung mit Datum, Commit-Hash, ausgeführten Prüfungen und ggf. Blockern. „Fertig“ nur mit Prüfnachweis.

| Meilenstein | Status | Nachweis |
|---|---|---|
| M0 Spezifikationspaket | Fertig | Git-Historie bis `4952e30`, `python tools/validate_bundle.py` |
| M0.1 Konsistenzprüfung und Entscheidungen | Fertig (25.11.2026) | PD-005–PD-010, ADR-019–028, Diagnosekatalog, Coding Guidelines, Glossar, Automaten-Golden-Fälle, Seed-Level L07–L09; `python tools/validate_bundle.py` grün inkl. Schema-Validierung der Fixtures; Mutationsproben (4/4 erkannt) |
| M1 Toolchain & Core | **Teilweise** – Toolchain/Fundament fertig (25.11.2026), Core-Weltregeln und Engine-Golden-Tests offen | siehe Protokoll „M1 Teil 1“ |
| M2 Automaten & headless Simulation | Offen | – |
| M3 Welt & Grafik | Offen | – |
| M4 Programmeditor & Debugger | Offen | – |
| M5 Aufgaben & Leveleditor | Offen | – |
| M6 Speicherung, PWA & Politur | Offen | – |
| M7 Android & Release-QA | Offen | – |

## Protokoll

### 25.11.2026 – M1 Teil 1: Entwicklungsumgebung und Projektfundament

Umgebung und Versionsentscheidungen: [`environment.md`](environment.md); Lizenzen: [`../legal/third-party-licenses.md`](../legal/third-party-licenses.md).

**Umgesetzt:** pnpm-Projekt mit exakt fixierten Abhängigkeiten; tsconfig-Aufteilung (core ohne DOM-/Node-Typen, app, test, node); ESLint (typbasiert, Modulrestriktionen), Prettier, Vite, Vitest (Projekte node/jsdom, Coverage-Gate 90 % für core/simulation), Playwright (6 Projekte nach PD-010, axe); typisierte i18n-Schicht (ADR-023); deutsche Start-Shell; `src/core/limits.ts` (PD-007); Modulstruktur nach ADR-019 mit README je Modul; Architekturtests (Modulgrenzen, JSX-Literale, i18n-Vollständigkeit, Schema-Grenzen); Lizenzprüfung, Bericht und Notices (ADR-027).

**Tatsächlich ausgeführte Prüfungen (alle erfolgreich):**

| Befehl | Ergebnis |
|---|---|
| `pnpm spec:check` | OK – 28 ADRs, 8 Schemas, 31 + 27 Golden-Fälle, 9 Seed-Level, 18 Referenzläufe, Fixtures gegen Schemas validiert |
| `pnpm typecheck` | OK (`tsc -b`, 4 Projekte) |
| `pnpm lint` | OK, 0 Warnungen |
| `pnpm format:check` | OK |
| `pnpm test:coverage` | 7 Dateien, 42 Tests bestanden; Coverage gesamt 97,6 % Statements / 89,3 % Branches |
| `pnpm build` | OK – `dist/` (JS 221,8 kB, gzip 69,5 kB) |
| `pnpm test:e2e` | 18/18 bestanden (Chromium Desktop/Tablet quer/Tablet hoch/Telefon, Firefox, WebKit; inkl. axe ohne serious/critical) |
| `pnpm licenses:check` | OK – 621 Pakete, 48 ausgeliefert, keine Ausnahmen |
| `pnpm dev` + Browser | Start-Shell auf 1440×900 und 360×800 per Playwright-Screenshot geprüft, keine Konsolenfehler |

**Gegenproben:** DOM-Zugriff in `src/core` scheitert am Typecheck (`tsconfig.core.json`); eine ungetestete Funktion in `src/core` lässt den 90-%-Coverage-Gate scheitern; Lizenzrichtlinie mit GPL/unknown/MPL-in-Auslieferung negativ getestet.

**Offen / Hinweise:**

- Core-Weltregeln, Engine-Golden-Tests (zweiter Teil von M1) – nächster Schritt.
- Kein CI-Workflow (`.github/workflows/*.yml`) – geplant für M7; die lokale Prüfkette `pnpm check` entspricht dem geplanten `web.yml`.
- PWA (`vite-plugin-pwa`) und Capacitor (`cap init`/`cap add android`) sind installiert, aber bewusst noch nicht konfiguriert (M6/M7). Android SDK, JDK und Emulator sind auf dem Rechner nicht eingerichtet; **kein Android-Build, kein Emulatortest**.
- Content Security Policy (docs/security-and-recovery.md) noch nicht im Build gesetzt (M6).
- pnpm meldet „Packages awaiting approval: pixi.js skills“; bewusst nicht freigegeben (siehe environment.md).
- `glob@11.1.0` (transitiv über `workbox-build`) ist als veraltet markiert; kein Handlungsbedarf, bis `vite-plugin-pwa` aktualisiert.
- Die Schema-Validierung der Fixtures im Python-Preflight nutzt `jsonschema` 3.2 (Draft-7-Schlüsselwortmenge); vollständige 2020-12-Validierung erfolgt später mit Ajv (ADR-021).

### 25.11.2026 – M0.1 Konsistenzprüfung

- Behobene Widersprüche: `potFront` in TOR-06, „vier ADRs“, Feldname `success`/`successCriteria`, Referenzlösungspfad, drei verschiedene Meilensteinzählungen, nicht auflösbare Schema-`$id`/`$ref`, fehlende Schemafelder (`sourceLevel`, Graph-Layout), uneinheitliches ADR-Format.
- Getroffene Entscheidungen (vom Projektinhaber delegiert und freigegeben): PD-005 bis PD-010, ADR-019 bis ADR-028.
- Prüfung: `python tools/validate_bundle.py` → OK (28 ADRs, 8 Schemas, 31 Engine- und 27 Automaten-Golden-Fälle, 9 Seed-Level, 18 Referenzläufe). Schema-Validierung mit lokal vorhandenem `jsonschema` 3.2 (Draft-7-Schlüsselwortmenge, die Schemas nutzen keine 2020-12-spezifischen Schlüsselwörter).
- Nicht geprüft: keine TypeScript-Engine, keine App, kein Android.
