# ADR-031: Lernmodus, Fortschritt und Leveleditor in M5

**Status:** Accepted (25.11.2026; Speicherung bis M6, Ergebnisbindung und Lernablauf abgelöst durch ADR-032 und ADR-034; vom Projektinhaber delegiert und freigegeben – Detailentscheidungen innerhalb von PD-002, PD-003, PD-004, PD-008, PD-009, ADR-016, ADR-017, ADR-018, ADR-019, ADR-030, nicht Implementierungsnachweis)  
**Gültig für:** Panda Garden v1

## Kontext
PD-002 bis PD-004, PD-008 und PD-009 legen fest, *was* der Lernmodus, der Fortschritt und „Level erstellen“ leisten. Offen waren:

- woher die eingebauten Level im Code kommen;
- wann eine Revision steigt;
- wie Ergebnisse an Programm und Level gebunden sind;
- wo die Referenzlösungen eigener Level liegen;
- wie Einführung und Direktsteuerung aussehen;
- wie sich M5 verhält, solange es noch keine Speicherung gibt (M6).

## Entscheidung
- **Modul `content/`:**
  - Die eingebauten Level liegen als `src/content/levels/builtin-levels.json` im neuen Modul `content` (ADR-019 ergänzt). `content` darf nur Typen aus `core` importieren; `state` darf `content` importieren, `ui` nicht.
  - Dieselbe Datei ist Golden-Fixture der Referenzläufe; es gibt keine zweite Kopie unter `fixtures/`.
  - Eingebaut ist ein Level allein durch seine Herkunft. Ein Kennzeichen in der Datei bestimmt das nicht (PD-008).
- **Revisionen eigener Level:**
  - Fachliche Inhalte sind Testwelten, Rollen, Pflichtkennzeichen, Kriterien und Schrittlimits; sie werden kanonisch verglichen (`levelSemantics`). Titel, Beschreibung, Schwierigkeit und Hinweise zählen nicht dazu.
  - Ändert sich ein fachlicher Inhalt, nachdem für die aktuelle Revision ein Fortschrittseintrag existiert, steigt die Revision um 1. Ohne Eintrag bleibt die Revision gleich, weil niemand an ihr gearbeitet hat.
  - Ein Abschluss gilt immer nur für genau eine Revision (PD-004). Für ältere Abschlüsse zeigt die Liste „Neue Version verfügbar“.
- **Fortschritt:**
  - Status pro Level-ID und Revision: `notStarted`, `inProgress`, `completed`.
  - `inProgress` entsteht bei der ersten Programmänderung, beim ersten Simulationslauf oder bei „Alle Welten testen“. `completed` entsteht nur, wenn „Alle Welten testen“ alle Pflichtwelten bestanden hat.
  - Ein späterer Fehlversuch stuft einen Abschluss nie herab (PROG-07).
- **Testergebnisse:**
  - Ergebnisse von „Alle Welten testen“ gelten nur, solange Programm und Levelrevision unverändert sind. Andernfalls erscheinen sie als veraltet: „teste erneut“.
  - Bis zu den Inhalts-Hashes der Persistenz (M6, ADR-020) erfolgt die Bindung über die Objektidentität des unveränderlichen Automaten und über die Revisionsnummer.
- **Referenzlösungen eigener Level:**
  - Eine Referenzlösung wird *außerhalb* der Leveldatei neben dem Level geführt (PD-003, ADR-017).
  - „Lösbarkeit bestätigt“ wird jedes Mal neu berechnet und gilt nur, solange die Lösung alle Pflichtwelten der aktuellen Revision besteht. Fehlt sie oder scheitert sie, steht dort „Lösbarkeit nicht bestätigt“ (REF-05).
  - Übernehmen lässt sich eine Lösung erst, nachdem sie im Lernmodus alle Pflichtwelten bestanden hat.
- **Speicherung bis M6:**
  - Fortschritt, eigene Level und Referenzlösungen leben bis M6 nur im Speicher. Die Oberfläche sagt das ausdrücklich, statt Dauerhaftigkeit vorzutäuschen.
  - IndexedDB nach ADR-018 folgt in M6.
