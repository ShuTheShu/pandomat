# Entwicklungsfortschritt

Meilensteine gemäß [`roadmap.md`](roadmap.md) (M0–M7). Der Coding-Agent aktualisiert diese Tabelle nach jeder wirklichen Umsetzung mit Datum, Commit-Hash, ausgeführten Prüfungen und ggf. Blockern. „Fertig“ nur mit Prüfnachweis.

| Meilenstein | Status | Nachweis |
|---|---|---|
| M0 Spezifikationspaket | Fertig | Git-Historie bis `4952e30`, `python tools/validate_bundle.py` |
| M0.1 Konsistenzprüfung und Entscheidungen | Fertig (25.11.2026) | PD-005–PD-010, ADR-019–028, Diagnosekatalog, Coding Guidelines, Glossar, Automaten-Golden-Fälle, Seed-Level L07–L09; `python tools/validate_bundle.py` grün inkl. Schema-Validierung der Fixtures; Mutationsproben (4/4 erkannt) |
| M1 Toolchain & Core | Offen | – |
| M2 Automaten & headless Simulation | Offen | – |
| M3 Welt & Grafik | Offen | – |
| M4 Programmeditor & Debugger | Offen | – |
| M5 Aufgaben & Leveleditor | Offen | – |
| M6 Speicherung, PWA & Politur | Offen | – |
| M7 Android & Release-QA | Offen | – |

## Protokoll

### 25.11.2026 – M0.1 Konsistenzprüfung

- Behobene Widersprüche: `potFront` in TOR-06, „vier ADRs“, Feldname `success`/`successCriteria`, Referenzlösungspfad, drei verschiedene Meilensteinzählungen, nicht auflösbare Schema-`$id`/`$ref`, fehlende Schemafelder (`sourceLevel`, Graph-Layout), uneinheitliches ADR-Format.
- Getroffene Entscheidungen (vom Projektinhaber delegiert und freigegeben): PD-005 bis PD-010, ADR-019 bis ADR-028.
- Prüfung: `python tools/validate_bundle.py` → OK (28 ADRs, 8 Schemas, 31 Engine- und 27 Automaten-Golden-Fälle, 9 Seed-Level, 18 Referenzläufe). Schema-Validierung mit lokal vorhandenem `jsonschema` 3.2 (Draft-7-Schlüsselwortmenge, die Schemas nutzen keine 2020-12-spezifischen Schlüsselwörter).
- Nicht geprüft: keine TypeScript-Engine, keine App, kein Android.
