# Erweiterbarkeit ohne Scope Creep

- **Sensoren:** pure registrierte Sensorfunktion `(world,panda)->boolean`, ID, UI-Label (i18n). In v1 genau fünf; keine dynamische Plugin-Laufzeit erforderlich.
- **Aktionen:** pure State-Transition `(world)->newWorld|error`; atomare Transitions-Hülle. v1 genau fünf.
- **Weltobjekte:** Trennung aus semantischen Belegungsregeln und renderingseitigen Assets; künftige neue Klassen benötigen ADR und Golden Tests.
- **Topologie:** kleines Interface für Koordinaten-Nachbarschaft; nur `torus` in v1 öffentlich verfügbar.
- **Programmiermodelle:** Fachmodell und Ausführung nicht unbedacht an React Flow binden; spätere Moore-/DEA-/NEA-Ansichten sollen separate Adapter nutzen, nicht halbfertig mitimplementieren.
- **Persistenz:** versionierte Schemas und Migrationsfunktionen, IndexedDB-Adapter.
- **i18n:** stabile Keys und reine deutsche v1-Wörterbücher.
- **Plattform:** Capacitor-Adapter hinter Core-freier Schnittstelle.

**Grundsatz:** klarer, kleiner Erweiterungspunkt statt großem generischem Plugin-Framework.
