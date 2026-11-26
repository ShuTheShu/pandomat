# Funktionale Checkliste für die Implementierung

**Nicht abhaken, bevor implementiert und überprüft.**

- [ ] Einzige Core-Engine mit definierter Welt-Semantik und Torus-Rändern
- [ ] Genau fünf Sensoren und fünf Aktionen, richtiges Bonsai-Schieben
- [ ] 0–5 aktivierte Sensoren pro normalem Zustand und `any`-Validierung
- [ ] Mealy-Automat: Start-, normaler und Stop-Zustand, atomare Schritte mit höchstens einer Aktion je Regel (PD-011)
- [ ] Headless Runner mit Status und Schrittlimit
- [ ] Spielfeld-Grafik inkl. Panda in 4 Richtungen, Blüten mit konstanter Größe
- [ ] Welteditor inkl. Objektpalette, Pan/Zoom, Undo/Redo und Validierung
- [ ] Grafischer Automateneditor inkl. Kanten/Loops/Start/Stop
- [ ] Vollständig synchronisierte Übergangstabelle
- [ ] Start/Pause/Stop/Reset/Einzelschritt vor/zurück und Debugger
- [ ] Aufgabenmodus, sechs mitgelieferte Level und referenzierte CI-Lösungen
- [ ] Öffentlich zugänglicher Leveleditor als eigenständiger Modus
- [ ] Zusätzliche Testwelten offen, getrennt, einzeln vollständig debugbar
- [ ] Ergebnisübersicht für alle Pflichtwelten; `completed` nur bei Gesamterfolg
- [ ] Lokale Projekt- und Levelbibliothek, Fortschritt pro Revision
- [ ] JSON-Export/Import und konfliktbewusstes vollständiges Backup
- [ ] Responsive Desktop-/Tablet-/Smartphone-Layouts mit Table-first auf Telefonen
- [ ] Deutsche UI mit i18n-Schlüsseln, Barrierefreiheits-Grundlagen
- [ ] PWA offline sowie Android-Projekt mit dokumentiertem Emulator-Test
- [ ] Lizenzbericht und Notices für tatsächliche installierte Abhängigkeiten
- [ ] Reproduzierbares Lockfile, CI, Dokumentation, ADRs und echte Git-Commits
