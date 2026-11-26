# Diagnosen, Fehlercodes und Laufstatus (v1)

**Status: Normativ** (konkretisiert PD-005 bis PD-007 und `game-semantics.md`). Codes sind stabile englische Bezeichner in `SCREAMING_SNAKE_CASE`. Sie erscheinen in Engine-Ergebnissen, Testergebnissen und Golden-Fixtures und werden nie umbenannt, nur ergänzt. Jeder Code hat die i18n-Keys `diagnostic.<CODE>.title` und `diagnostic.<CODE>.detail` (ADR-023); ein Test stellt sicher, dass für jeden Code beide Keys existieren.

## 1. Form einer Diagnose

```ts
type Diagnostic = {
  code: DiagnosticCode;
  severity: 'error' | 'warning';
  target: { kind: 'file' | 'world' | 'automaton' | 'state' | 'transition' | 'level' | 'testCase'; id?: string; path?: string };
  params: Readonly<Record<string, string | number | boolean>>;
};
```

Laufzeitfehler tragen zusätzlich den Schrittkontext `{ step, stateId, transitionId, actionIndex? }`. `step` ist der **versuchte** Schritt (1-basiert); der Schrittzähler des Laufs bleibt beim letzten erfolgreichen Schritt (PD-005). Koordinaten werden in Parametern immer als `x`, `y` (0-basiert wie in den Dateien) übergeben; die UI zeigt sie als „(x | y)“ und beschriftet die Rasterachsen entsprechend.

## 2. Laufzeitfehler

| Code | Auslöser | Parameter |
|---|---|---|
| `BLOCKED_BY_ROCK` | `move` auf ein Feld mit Felsen | `x`, `y`, `direction` |
| `CANNOT_PUSH_BONSAI` | Feld hinter dem Bonsai ist durch Felsen, Bonsai oder Panda belegt | `x`, `y` (Zielfeld des Bonsais), `blockedBy: rock \| bonsai \| panda` |
| `NO_BLOSSOM_HERE` | `pickBlossom` ohne Blüte auf dem Pandafeld | `x`, `y` |
| `BLOSSOM_ALREADY_PRESENT` | `placeBlossom` auf einem Feld mit Blüte | `x`, `y` |
| `NO_MATCHING_TRANSITION` | Keine Transition des aktuellen Zustands passt | `stateId`, Sensorwerte |
| `AMBIGUOUS_TRANSITION` | Mehr als eine Transition passt – nur bei unvalidiertem Automaten über die Engine-API erreichbar (PD-006) | `transitionIds` |
| `UNDECIDED_AT_END_OF_WORD` | Akzeptor, Hilfestufe 1–2: Das Wort endet in einem Zustand ohne Wortende-Entscheidung (PD-012) | `step`, `stateId` |

## 3. Automatenvalidierung

Die Validierung läuft in **zwei Phasen**. Phase 2 läuft nur, wenn Phase 1 keine Fehler ergibt; so bleiben Überlappungs- und Erreichbarkeitsaussagen eindeutig.

**Phase 1 – Struktur (Fehler):**

| Code | Bedeutung |
|---|---|
| `LIMIT_EXCEEDED` | Eine Grenze aus PD-007 ist überschritten (`limit`, `actual`, `max`) |
| `START_STATE_UNKNOWN` | `startStateId` verweist auf keinen normalen Zustand |
| `RESERVED_STATE_ID` | Ein normaler Zustand verwendet die ID `STOP` |
| `DUPLICATE_STATE_ID` / `DUPLICATE_TRANSITION_ID` | ID mehrfach vergeben |
| `TRANSITION_FROM_STOP` | Transition mit `from: "STOP"` |
| `TRANSITION_FROM_UNKNOWN` / `TRANSITION_TO_UNKNOWN` | Quelle bzw. Ziel ist weder ein normaler Zustand noch (beim Ziel) `STOP` |
| `CONDITION_ON_UNSELECTED_SENSOR` | Bedingung auf einem Sensor, den der Quellzustand nicht ausgewählt hat |
| `CONDITION_MISSING_SENSOR` | Ein ausgewählter Sensor fehlt in der Bedingung (PD-006: jeder ausgewählte Sensor genau einmal) |
| `ACCEPTOR_SENSOR_NOT_ALLOWED` | Akzeptor: Ein Zustand wählt andere Sensoren als genau `blossomKind` (PD-012) |
| `ACCEPTOR_ACTION_NOT_ALLOWED` | Akzeptor: Die Aktion einer Transition ist nicht genau `move` |
| `ACCEPTOR_STOP_NOT_ALLOWED` | Akzeptor: Transition nach `STOP` |
| `ACCEPTING_ON_MEALY` | `accepting` an einem Zustand eines Mealy-Automaten |

