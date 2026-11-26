# Meilensteinplan für den Coding-Agenten

**Verbindliche Zählung M0–M8** (M8 seit 25.11.2026, M6.5 seit 26.11.2026, siehe unten). `BOOTSTRAP_AGENT_PROMPT.md` und `progress.md` verwenden dieselben Nummern. Reihenfolge gemäß `AGENTS.md`: erst Engine und Tests, dann Welt/UI, Editor, Aufgaben, Speicherung, Android.

**M0 Spec-Repo (dieser Stand):** ADRs, Fixtures, UI-Bilder, Plan, keine App.

**M1 Toolchain & Core:** kompatible Abhängigkeiten installieren und fixieren, Lockfile, echte Skripte (`dev`, `build`, `typecheck`, `lint`, `test`, `test:e2e`), Lizenzinventar und Lizenzprüfung (ADR-027), Modulgrenzen als Lint- und Architekturtest (ADR-019), i18n-Grundgerüst (ADR-023) von Anfang an. Engine-Datentypen, Torus/Objekte/Aktionen/Sensoren, kanonische Serialisierung (ADR-020), Golden Tests aus `fixtures/golden/engine-cases.json`. Commits z. B. `chore: initialize web tooling`, `feat(core): add deterministic garden rules`, `test(core): cover toroidal interactions`.

**M2 Automaten & headless Simulation:** Automatenmodell, Validierung und Diagnosen (`docs/specification/diagnostics-and-run-status.md`), Runner mit Statusmodell und Schrittlimit (PD-005), Historie (ADR-028), Level-Checker, Golden Tests aus `fixtures/golden/automaton-cases.json`, headless Referenzlauf aller Seed-Level, mindestens 90 % Statement-/Branch-Coverage in `core` und `simulation`. Commits `feat(automata): …`, `feat(sim): …`, `test(sim): …`.

**M3 Welt & Grafik:** PixiJS mit eigenen produktionsfähigen Sprites, Welteditor, 20×20, Overlay/Blütengröße, vier Richtungen, visuelle Regression.

**M4 Programmeditor & Debugger:** React Flow, Tabelle, gemeinsames Modell, Undo/Redo (ADR-022), Debugger-UI auf Snapshots, Navigation (ADR-024) inkl. Telefon-Layout; Browser-E2E.

**M5 Aufgaben & Leveleditor:** mindestens sechs eingebaute Level gemäß PD-008 mit Referenzautomaten, offene Zusatzwelten, Ergebnisübersicht und Debug-Einstieg, Referenz-CI inkl. Negativtest, Fortschrittsmodell, Onboarding (PD-009).

**M6 Speicherung, PWA & Politur (fertig 26.11.2026, offene Punkte in progress.md):** IndexedDB-Repositories, Import/Export (ADR-025), Backup-Konflikte, Migrationen, PWA-Offline und Update-Strategie (ADR-026), Barrierefreiheits-Audit (PD-010), Grafik-Konsistenz. Dazu die Rückmeldungen des Projektinhabers zu M5 (25.11.2026): deutlich erkennbare Hinweise, klares Bestanden-Feedback, Testwelten als kompakte Reiter, „Diese Welt testen“ als animierter Lauf mit einstellbarem Tempo vor „Alle Welten testen“, Panda-Animationen und überarbeitete Panda-Grafik, überschneidungsfreie Kantenbeschriftungen im Graphen.

**M6.5 Inhalte und Spielgefühl (vom Projektinhaber am 26.11.2026 eingefügt, ADR-035):** Lernpfad als datengetriebene Gartenkarte mit Kapiteln und Knobel-Abzweigungen, 32 eingebaute Level (Schwierigkeit 0–5, darunter Direkt-Level ohne Automat), gestufte Tipps und Panda-Satz für jedes Level, Lexikon der Fachbegriffe, kindgerechte Rückmeldungen, Pfotenspur, Blütenkonfetti. Keine Belohnungen (PD-009), noch keine Geräusche.

**M7 Release-QA (Web) (fertig 26.11.2026, Release-Kandidat 1.0.0-rc.1, Bericht `docs/development/release-report-web.md`):** CI-Workflows, versionsgenaue Drittanbieter-Lizenzen, Dokumentation und Abschlussbericht für die Web-/PWA-Version.

**M8 Android (verschoben):** Capacitor Android in Git, `assembleDebug`, Emulator-Smoke, Android-Lizenzen und Plattformadapter (Teilen-Menü, App-Pause). Am 25.11.2026 vom Projektinhaber nach hinten verschoben; bis dahin gilt keine Aussage zu Android als geprüft. Die Android-bezogenen Abnahmefälle (z. B. „E2E Web/Android“, Emulator-Test der Definition of Done) bleiben offen, bis M8 umgesetzt ist.

Nach jedem Meilenstein: Checks ausführen, Status in `progress.md`, ggf. neue ADR, echte fachliche Git-Commits, kein künstlicher nachträglicher Commit-Split. Die Implementierung darf nicht bei statischen Mockups stehenbleiben. Querschnittsthemen (i18n-Keys, Barrierefreiheit, Lizenzdokumentation) gelten ab M1 für jeden neuen Code, nicht erst im Politur-Meilenstein.
