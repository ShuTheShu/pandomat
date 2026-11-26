# Level-, Testwelt-, Projekt- und Fortschrittsmodell

## 1. Vier getrennte Dokumenttypen

**World:** Rastergröße/Topologie/Panda/Blüten/Felsen/Bonsais/dekorative Ebenen. Kein Automat, keine Lernresultate.

**Level:** ID/Revision/Metadaten/Haupttestwelt/weitere sichtbare Testwelten, Prüfbedingungen/Schrittlimit/Hinweise; kein Schüler-Automat. Eine Testwelt ist vollständig debuggbar. Mitgelieferte Level haben gesonderte maschinenlesbare Referenzlösungen.

**Project:** Eigener Automat, bearbeitbarer Arbeitsstand (Welt im Sandbox-Modus; bei Sandbox-Akzeptoren stattdessen `acceptor: {alphabet, stage, word}`, PD-012), zugeordnetes Level (`id`, `revision`) und editierbare UI-Informationen im Abschnitt `editor` (Knotenpositionen des Graphen, ADR-022). Das Layout gehört nicht zum Automaten und geht nicht in den Automaten-Hash ein. Projektänderungen dürfen eingebautes Level nie verändern.

**Progress/Backup:** lokal gespeicherte Statuswerte und Artefakte; Fortschritt wird nicht durch Projekt- oder Levelexport offengelegt.

## 2. Levelstruktur

Hauptfelder: `format`, `schemaVersion`, `id`, `revision`, `metadata` (`title`, `description`, `author`, `difficulty` 0–5, optional `story`, `tags`), optional `mode` (`program` | `direct` | `acceptor`, fehlt = `program`; `direct` = Lösung durch Direktsteuerung, „Fertig“ gilt als normaler Halt, ADR-035; `acceptor` = Sprache erkennen, PD-012), optional `sourceLevel` (`{id, revision}` des kopierten Originals), `testCases[]`, `hints[]`, optional `guide` (Schritt-für-Schritt-Anleitung oder „Was muss ich jetzt tun?“, PD-013, ADR-041).

**Akzeptor-Level** (PD-012, ADR-040): `testCases` ist leer; `acceptor` enthält `alphabet` (`none` und eine oder zwei Blütensorten), `stage` (Hilfestufe `explicit` | `readsForward` | `acceptingStates` | `classic`) und `words[]` (1–63 Einträge `{id, word, expected: accept|reject}`, je Wort höchstens 40 Zeichen). Das erste Wort ist das Hauptwort. Optional `metadata.languageNotation` als reiner Anzeigetext. Erfolg: Jedes Wort wird richtig beurteilt, und in Hilfestufe 1–3 ist kein Fall offen. Ein Wechsel von Wörtern, Urteilen, Alphabet oder Stufe ändert die Level-Semantik (neue Revision). Verbindlich ist `fixtures/schemas/level-v1.schema.json`. Ein Testfall hat `id`, `name`, `role: main|additional`, `required: boolean`, `world`, `successCriteria: {all:[...]}`, `maxSteps` und `visibility: visible` (v1 einzig erlaubt). Mindestens ein Hauptfall; eindeutige IDs. Ein Level ist **kein beliebiges Script**.

Kriterien in v1: `haltedNormally`, `noBlossomsRemaining`, `pandaAt`, `pandaFacing`, `blossomAt`, `bonsaiAt`; `noBlossomsRemaining` und `blossomAt` haben ein optionales Feld `kind` (Blütensorte, PD-012). Das Schrittlimit ist kein Kriterium, sondern das Pflichtfeld `maxSteps` der Testwelt (PD-005). Kombinierbarkeit über `all`, nicht beliebiges JS. `haltedNormally` steht in jeder Testwelt explizit in `successCriteria.all`. Genau eine Testwelt hat `role: main` und ist `required: true`. `required=false` ist informativ und darf nicht fälschlich `completed` verhindern.

## 3. Testwelten und Debugger