**Phase 2 – Semantik:**

| Code | Schwere | Bedeutung |
|---|---|---|
| `OVERLAPPING_TRANSITIONS` | Fehler | Zwei Transitionen desselben Zustands sind gleichzeitig anwendbar (Definition: `game-semantics.md` §5). Eine Diagnose je Paar, `transitionIds` lexikografisch sortiert. |
| `MULTIPLE_ACTIONS` | Fehler | Eine Transition hat mehr als eine Aktion (`count`, `max`; PD-011). Dateien dürfen bis zu 20 Aktionen je Transition enthalten (Format-Grenze, Phase 1); ausführbar ist nur höchstens eine. Der Editor bietet „In Einzelschritte aufteilen“ an (`splitActions`). |
| `INCOMPLETE_COVERAGE` | Warnung | Mindestens eine der `2^k` Sensorbelegungen eines Zustands hat keine Transition (`stateId`, `missingCount`) |
| `UNREACHABLE_STATE` | Warnung | Zustand ist vom Startzustand über Transitionen nicht erreichbar |
| `STOP_UNREACHABLE` | Warnung | Vom Startzustand aus führt keine Transition nach `STOP`; das Programm kann nie normal enden |
| `DUPLICATE_STATE_NAME` | Warnung | Zwei Zustände haben nach Trimmen und ohne Groß-/Kleinschreibung denselben Namen |

Akzeptoren werden mit Alphabet und Hilfestufe ihres Levels oder Projekts geprüft (PD-012). Statt `INCOMPLETE_COVERAGE` und `STOP_UNREACHABLE` gilt:

| Code | Schwere | Bedeutung |
|---|---|---|
| `ACCEPTOR_INCOMPLETE` | Warnung | Nur Hilfestufe 1–3: Für ein Zeichen des Alphabets fehlt in einem Zustand die Regel (`symbol`). Verhindert in diesen Stufen den Abschluss des Levels. |
| `END_OF_WORD_UNDECIDED` | Warnung | Nur Hilfestufe 1–2: Ein Zustand hat noch keine Wortende-Entscheidung (`stateId`). Verhindert den Abschluss. |
| `SYMBOL_NOT_IN_ALPHABET` | Warnung | Eine Regel nennt ein Zeichen, das im Alphabet nicht vorkommt (`symbol`) |
| `NO_ACCEPTING_STATE` | Warnung | Kein erreichbarer Zustand ist ein Ja-Zustand; der Automat sagt immer Nein |

Die Schwere ist je Code fest; die Hilfestufe entscheidet nur, ob ein Code gemeldet wird.

## 3a. Abgelehnte Editor-Aktionen

`CANNOT_REMOVE_LAST_STATE` – der einzige normale Zustand kann nicht gelöscht werden (ein Automat hat mindestens einen Zustand, PD-006). Grenzen aus PD-007 beim Bearbeiten melden `LIMIT_EXCEEDED`. Unbekannte IDs in Editorbefehlen sind Programmierfehler und keine Diagnosen.

## 4. Weltvalidierung (Fehler)

`WORLD_SIZE_OUT_OF_RANGE` (Breite/Höhe außerhalb 3–20), `OBJECT_OUT_OF_BOUNDS`, `DUPLICATE_OBJECT` (gleiche Koordinate in derselben Ebene), `OVERLAP_PANDA_ROCK`, `OVERLAP_PANDA_BONSAI`, `OVERLAP_ROCK_BONSAI`, `OVERLAP_ROCK_BLOSSOM`. Panda/Blüte und Bonsai/Blüte sind zulässig. Dekorationen werden nicht auf Belegung geprüft.

## 5. Levelvalidierung

Akzeptor-Level (PD-012): Fehler `ACCEPTOR_SPEC_MISMATCH` (Modus und Angaben passen nicht zusammen, ungültiges Alphabet, Testwelten vorhanden), `DUPLICATE_WORD`, `WORD_SYMBOL_NOT_IN_ALPHABET`, `NO_MAIN_TEST_CASE` (keine Wörter), `LIMIT_EXCEEDED` (`wordsMax`, `wordLengthMax`); Warnungen `NO_POSITIVE_EXAMPLE`, `NO_NEGATIVE_EXAMPLE`. Der Level-Checker meldet `AUTOMATON_KIND_MISMATCH`, wenn die Art des Automaten nicht zum Modus passt.

