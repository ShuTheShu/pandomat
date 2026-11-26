# Panda Garden

**Status: Web-Version `1.0.0-rc.1` (Release-Kandidat), Meilensteine M1–M7 abgeschlossen.** Stand: 26. November 2026. Android folgt mit M8 (vom Projektinhaber verschoben). Offene Punkte und alle Prüfnachweise: [`docs/development/release-report-web.md`](docs/development/release-report-web.md) und [`docs/development/progress.md`](docs/development/progress.md).

Panda Garden ist eine deutschsprachige, offlinefähige Lernumgebung für deterministische Mealy-Automaten, gedacht für Kinder ab 10 Jahren und den Informatikunterricht. Ein Panda bewegt sich durch einen Garten. Zuerst steuern die Kinder ihn selbst, dann schreiben sie Programme aus Zuständen und Regeln, als Übergangstabelle oder Zustandsdiagramm.

**Was die App kann:**

- **Lernpfad:** 32 Level in 7 Kapiteln, als Gartenweg mit Knobel-Abzweigungen, mit Tipps, Lexikon und animierten Testläufen.
- **Sandbox:** Welteditor, Tabelle, Graph und Debugger.
- **Eigene Level:** erstellen, als Datei oder Paket teilen.
- **Speicherung:** automatisch auf dem Gerät, mit Backup. Kein Konto, keine Cloud, keine Telemetrie.
- **Offline:** nach dem ersten Laden ohne Internet nutzbar (PWA).

## Ausprobieren

```sh
pnpm install
pnpm dev        # Entwicklung: http://localhost:5173
pnpm build      # Produktions-Build nach dist/
pnpm preview    # Build lokal: http://localhost:4173
```

Voraussetzungen und alle Befehle: [`docs/development/environment.md`](docs/development/environment.md).

**Bedienung** für Lehrkräfte, Eltern und Kinder: [`docs/user-guide.md`](docs/user-guide.md).
**Veröffentlichen** auf einem Webserver: [`docs/development/deployment.md`](docs/development/deployment.md).
**Änderungen** dieser Version: [`docs/release-notes.md`](docs/release-notes.md).

## Für Coding-Agenten

1. Lies [`AGENTS.md`](AGENTS.md), dann [`BOOTSTRAP_AGENT_PROMPT.md`](BOOTSTRAP_AGENT_PROMPT.md) und [`docs/development/progress.md`](docs/development/progress.md).
2. Lies die verbindlichen [Produktentscheidungen](docs/specification/accepted-product-decisions.md), [Engine-Semantik](docs/specification/game-semantics.md) und [Definition of Done](docs/specification/acceptance-criteria.md).
3. Verstehe die visuelle [Referenzhierarchie](docs/design/README.md), bevor du Assets änderst.
4. Neue Abhängigkeiten nur mit Lizenzprüfung ([Lizenzvorgaben](docs/legal/license-policy.md), `pnpm licenses:check`).
5. Arbeite nach den [Meilensteinen](docs/development/roadmap.md); vor jedem Commit `pnpm check`, vor einer Abgabe zusätzlich `pnpm build` und `pnpm test:e2e`.

## Was bereits feststeht

