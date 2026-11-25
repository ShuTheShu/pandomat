# Test-Familien, Datenformate und Nachweise

- `fixtures/golden/engine-cases.json`: atomare Action-Golden-Fälle und Sensorabfragen; normativ aus `game-semantics.md`.
- `fixtures/levels/seed-levels.json` + `seed-reference-automata.json`: **sechs vorgeschlagene** eingebaute Level, je zwei sichtbare Pflichtwelten, und maschinenlesbare Referenzautomaten. Diese sind erst dann freigegeben, wenn sie die echte TypeScript-Core-Engine erfolgreich durchlaufen.
- `fixtures/schemas/`: JSON-Schema-Strukturspezifikationen. Einige **semantische** Constraints sind absichtlich nicht im Schema kodiert und müssen in der Engine validiert werden (eindeutige Belegung, Bounds, Transition-Overlap, ID-Reachability).
- `docs/testing/acceptance-matrix.md`: 28 übergreifende Produkt-Abnahmetests.
- `docs/testing/visual-regression.md`: Bild-/Mobile-Abnahmekriterien.

Vorab führt `tools/validate_bundle.py` eine unabhängige Python-Daten-/Seed-Sanity-Prüfung durch. Dies ist **kein Ersatz für die spätere Web-/Android-/Core-Implementierung**.
