# `src/content` – ausgelieferte Inhalte

Eingebaute Level des Lernpfads (`levels/builtin-levels.json`, PD-008). Der Lernpfad steht in `learn-path.json`, das Lexikon in `glossary.json`. Die Einführungsseiten vor Leveln mit Neuem kommen aus `lessons.json` (PD-016, ADR-046): Titel, Einleitung und Abschnitte mit Beispielprogrammen und Aufgaben „Probier es aus“. `tests/golden/lessons.test.ts` prüft sie. Schreibgeschützt; Lösbarkeit wird in CI mit den nicht ausgelieferten Referenzautomaten aus `fixtures/levels/` geprüft (PD-003). Darf nur Typen aus `core/` importieren (ADR-019).