- Zielgruppe: Informatikunterricht ab Klasse 7; Kinder ab 10 Jahren sollen den Lernpfad allein schaffen (Projektinhaber, 26.11.2026). Sandbox **und** Aufgabenmodus.
- Fünf Sensoren pro Zustand **wählbar** (0–5), fünf Aktionen; ausschließlich deterministische Mealy-Automaten in v1.
- Spielfeld: Rechteck ab 3 × 3, **toroidale Ränder** auch bei Sensoren und Bonsai-Schieben.
- Objekte: Panda, Kirschblüte, Felsen, **Bonsai im Kübel**; Blüten unter Panda und Bonsai erlaubt. Blüten haben visuell stets dieselbe Größe.
- `placeBlossom` erzeugt ohne Inventar eine Blüte; `pickBlossom` entfernt sie. Kein begrenzter Vorrat.
- Frei nutzbarer Leveleditor als eigener Modus; alle Testwelten sichtbar, einzeln debugbar und mit gemeinsamem Automaten.
- Referenz-Mealy-Automat für **jedes mitgelieferte** Level Pflicht; CI muss Referenztests ausführen.
- Lokaler Fortschritt (IndexedDB, levelId + Revision), Backup/Import ohne stilles Überschreiben.
- Web/PWA und Android (Capacitor) aus einer Codebasis; zuerst Android-Emulator, keine Store-Publikation in v1.
- Deutsch zuerst, Übersetzbarkeit strukturell vorbereiten. Keine Konten, Cloud, Telemetrie.
- Ausschließlich eigene Spielgrafiken; keine KaraWeb-Dateien; **Projektlizenz noch nicht entschieden**.

## Wegweiser

| Thema | Datei |
|---|---|
| Gesamtspezifikation | [`docs/specification/requirements.md`](docs/specification/requirements.md) |
| Formale Engine-Semantik | [`docs/specification/game-semantics.md`](docs/specification/game-semantics.md) |
| Fehlercodes und Laufstatus | [`docs/specification/diagnostics-and-run-status.md`](docs/specification/diagnostics-and-run-status.md) |
| Coding Guidelines und Glossar | [`docs/development/coding-guidelines.md`](docs/development/coding-guidelines.md), [`docs/development/glossary.md`](docs/development/glossary.md) |
| Sicherheit und Wiederherstellung | [`docs/security-and-recovery.md`](docs/security-and-recovery.md) |
| Level-, Testwelt-, Fortschrittsmodell | [`docs/specification/level-and-project-model.md`](docs/specification/level-and-project-model.md) |
| Responsive UI / Editoren | [`docs/specification/ui-and-interactions.md`](docs/specification/ui-and-interactions.md) |
| ADRs (001–036) | [`docs/decisions/`](docs/decisions/) |
| Golden Tests und Abnahmematrix | [`fixtures/`](fixtures/) / [`docs/testing/`](docs/testing/) |
| Grafische Referenzen und Provenienz | [`docs/design/`](docs/design/) |
| Abhängigkeiten und Lizenzen | [`docs/development/dependencies.md`](docs/development/dependencies.md), [`docs/legal/`](docs/legal/) |
| Technischer Start- und Installationsplan | [`bootstrap/`](bootstrap/) |
| CI | [`.github/workflows/`](.github/workflows/) |
| Abschlussbericht Web | [`docs/development/release-report-web.md`](docs/development/release-report-web.md) |

## Rechtliche Hinweise

Eine Lizenz für **den eigenen Projektinhalt** ist noch offen. Es gibt absichtlich keine Root-`LICENSE`. Eine freie Wiederverwendung des Inhalts folgt daraus **nicht**. Für die später installierten Bibliotheken gelten deren eigene Lizenzen; siehe [`docs/legal/`](docs/legal/). Die Referenzbilder hat der Projektinhaber selbst erzeugt und zur Nutzung freigegeben; die Spielgrafiken sind eigene, im Repository erzeugte Vektorgrafiken (Provenienz in [`docs/legal/asset-licenses.md`](docs/legal/asset-licenses.md)).

## Qualitätshierarchie

Verbindliche Produktentscheidungen → formale Spielregeln, Diagnosekatalog und Abnahmekriterien → ADRs → Produktspezifikation (`requirements.md`) und weitere Spezifikationen → UI-Spezifikation → Coding Guidelines → Referenzbilder → historische Ideen. Bei Widersprüchen ist die höherstehende Ebene maßgeblich. Insbesondere **kein Blockly** in v1 und **keine zufälligen Zusatzmechaniken** aus Illustrationen übernehmen.
