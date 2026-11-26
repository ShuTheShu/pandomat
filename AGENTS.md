# AGENTS.md – Regeln für Coding-Agenten

Diese Datei gilt für alle Aufgaben im Repository. Die Sprache der Anwendung und ihrer Dokumentation ist **Deutsch**; interne Codekennungen sind englisch.

## Vor jeder Implementierung

1. `README.md`, `BOOTSTRAP_AGENT_PROMPT.md`, `docs/specification/accepted-product-decisions.md`, `docs/specification/game-semantics.md`, `docs/specification/diagnostics-and-run-status.md` und relevante ADRs lesen.
2. Für Code: [`docs/development/coding-guidelines.md`](docs/development/coding-guidelines.md) und [`docs/development/glossary.md`](docs/development/glossary.md) sind verbindlich.
3. Unterschiede zu Referenzbildern erkennen: **Text-Spezifikation schlägt Bilder**.
4. Prüfen, ob die Änderung v1-Scope betrifft; Erweiterungen benötigen eine bewusste Produktentscheidung.
5. Erst vorhandene Dateien, Tests und `docs/development/progress.md` prüfen, bevor neue Strukturen angelegt werden.

## Architektur und Semantik

- `core` und `simulation` sind unabhängig von React, PixiJS, Capacitor und React Flow; Modulgrenzen gemäß ADR-019.
- Ein simulierter Schritt ist deterministisch und atomar. Sensoren werden **vor** der Aktion gelesen; eine Regel hat höchstens **eine** Aktion (PD-011).
- Die Welt ist toroidal; Bonsai schiebbar, Felsen starr; Blüten können unter Panda/Bonsai liegen.
- Kein Inventar. `placeBlossom` verbraucht keine Ressourcen.
- Sensoren werden **pro Zustand** ausgewählt, nicht global; bis zu fünf aktive Sensoren.
- Akzeptoren (PD-012, ADR-040) sind eingeschränkte Automaten derselben Engine; Beete entstehen aus dem Wort. Die vier Hilfestufen sind nur in `acceptorRules(stage)` definiert – nirgends die Stufe direkt abfragen.
- Schritt-für-Schritt-Anleitungen (PD-013, ADR-041) prüfen am Programm, ob ein Schritt erledigt ist; neue Bedienelemente, auf die eine Anleitung zeigt, brauchen ein `data-guide`.
- Der Stop-Zustand und Fehler/Manuell-Stopp/Schrittlimit sind verschiedene Ergebnisse.
- Der laufende Debugger verwendet immutable Snapshots, nicht editierbare Quelldaten.
- Der gleiche Automat wird für alle verpflichtenden Testwelten eines Levels geprüft.
- Eigene Level entstehen ohne Konten/Rollen; eingebaute Level sind schreibgeschützt und können dupliziert werden.

## UI und Design

- Der grafische Mealy-Editor und die Übergangstabelle bearbeiten **ein gemeinsames Modell**.
- Auf Telefonen ist die Tabelle der Haupteditor; der Graph bleibt zugänglich.
- Nur die vier v1-Objekte sind interaktiv. Hütten, Brücken, Teiche, Laternen etc. nur Dekoration.
- Panda in vier konsistenten Blickrichtungen; **Süden mit Augen**.
- Blüte immer gleiche logische/renderseitige Größe, auch bei Aufnahme, Ablage und Überlagerung.
- Felsen passen in ein Feld; Bonsai im **Kübel**, nicht unbestimmter Strauch.
- Kein Blockly-Befehlseditor im ersten Release, auch wenn historische Bilder ihn zeigen.

## Entwicklung und Git

- In vertikalen, ausführbaren Meilensteinen M1–M8 (`docs/development/roadmap.md`) arbeiten: erst Engine+Tests, dann Welt/UI, Editor, Aufgaben, Speicherung, Inhalte und Spielgefühl (M6.5), Release-QA, zuletzt Android (M8, vom Projektinhaber verschoben).
- Branch-, Commit- und Scope-Regeln: `docs/development/coding-guidelines.md` §10.
- Sinnvolle `feat:`, `fix:`, `test:`, `docs:`, `chore:` Conventional Commits **während** der tatsächlichen Arbeit erstellen.
- Tests mit jedem fachlichen Feature; Fehler nicht mit `skip`/Abschaltung kaschieren.
- Vor Commits relevante Checks ausführen; vor finaler Abgabe Typecheck/Lint/Tests/Web-Build/E2E sowie Android-Build oder transparenten Blocker dokumentieren.
- Keine Secrets, generierte Artefakte, `node_modules`, `dist`, signing keys oder fremde unlizenzierte Assets committen.
- `docs/development/progress.md` nach jedem Meilenstein aktualisieren; Behauptungen von 'fertig' nur mit Prüfnachweis.

## Abhängigkeiten und Lizenzen

- **Keine neue Lizenz für unseren eigenen Code festlegen.** `docs/legal/project-license.md` beachten.
- Für jede neue Runtime-/Dev-/Android-Abhängigkeit Version, SPDX-Lizenz, Quelle und Notice-Pflichten in Git dokumentieren.
- Keine kostenpflichtigen Pro-Templates, proprietären oder NC-Abhängigkeiten ohne dokumentierte Entscheidung.
- `docs/legal/third-party-licenses.md` und `THIRD_PARTY_NOTICES.md` aus der realen Dependency-Auflösung fortschreiben.
- Die momentan genannten Lizenzen sind **Vorprüfung**, keine auditierten transitive Dependencies.

## Qualitätsgrenzen

Keine tote UI, keine Schein-Tests, keine verdichteten Fehler, kein heimlicher Scope Creep, keine 'Android getestet'-Behauptung ohne Emulator-/Gerätetest. Ungeklärte Details als Entscheidung mit Begründung dokumentieren, nicht übergehen.