Jeder Lauf startet mit **identischem Automatensnapshot**, aber unabhängigem Welt-Snapshot. Beim Test aller Welten werden sie in deterministischer Reihenfolge mit definiertem Schrittlimit bewertet. Im Ergebnis für jede Welt: Status, Schrittanzahl, Kriterienergebnis, Fehlerdiagnose, zugehörige Hashes/Revisionen von Level und Automat. Ein Klick auf `Debuggen` öffnet exakt diese Welt und ermöglicht Einzelschritte, Rücksprung, Zustands-/Sensorinspektion. Das Ändern des Automaten macht alte Testergebnisse ungültig; neue Durchläufe setzen jede Testwelt zurück.

## 4. Referenzlösungen

Jedes **mitgelieferte** Level hat einen gespeicherten Referenz-Mealy-Automaten in `fixtures/levels/` (Datei `seed-reference-automata.json`, Format `panda-garden-seed-reference-automata`; später gleichwertig `fixtures/levels/reference/<levelId>.r<revision>.json`), getrennt von den Leveldateien. Der vollständige Runner muss ihn ohne Änderung gegen **alle required-Welten** ausführen und die Ziele nach normalem Halt erfüllen. Diese Fixtures sind Teil der CI-Suite und müssen mit Levelrevision und Engine-Schema versioniert sein.

Für selbst erstellte Level ist eine Referenzlösung optional; wenn keine validierte Referenzlösung existiert, steht im Editor **„Lösbarkeit nicht bestätigt“**. Eine allgemeine automatische Suche nach Lösungen ist nicht verlangt. Referenzlösungen sind nicht Teil von Endnutzer-Levelpaketen, sofern man sie nicht ausdrücklich exportiert.

## 5. Schreibschutz und Levelbearbeitung

Eingebaute Level sind unveränderlich; ob ein Level eingebaut ist, ergibt sich nur aus seiner Herkunft im App-Bundle (PD-008). `Als eigenes Level kopieren` erstellt eine neue stabile ID `custom-<UUID>` mit `sourceLevel: {id, revision}`; die Kopie gehört der lokalen Bibliothek. Leveleditor ist allen Nutzern ohne Anmeldung zugänglich. Vorschau und Editieren sind getrennte Modi. Testwelten im Lernmodus sind read-only, aber dürfen in Sandbox kopiert werden.

## 6. Lokaler Fortschritt

Schlüssel `(levelId, levelRevision)`, Status `notStarted`, `inProgress`, `completed`; `completed` ausschließlich nach Erfolg auf allen verpflichtenden Welten. Nicht bestandene Wiederholung setzt bestätigtes `completed` derselben Revision nicht zurück. Neue Revision gilt nicht automatisch als abgeschlossen, alter Verlauf bleibt sichtbar. Projektdatei des Lernenden ist separat; ein löschbares Projekt muss nicht automatisch den historischen Levelerfolg löschen.

## 7. Persistenz, Backup und Migration

IndexedDB lokal, versionierte Schemata, zuverlässiges Autosave und regelmäßiges Debounce, auch bei App-Pause. Backup enthält explizit eigene Projekte, eigene Level und Fortschritt; Import zeigt Merge-/Umbenennungs-/Überschreibkonflikte, überschreibt nie stillschweigend. Kein Austausch fremder JavaScript-Funktionen oder dynamischer Auswertung. Unbekannte JSON-Formatversionen mit klarer Diagnose ablehnen. Datenbankmigrationen mit Fixtures und E2E-Tests prüfen. Ein Datenschutz-/Datensicherungs-Hinweis macht Risiken gelöschter Browserdaten deutlich.

## 8. Dateiendungen

- `.pgworld.json` – Welt
- `.pglevel.json` – Leveldefinition
- `.pgproject.json` – Arbeitsstand
- `.pgpack.json` – geordnete Sammlung von Leveln
- `.pgbackup.json` – lokales Backup inklusive Fortschritt

JSONs enthalten `format` und `schemaVersion`; JSON-Schemata liegen in `fixtures/schemas/`. Ein Back-up ist kein Levelpaket.
