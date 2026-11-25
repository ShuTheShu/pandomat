# Verbindliche Lizenz- und Provenienzrichtlinie

1. **Vor Installation**: Lizenz des konkreten Paketreleases sowie Peer-/transitive Dependencies prüfen; Quelladresse und SPDX notieren.
2. Laufzeit-, Development-, Build- und Android/Maven-Abhängigkeiten separat erfassen. **Unbekannte** Lizenzen blockieren Aufnahme bis zur Klärung.
3. Lizenztexte/Copyright/NOTICE für Distribution je Lizenz bereitstellen; kein blindes Kopieren von Gesamttexten in Dateien ohne Herkunft.
4. Bei Copyleft, NC, proprietären Lizenzen oder gesonderten Bedingungen vorher Entscheidung dokumentieren; React Flow Pro-Templates nicht verwenden.
5. Pro Grafik/Font/Icon Asset-Herkunft/Autor/Verwendungsrechte dokumentieren; keine kopierten Kara-/KaraWeb-Assets.
6. CI muss per verifizierbarem Dependency-Scanner JSON/Markdown-Report aus dem echten Lockfile erzeugen und bei neuen ungeklärten Lizenzen scheitern.
7. Dokumentierte Ausnahmen mit Begründung, genehmigendem Review und ggf. ADR; keine stillen CI-Ignore-Regeln.
8. Vor Android-Store-Release weitere Google-/F-Droid-/SDK-Compliance separat prüfen.

Die Tabellen in `third-party-licenses.md` sind Vorprüfungen **ohne konkrete installierte Version** und müssen aktualisiert werden, sobald es ein Lockfile gibt.
