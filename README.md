# Panda Garden – agentenbereites Spezifikations-Repository

**Status: M1–M6 abgeschlossen** (drei offene Punkte in [`progress.md`](docs/development/progress.md)). Stand: 26. November 2026. Nutzbar sind der Lernpfad mit neun eingebauten Leveln, animierten Testläufen, Fortschritt und geführter Einführung, die Sandbox mit Welteditor, Übergangstabelle, Zustandsdiagramm und Debugger, „Level erstellen“, Projekte, Import/Export und Backup – alles automatisch lokal gespeichert und nach dem ersten Laden offline nutzbar (PWA). Getestet in Chromium, Firefox und WebKit auf Desktop, Tablet und Telefon. Android ist auf Wunsch des Projektinhabers auf Meilenstein M8 verschoben. Befehle: [`docs/development/environment.md`](docs/development/environment.md).

Panda Garden ist eine eigenständige, deutschsprachige, offlinefähige Lernumgebung für deterministische Mealy-Automaten. Ein Panda bewegt sich durch einen Zen-inspirierten Garten; Lernende erstellen Programme als Zustandsdiagramm oder Übergangstabelle. Ein Web-/PWA-Build und eine Android-App auf Basis derselben React/TypeScript-Codebasis sind das Entwicklungsziel.

Dieses Repository liefert **den vollständigen Entwicklungsauftrag**, konsolidierte Produktentscheidungen (PD-001–PD-010), 28 Architecture Decision Records, Coding Guidelines, UI-/Grafikreferenzen, formale Spielregeln, Level-/Projektformate, QA-Vorgaben, Golden-Fixtures, Lizenz- und Dependency-Recherchen. Level, Leveleditor, Speicherung, Android-App und CI sind noch **nicht implementiert**. Die npm-Abhängigkeiten sind installiert und in `pnpm-lock.yaml` fixiert.

## Sofortiger Einstieg für einen Coding-Agenten

1. Lies [`AGENTS.md`](AGENTS.md), dann [`BOOTSTRAP_AGENT_PROMPT.md`](BOOTSTRAP_AGENT_PROMPT.md).
2. Lies die verbindlichen [Produktentscheidungen](docs/specification/accepted-product-decisions.md), [Engine-Semantik](docs/specification/game-semantics.md) und [Definition of Done](docs/specification/acceptance-criteria.md).
3. Verstehe die visuelle [Referenzhierarchie](docs/design/README.md), bevor du Assets implementierst.
4. Prüfe [`bootstrap/dependencies.json`](bootstrap/dependencies.json) und [Lizenzvorgaben](docs/legal/license-policy.md), wähle kompatible **konkrete Versionen**, erstelle und committe erst dann ein Lockfile.
5. Implementiere gemäß [Meilensteinen](docs/development/roadmap.md) und führe Tests und Git-Commits nach fachlich abgeschlossenen Schritten aus.
6. Führe vor dem Start `python3 tools/validate_bundle.py` (unter Windows `python tools/validate_bundle.py`) aus; dieses Kommando prüft ausschließlich die **Spezifikationslieferung**, nicht die zukünftige Anwendung.

## Was bereits feststeht

- Zielgruppe: Informatikunterricht ab Klasse 7; Sandbox **und** Aufgabenmodus.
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
| ADRs (001–028) | [`docs/decisions/`](docs/decisions/) |
| Golden Tests und Abnahmematrix | [`fixtures/`](fixtures/) / [`docs/testing/`](docs/testing/) |
| Grafische Referenzen und Provenienz | [`docs/design/`](docs/design/) |
| Abhängigkeiten und Lizenzen | [`docs/development/dependencies.md`](docs/development/dependencies.md), [`docs/legal/`](docs/legal/) |
| Technischer Start- und Installationsplan | [`bootstrap/`](bootstrap/) |

## Rechtliche Hinweise

Eine Lizenz für **den eigenen Projektinhalt** ist noch offen. Es gibt absichtlich keine Root-`LICENSE`. Eine freie Wiederverwendung des Inhalts folgt daraus **nicht**. Für die später installierten Bibliotheken gelten deren eigene Lizenzen; siehe [`docs/legal/`](docs/legal/). KI-generierte Bilder im Referenzordner sind **Mood-/Designreferenzen, keine fertigen Produktions-Assets**; die Asset-Rechte sind vor Veröffentlichung getrennt zu prüfen und zu dokumentieren.

## Qualitätshierarchie

Verbindliche Produktentscheidungen → formale Spielregeln, Diagnosekatalog und Abnahmekriterien → ADRs → Produktspezifikation (`requirements.md`) und weitere Spezifikationen → UI-Spezifikation → Coding Guidelines → Referenzbilder → historische Ideen. Bei Widersprüchen ist die höherstehende Ebene maßgeblich. Insbesondere **kein Blockly** in v1 und **keine zufälligen Zusatzmechaniken** aus Illustrationen übernehmen.