Fehler (andere Level): `NO_MAIN_TEST_CASE`, `MULTIPLE_MAIN_TEST_CASES`, `MAIN_TEST_CASE_NOT_REQUIRED`, `DUPLICATE_TEST_CASE_ID`, `MISSING_HALTED_NORMALLY`, `CRITERION_OUT_OF_BOUNDS` sowie alle Weltfehler je Testwelt (`target.kind = testCase`). Warnung: `CONFLICTING_CRITERIA` (z. B. zwei verschiedene `pandaAt` oder `pandaFacing` in derselben Testwelt).

„Lösbarkeit nicht bestätigt“ ist **keine** Diagnose, sondern ein Levelstatus (PD-003).

## 6. Import

`FILE_TOO_LARGE`, `INVALID_JSON`, `JSON_TOO_DEEP`, `UNKNOWN_FORMAT`, `UNSUPPORTED_SCHEMA_VERSION` (höher als bekannt → ablehnen; niedriger → migrieren), `SCHEMA_VIOLATION` (`path` als JSON Pointer), `LIMIT_EXCEEDED`. ID-Konflikte sind keine Fehler, sondern führen in den Konfliktdialog (Behalten / Umbenennen / Ersetzen nach ausdrücklicher Bestätigung).

## 7. Laufstatus der Simulation

| Status | Terminal | Bedeutung |
|---|---|---|
| `ready` | nein | Initialer Snapshot, Schritt 0 |
| `running` | nein | Automatische Schrittfolge aktiv (Takt liegt außerhalb von `core`/`simulation`) |
| `paused` | nein | Angehalten, fortsetzbar |
| `haltedNormally` | ja | Stop-Zustand erreicht |
| `stoppedByUser` | ja | Manuell beendet; erfüllt nie `haltedNormally` |
| `error` | ja | Laufzeitfehler (Abschnitt 2), Welt/Zustand wie vor dem fehlgeschlagenen Schritt |
| `stepLimitExceeded` | ja | `maxSteps` erreicht ohne Stop (PD-005) |

Übergänge:

- `ready` → `running` (Start) oder → `paused` / terminal (Einzelschritt).
- `running` → `paused` (Pause) oder → terminal (Ergebnis eines Schritts).
- `paused` → `running` (Fortsetzen) oder → `paused` / terminal (Einzelschritt).
- `running` / `paused` → `stoppedByUser` (Stopp).
- jeder Status → `ready` (Reset auf den initialen Snapshot).
- jeder Status mit Schritt > 0 → `paused` beim vorherigen Snapshot (Rückwärtsschritt, auch aus terminalen Status). Der zukünftige Pfad wird erst verworfen, wenn danach ein neuer Schritt ausgeführt wird (`game-semantics.md` §7).

„Veraltet“ (PD-006) ist ein zusätzliches Merkmal eines Laufs, kein eigener Status: Ein veralteter Lauf erlaubt nur noch Ansehen der Historie und Reset.

## 8. Ergebnis einer Testwelt

| Ergebnis | Bedingung |
|---|---|
| `pass` | `haltedNormally` und alle Kriterien erfüllt |
| `fail` | `haltedNormally`, aber mindestens ein Kriterium verfehlt (`failedCriteria` mit Index und Typ) |
| `error` | Laufstatus `error` (mit Diagnose) |
| `stepLimitExceeded` | Laufstatus `stepLimitExceeded` |
| `cancelled` | „Alle Welten testen“ vom Benutzer abgebrochen |

Ein Ergebnisdatensatz enthält `levelId`, `levelRevision`, `levelHash`, `automatonHash` (ADR-020), `testCaseId`, Ergebnis, Schrittanzahl und ggf. Diagnose. Stimmt einer der Hashes nicht mehr mit dem aktuellen Stand überein, gilt das Ergebnis als ungültig. `completed` (PD-004) setzt `pass` für **alle** Testwelten mit `required: true` voraus.

## 9. Golden-Fixtures

`fixtures/golden/automaton-cases.json` enthält normative Fälle zu Abschnitt 3 und 7. Fehlercodes werden dort als sortierte Menge verglichen. Codes, die nur bei schemawidrigen Eingaben auftreten können (`RESERVED_STATE_ID`, `TRANSITION_FROM_STOP`, `AMBIGUOUS_TRANSITION`), werden als TypeScript-Unit-Tests über die Engine-API abgedeckt.
