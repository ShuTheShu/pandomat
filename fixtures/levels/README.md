# Neun Beispiel-Level und Referenz-Mealy-Automaten (Seed Fixtures)

Diese Dateien sind **konkrete, maschinenlesbare Start-Fixtures für die Agentenimplementierung**, nicht schon vollständig in der endgültigen Core Engine verifizierte Inhalte. Der Coding-Agent muss diese durch den echten Level-Runner ausführen, ggf. Datenformat migrationsbedingt anpassen und die CI-Gates grün stellen, bevor sie als `bundled` gelten.

Die Level selbst liegen seit M5 als ausgelieferter Inhalt in `src/content/levels/builtin-levels.json`; hier verbleiben nur die nicht ausgelieferten Referenzautomaten. Die Leveldatei enthält neun Level (L01–L09, Lernpfad nach PD-008; L07–L09 benötigen zwei Zustände und nutzen den Torus-Rand) mit je Haupt- und zusätzlicher sichtbarer Testwelt. `seed-reference-automata.json` enthält je einen passenden Mealy-Automaten. Jede Testwelt hat ein eigenes Erfolgskriterium mit normalem Stop. Dasselbe Automatenobjekt ist für beide Weltvarianten zu verwenden.

**Vorgeschrieben:** `levelId`, `revision`, `referenceAutomaton` und all required test cases müssen in CI verknüpft sein. Nie eine nicht laufende Referenzlösung als bestanden markieren.
