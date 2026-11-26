# Glossar – Begriffe in UI und Code

Verbindliche Zuordnung von deutschen Begriffen (UI, Dokumentation) zu englischen Code-Kennungen. Im Code werden nur die Kennungen der rechten Spalte verwendet, in der UI nur die Begriffe der linken Spalte (über i18n).

| Deutsch (UI/Doku) | Code-Kennung | Bemerkung |
|---|---|---|
| Panda | `panda` | genau einer je Welt |
| Kirschblüte, Blüte | `blossom` / `blossoms` | nie `flower` |
| Felsen | `rock` / `rocks` | starr |
| Bonsai (im Kübel) | `bonsai` / `bonsais` | schiebbar; Alt-Alias `potFront` nur im Import |
| Dekoration | `decoration` | rein visuell |
| Welt | `world` | Raster mit Objekten, Dateityp `.pgworld.json` |
| Feld, Zelle | `cell` | Koordinate `{x, y}`, 0-basiert, (0,0) oben links |
| Blickrichtung (Nord/Ost/Süd/West) | `direction` (`north`/`east`/`south`/`west`) | |
| Torus, Randübergang | `topology: 'torus'`, `wrap` | |
| Sensor | `sensor` | `rockFront`, `rockLeft`, `rockRight`, `bonsaiFront`, `onBlossom` |
| Felsen vorne / links / rechts | `rockFront` / `rockLeft` / `rockRight` | |
| Bonsai vorne | `bonsaiFront` | |
| Auf Blüte | `onBlossom` | |
| Aktion | `action` | `move`, `turnLeft`, `turnRight`, `pickBlossom`, `placeBlossom` |
| Vorwärts, links drehen, rechts drehen | `move`, `turnLeft`, `turnRight` | |
| Blüte aufheben / ablegen | `pickBlossom` / `placeBlossom` | |
| Automat, Programm | `automaton` | deterministischer Mealy-Automat |
| Zustand | `state` | normaler Zustand |
| Startzustand | `startStateId` | |
| Stopp (Stop-Zustand) | `STOP` | reservierte ID, kein Eintrag in `states[]` |
| Aktive Sensoren eines Zustands | `selectedSensors` | 0–5 |
| Übergang, Regel, Transition | `transition` | Bedingung + höchstens eine Aktion (PD-011) + Folgezustand |
| Bedingung (ja / nein / egal) | `conditions` (`true` / `false` / `'any'`) | |
| Folgezustand | `to` | |
| Übergangstabelle | `transitionTable` | Ansicht, kein eigenes Modell |
| Zustandsdiagramm, Graph | `graph` | Ansicht, kein eigenes Modell |
| Schritt | `step` | eine ausgeführte Transition (PD-005) |
| Schrittlimit | `maxSteps` | je Testwelt |
| Lauf | `run` | Simulation auf Snapshots |
| Normal beendet | `haltedNormally` | |
| Manuell gestoppt | `stoppedByUser` | |
| Fehler | `error` | mit Diagnose |
| Schrittlimit überschritten | `stepLimitExceeded` | |
| Bereit / Läuft / Pausiert | `ready` / `running` / `paused` | |
| Veraltet | `stale` | Merkmal eines Laufs nach Programmänderung |
| Diagnose, Fehler, Warnung | `diagnostic`, `severity: 'error' \| 'warning'` | |
| Momentaufnahme | `snapshot` | unveränderlich |
| Verlauf, Historie (Debugger) | `history` | ≠ Undo-Historie |
| Rückgängig / Wiederholen | `undo` / `redo` | nur Editor |
| Level, Aufgabe | `level` | `.pglevel.json` |
| Levelrevision | `revision` | ganze Zahl ≥ 1 |
| Testwelt | `testCase` | enthält `world` |
| Hauptwelt | `testCase` mit `role: 'main'` | |
| Zusatzwelt | `testCase` mit `role: 'additional'` | |
| Pflichtwelt | `testCase` mit `required: true` | |
| Erfolgskriterium | `successCriteria.all[]` | |
| Bestanden / Nicht bestanden / Abgebrochen | `pass` / `fail` / `cancelled` | Ergebnis einer Testwelt |
| Referenzlösung | `referenceAutomaton` | nur für eingebaute Level Pflicht |
| Lösbarkeit nicht bestätigt | `solvabilityUnconfirmed` | Levelstatus |
| Eingebautes Level | `builtIn` | Herkunft, nie Dateifeld |
| Eigenes Level | `custom` | ID `custom-<UUID>` |
| Als eigenes Level kopieren | `copyAsCustomLevel` | setzt `sourceLevel` |
| Levelpaket | `pack` | `.pgpack.json` |
| Projekt | `project` | `.pgproject.json` |
| Sicherung (Backup) | `backup` | `.pgbackup.json` |
| Lernfortschritt | `progress` | `notStarted` / `inProgress` / `completed` |
| Lernen / Sandbox / Level erstellen / Projekte / Einstellungen | `learn` / `sandbox` / `create` / `projects` / `settings` | Navigationsbereiche (ADR-024) |
| Panda direkt steuern | `directControl` | PD-009 |
