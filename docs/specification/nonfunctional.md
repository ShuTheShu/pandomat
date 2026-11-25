# Nichtfunktionale Anforderungen

- **Determinismus:** identischer Welt-/Automatensnapshot plus identischer Schritt-Input ergibt bitweise gleichwertigen serialisierbaren Nachfolgezustand.
- **Mobilität:** Desktopbrowser, Android-Handy und -Tablet über dieselbe Codebasis; dokumentierter Emulator-Smoke-Test.
- **Offline:** Nach erfolgreichem erstmaligem Laden bzw. Android-Installation volle Spiel- und Editorfunktion ohne Netz; lokale Projekte verfügbar.
- **Leistung:** 20×20 Welt wird auf typischen aktuellen Geräten flüssig dargestellt, auch mit Dekoration und sichtbarem Debugger; bei Performanceproblemen gezielt messen statt willkürliche FPS versprechen.
- **Eingabesicherheit:** JSON-Import nie `eval`/dynamische Codeausführung; Größenlimits, Schema, eindeutige IDs, integer Koordinaten und Versionsprüfung. Endlosläufe durch Schrittkontingent/Stop begrenzen.
- **Datenschutz:** kein Nutzerkonto, keine Analytik, keine Cloud, keine Drittanbieter-Tracking-SDKs; lokaler Fortschritt und Export möglich.
- **Zuverlässigkeit:** atomare Aktionen, Undo/Redo, Recovery, keine stillen Speicherkonflikte.
- **Wartbarkeit:** strenge TypeScript-Typen, Fachlogik frameworkfrei, klare Module, ADRs, Unit-/Integrations-/E2E-Tests.
- **Testabdeckung:** Core >=90 % Statement/Branch; breite Golden-/Property-basierte Tests; visuelle Regression einschließlich Sprite-Skalierung.
- **Lokalisierbarkeit:** deutsche UI vollständig über Key-basierte Übersetzungsdateien; keine fest kodierten UI-Texte in Komponenten.
- **Lizenzcompliance:** exakte Versionen, Abhängigkeiten, korrekte Notices für npm und Android im Repo; Projektlizenz offen.
- **Barrierefreiheit:** Fokus, Tastatur, alternative Tabellenbedienung, Kontraste, Reduced Motion und dynamische Statuslabels.
