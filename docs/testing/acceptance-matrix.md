# Panda Garden – Abnahmematrix zu PD-001 bis PD-004

Diese Fälle sind verpflichtende Akzeptanztests. Zusätzlich sind Property-based Tests für Koordinaten und Serien von Simulationsschritten sinnvoll.

| ID | Bereich | Start / Aktion | Erwartung | Testebene |
|---|---|---|---|---|
| TOR-01 | Torus | Panda bei `(W-1,y)`, Blick Osten, `move` | Panda bei `(0,y)` | Unit/Integration |
| TOR-02 | Torus | Panda bei `(0,y)`, Blick Westen, `move` | Panda bei `(W-1,y)` | Unit |
| TOR-03 | Torus | Panda bei `(x,0)`, Blick Norden, `move` | Panda bei `(x,H-1)` | Unit |
| TOR-04 | Torus | Panda bei `(x,H-1)`, Blick Süden, `move` | Panda bei `(x,0)` | Unit |
| TOR-05 | Sensoren | Felsen auf gegenüberliegendem Randfeld | Sensor in Richtung des Randes erkennt Felsen | Unit |
| TOR-06 | Sensoren | Bonsai auf gegenüberliegendem Randfeld | `bonsaiFront` erkennt Bonsai | Unit |
| TOR-07 | Schieben | Bonsai am Rand, Ziel auf Gegenseite frei | Panda und Bonsai bewegen sich korrekt gewrappt | Unit/Integration |
| TOR-08 | Schieben | Bonsai am Rand, Ziel auf Gegenseite blockiert | Atomarer Fehler, Welt unverändert | Unit |
| TOR-09 | Grafik | Panda überschreitet Rand | Eindeutig lesbare Überquerung; genau ein logischer Schritt | E2E/Visuell |
| TOR-10 | Persistenz | Toruswelt exportieren und importieren | Topologie und Objekte unverändert | Integration |
| EDIT-01 | Zugriff | Frische Installation ohne Login | Modus „Level erstellen“ erreichbar | E2E Web/Android |
| EDIT-02 | Schreibschutz | Mitgeliefertes Level direkt ändern | Original bleibt unverändert | Integration/E2E |
| EDIT-03 | Kopie | „Als eigenes Level kopieren“ | Neue editierbare ID und korrekt kopierte Daten | Integration |
| EDIT-04 | Testwelten | Eigene Testwelt anlegen und einzeln debuggen | Gleicher Automat, unabhängiger Snapshot, vollständige Debugfunktionen | Integration/E2E |
| EDIT-05 | Datei | Eigenes Level exportieren und importieren | Gleiches gültiges Level ohne Referenz zu fremdem Code | Integration |
| REF-01 | Lösbarkeit | Alle mitgelieferten Level in CI testen | Jedes Level mit Referenzautomat besteht sämtliche Pflichtwelten | Integration/CI |
| REF-02 | Negativtest | Referenzlösung einer Testwelt absichtlich brechen | CI schlägt fehl und nennt Level/Testwelt | CI |
| REF-03 | Schrittlimit | Automat läuft unendlich | Lauf endet am Limit ohne Erfolg | Unit/Integration |
| REF-04 | Fehlerstatus | Ausführung endet mit Simulationsfehler | Test fehlgeschlagen, nicht `completed` | Integration |
| REF-05 | Eigene Level | Keine Referenzlösung hinterlegt | UI: „Lösbarkeit nicht bestätigt“ | E2E |
| PROG-01 | Startstatus | Level nie gestartet | `notStarted` | Unit |
| PROG-02 | Arbeit | Projekt begonnen, nicht vollständig bestanden | `inProgress`, Arbeitsstand erhalten | Integration |
| PROG-03 | Abschluss | Alle Pflichtwelten bestanden | `completed` für exakte Levelrevision | Integration |
| PROG-04 | Revision | Dieselbe Level-ID, höhere Revision | Alter Abschluss bleibt historisch, neue Revision offen | Integration |
| PROG-05 | Persistenz | App/Browser neu starten | Status und Arbeitsstand erhalten | E2E Web/Android |
| PROG-06 | Backup | Fortschritt exportieren und importieren | Daten wiederherstellbar, Konflikte nicht still überschrieben | Integration/E2E |
| PROG-07 | Schutz | Vorhandenes `completed`-Level erneut erfolglos versuchen | Bestätigter Abschluss derselben Revision bleibt erhalten | Unit |
| PROG-08 | Trennung | Levelpaket exportieren | Keine lokalen Lernergebnisse im Levelpaket | Integration |

## Definition of Done

- Alle oben genannten Tests wurden implementiert und bestehen.
- Mindestens ein Android-Emulator-Test deckt Zugänglichkeit des Leveleditors, Speichern und Fortschritt über einen Neustart ab.
- CI führt alle Referenzlösungen für mitgelieferte Level aus.
- ADR-005 sowie ADR-016 bis ADR-018 (die vier ADRs zu PD-001 bis PD-004) stehen auf `Accepted` und stimmen mit Code und Dokumentation überein.
- Änderungen an diesen Entscheidungen benötigen einen neuen ADR beziehungsweise die explizite Ablösung eines bestehenden ADRs.
