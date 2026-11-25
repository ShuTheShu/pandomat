# ADR-030: Sandbox-Arbeitsfläche, Programmeditoren und Debugger-Bedienung

**Status:** Accepted (25.11.2026; vom Projektinhaber delegiert und freigegeben – Detailentscheidungen innerhalb von PD-005, PD-006, PD-010, ADR-009, ADR-010, ADR-022, ADR-024, ADR-028, nicht Implementierungsnachweis)  
**Gültig für:** Panda Garden v1

## Kontext
`requirements.md` §E/§F, `ui-and-interactions.md` und die ADRs legen fest, *dass* Graph und Tabelle ein Modell bearbeiten, die Tabelle auf Telefonen zuerst kommt und der Debugger auf Snapshots läuft. Offen waren Layout-Grenzen, Standardwerte neuer Elemente, Verhalten der Welt während einer Simulation, Takt und Animation sowie die Graph-Bedienung.

## Entscheidung
- **Layout:**
  - Ab 1024 px Breite stehen links Welt und Debugger, rechts das Programm mit den Reitern „Tabelle“ und „Graph“.
  - Darunter (Telefon, Tablet hoch) ist jede Ansicht – Welt, Tabelle, Graph, Debugger – eine eigene Seite mit Reiter-Navigation; `#/sandbox` öffnet die Tabelle (ADR-010).
- **Dokumente und Undo:**
  - Welt und Programm sind getrennte Dokumente mit je eigener Undo-Historie.
  - Das Programm-Dokument umfasst Automat und Graph-Layout. Knotenverschiebungen sind rückgängig machbar, machen aber keinen Lauf veraltet und ändern den Automaten-Hash nicht.
  - Strg+Z und Strg+Y wirken im jeweils fokussierten Bereich.
- **Neue Elemente:**
  - Zustände heißen „Zustand N“ und haben die IDs `s1, s2, …`; Regeln haben die IDs `t1, t2, …`. IDs erscheinen nie in der Oberfläche, Regeln heißen „Regel N in „Zustand““.
  - Eine neue Regel zeigt auf ihren eigenen Zustand und erhält die erste noch nicht abgedeckte Sensorbelegung; dadurch entsteht standardmäßig keine Überschneidung.
  - Der letzte Zustand kann nicht gelöscht werden (neuer Editor-Code `CANNOT_REMOVE_LAST_STATE`).
- **Graph:**
  - React Flow (MIT) mit sichtbarer Attribution, ohne Pro-Funktionen.
  - Standardlayout: ein Raster mit drei Spalten (320 × 220), STOP nach den Zuständen. *Abgelöst durch ADR-034 (25.11.2026): 400 × 260 und frei schwebende Kanten auf getrennten Spuren.*
  - Die Ansicht passt sich an, sobald die Knoten vermessen sind und wenn sich die Zahl der Knoten ändert.
  - Löschen nur über Schaltflächen; die Entf-Taste von React Flow ist abgeschaltet, um versehentliches Löschen zu vermeiden.
  - Wird ein Verbindungspunkt auf einen anderen Zustand gezogen, entsteht eine Regel. Ein Detailbereich nutzt dieselben Steuerelemente wie die Tabelle.
- **Markierungen nur mit Text oder Linienart (PD-010):** „→ Start“, „▶ aktiv“, „▶ zuletzt ausgeführt“, „⚠ Fehler“ (zusätzlich gestrichelte Linie), „! Warnung“. Der Laufstatus wird ausgeschrieben, z. B. „Normal beendet – Stopp erreicht“ oder „Schrittlimit erreicht – kein normales Ende“.
- **Simulation:**
  - Der erste Start bzw. Einzelschritt erzeugt den Lauf aus der aktuellen Welt und dem aktuellen Programm.
  - Solange ein Lauf existiert, zeigt der Weltbereich den Snapshot schreibgeschützt (mit Hinweis). Zum Bearbeiten der Welt wird die Simulation zurückgesetzt.
  - Änderungen am Programm (nicht am Layout) oder an der Welt machen einen Lauf veraltet (PD-006).
  - Ein Einzelschritt während eines laufenden Laufs pausiert ihn.
  - Das Schrittlimit der Sandbox (Standard 10 000) ist vor dem Start einstellbar.
  - Ein Verlaufsregler springt zu jedem aufgezeichneten Schritt (`jumpTo`).
- **Takt und Animation:**
  - Tempo „langsam / normal / schnell / sehr schnell“ = 1000 / 500 / 200 / 60 ms je Schritt; „maximal“ = bis zu 500 Schritte je 16 ms ohne Animation.
  - Eine Animation dauert 80 % des Schrittabstands und entfällt bei `prefers-reduced-motion`.
  - Ein Schritt mit mehreren Aktionen wird Aktion für Aktion animiert.
- **Entwicklungsserver:** PixiJS und React Flow werden vorgebündelt (`optimizeDeps`). Andernfalls lädt Vite beim ersten Öffnen des Graphen die Seite neu, und der noch nicht gespeicherte Sandbox-Zustand geht verloren.

## Alternativen
- Ein gemeinsames Undo für Welt und Programm: verwirrend, wenn ein Rückgängig die Welt ändert, während man am Programm arbeitet.
- Die Welt während einer Simulation bearbeitbar lassen: widerspricht den Snapshots aus `requirements.md` §C.
- Automatisches Graph-Layout per Bibliothek (z. B. dagre): eine zusätzliche Abhängigkeit für wenig Nutzen bei kleinen Automaten.

## Konsequenzen
- Die Sandbox ist bis zur Persistenz (M6) nur bis zum Neuladen erhalten.
- Lernmodus und Leveleditor (M5) verwenden dieselben Bereiche: Programm, Debugger und Weltansicht.

## Test-/Compliance-Nachweis
- Unit-Tests der Automatenbefehle (inklusive Property-Test), des Programm-Stores und des Simulations-Controllers mit Fake-Timern sowie der Animationsinterpolation.
- `e2e/program.spec.ts` in allen sechs Projekten inklusive axe.
- Visuelle Baselines für Graph, Tabelle (0/1/5 Sensoren) und Animationsbilder.

## Ablösung
Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
