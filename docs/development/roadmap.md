# Meilensteinplan für den Coding-Agenten

**M0 Spec-Repo (dieser Stand):** ADRs, Fixtures, UI-Bilder, Plan, keine App.

**M1 Toolchain & Core:** kompatible Abhängigkeiten installieren und fixieren, Web-Skeleton, License Audit; Engine-Datentypen, Torus/Objekte/Aktionen/Sensoren, Golden Tests. Commit(s): `chore: initialize web tooling`, `feat(core): add deterministic garden rules`, `test(core): cover toroidal interactions`.

**M2 Automaten:** Mealy-Engine mit Sensoren pro Zustand, Validierungslogik, atomare Schritte und Stop/Fehler; headless Tests; mind. 90 % Core-Coverage. Commits `feat(automata): ...`, `test(automata): ...`.

**M3 Welt & Grafik:** PixiJS mit eigenen produktionsfähigen Sprites, Welteditor, 20×20, Overlay/Blütengröße, vier Richtungen, visuelle Regression. Commits nach Feature.

**M4 Editor & Debugger:** React Flow, Tabelle, gemeinsame Daten, Undo/Redo, Simulation mit Snapshots, mobile Navigation; Browser-E2E.

**M5 Aufgaben und Leveleditor:** sechs echte eingebaute Level und Referenzautomaten, offene Zusatzwelten und vollständige Debuginfrastruktur, Referenz-CI, lokale Fortschrittsmodelle.

**M6 Speicherung/Politur:** JSON-Schemas, Backup-Konflikte, PWA, i18n, A11y, Onboarding, Tests und Grafik-Konsistenz.

**M7 Android & Release Quality:** Capacitor Android in Git, Emulator-Smoke, CI, versionsgenaue Drittanbieter-Lizenzen, Dokumentation und Abschlussbericht.

Nach jedem Meilenstein: Tests und Status in `progress.md`, echte fachliche Git-Commits, kein künstlicher nachträglicher Commit-Split. Die Implementierung darf nicht bei statischen Mockups stehenbleiben.