- **Lernmodus-Layout:**
  - Ab 1024 px stehen links Aufgabe, Welt, Debugger und Direktsteuerung, rechts das Programm (wie in ADR-030).
  - Schmalere Geräte haben die Reiter „Aufgabe“, „Welt“, „Tabelle“, „Graph“ und „Debugger“; `#/learn/<id>` öffnet „Aufgabe“.
  - Die Levelwelten sind im Lernmodus schreibgeschützt. Das Schrittlimit kommt fest aus der gewählten Testwelt.
  - „‹Welt› debuggen“ wählt die Testwelt, setzt die Simulation zurück und wechselt auf schmalen Geräten in den Debugger.
- **Leveleditor:**
  - `#/create` und `#/create/<id>` sind ohne Konto erreichbar (ADR-016). Eingebaute Level öffnen dort nur einen Hinweis mit „Als eigenes Level kopieren“.
  - Testwelten werden mit demselben Welteditor bearbeitet wie in der Sandbox (ADR-029), jede mit eigener Undo-Historie.
  - Das Kriterium „Programm endet normal“ ist fest und kann nicht entfernt werden.
  - Die Hauptwelt ist immer eine Pflichtwelt und kann nicht gelöscht werden.
  - Neue Testwelten heißen „Testwelt N“ und sind 8 × 8 groß.
- **Einführung (PD-009):**
  - Drei Schritte erscheinen im ersten Level des Lernpfads: Direktsteuerung, erste Regel mit Sensor, Lauf/Einzelschritt. Der Fortschritt wird aus dem tatsächlichen Zustand abgeleitet, nicht abgehakt.
  - Ein Merker `panda-garden:onboarding-seen` in `localStorage` steuert, ob die Einführung automatisch startet. Er ist eine Geräteeinstellung, kein Lernfortschritt nach ADR-018. Ist der Speicher nicht verfügbar, bleibt die Einführung sichtbar.
  - „Einführung starten“ in der Levelliste startet sie erneut.
- **Direktsteuerung (PD-009):**
  - Die fünf Aktionen wirken auf eine Übungskopie der Welt und nutzen dieselben Core-Aktionen wie Übergänge. Die bearbeitete Welt bzw. Testwelt bleibt unverändert.
  - Während eines Laufs ist die Direktsteuerung gesperrt. „Zurücksetzen“ verwirft die Übungskopie.
  - Die Knöpfe heißen für Screenreader „‹Aktion› – direkt ausführen“. Sonst wären sie mit den gleichnamigen Werkzeugen des Welteditors verwechselbar (WCAG 2.5.3: der sichtbare Text steht am Anfang des Namens).

## Alternativen
- **Revision bei jeder Änderung erhöhen:** Das erzeugt Revisionssprünge beim Tippen des Titels und unnötige „neue Version“-Hinweise.
- **Revision nie automatisch erhöhen:** Dann würde ein alter Abschluss still auf geänderte Erfolgsregeln übertragen (Verstoß gegen PD-004).
- **Referenzlösung in der Leveldatei:** Das widerspricht PD-003; Lernende würden die Lösung mit dem Level erhalten.
- **Fortschritt schon in M5 in IndexedDB:** Das wäre Scope Creep gegenüber der Roadmap, weil Migrationen, Backup und Konfliktbehandlung zu M6 gehören.
- **Einführung als modaler Assistent:** Er blockiert die Bedienung und ist auf Telefonen schwer zugänglich. Die Checkliste bleibt sichtbar und lässt sich überspringen.

## Konsequenzen
- Neues Modul `content`; Architekturtest und ESLint-Regeln wurden erweitert.
- Neue reine Level-Editierbefehle im Core (`level-commands.ts`); unbekannte IDs sind Programmierfehler, Fachverstöße werden Diagnosen.
- Nach einem Neuladen sind eigene Level und Fortschritt bis M6 verloren. Darauf weisen Lern- und Erstellen-Seite hin.
- Die Lösbarkeit wird bei jeder Anzeige neu geprüft. Bei sehr großen Schrittlimits kann das spürbar werden; mit den Hashes aus M6 wird das Ergebnis zwischengespeichert.

## Test-/Compliance-Nachweis
- Unit: `src/core/level-commands.test.ts`, `src/state/levels.test.ts` (PROG-01..04, PROG-07, EDIT-02, EDIT-03, REF-05, Revisionsregel, festes Schrittlimit, Hinweise, Direktsteuerung, Einführung, Routen).
- E2E: `e2e/levels.spec.ts` und `e2e/program.spec.ts` (Direktsteuerung in der Sandbox) in allen sechs Playwright-Projekten, mit axe- und Überlaufprüfung.

## Ablösung
Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
