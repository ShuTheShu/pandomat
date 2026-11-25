# Definition of Done und Abnahme

Das **Spezifikationspaket** selbst zählt nicht als fertige Anwendung. Die Abnahmekriterien gelten für die Implementierung.

## Harte Gates

1. TypeScript-Typprüfung, Linting, Unit-/Integrationstests, Web-PWA-Build und Browser-E2E laufen ohne Fehler.
2. Core-Engine >=90 % Statements/Branches; alle Engine-Golden-Fälle implementiert (siehe `fixtures/golden`).
3. Alle eingebauten Level (mindestens sechs) besitzen mindestens eine verpflichtende Testwelt und einen Referenzautomaten, der im echten headless Test-Runner **alle** Pflichtwelten erfolgreich mit `haltedNormally` bewältigt.
4. Die 28 Fälle aus `docs/testing/acceptance-matrix.md` sind als automatisierte Tests oder dokumentierte E2E-Szenarien nachweisbar.
5. Web, Tablet und Smartphone: ein Benutzer kann ohne Maus ein Level laden, Automaten bearbeiten, ausführen, debuggen und Ergebnis sehen.
6. Android-Debug-APK lässt sich bauen, im Emulator installieren, öffnen; Test von Level-Editorzugriff, Programmablauf und lokalem Fortschritt über App-Neustart.
7. PWA läuft offline nach vollständiger Erstladung; Projekte und Level sind ohne Netzwerk nutzbar.
8. Import-/Export-Roundtrip ist semantisch identisch, Backup/Restore überschreibt Konflikte nicht still.
9. Keine Drittanbieter-Abhängigkeit mit ungeklärter einschränkender Lizenz; Notice-Pflichten umgesetzt, Lockfile/Android-Lizenzen dokumentiert.
10. Eigene Bilder sind im Repo mit Provenienz dokumentiert; v1 nutzt keine kopierten Kara/KaraWeb-Assets. Vier Panda-Richtungen konsistent, Blütenmaß über alle Ansichten/Animationsphasen identisch.

## Ein durchgehender Abnahmelauf

Neues eigenes Level anlegen → 8×8 Welt mit Panda/Blüte/Felsen/Bonsai gestalten → Testwelt hinzufügen → gemeinsamen Mealy-Automaten (2+ normale Zustände, eigenständige aktive Sensoren) erstellen → Haupt- und Zusatzwelt laufen lassen → Einzelschritt zurück → Fehler bei einer weiteren Testwelt analysieren → Programm korrigieren → alle Pflichtwelten bestehen → Fortschritt sichtbar → App neu starten → Projekt wieder öffnen → Level/Projekt exportieren und importieren → dieselbe fachliche Lösung erneut reproduzieren. Dasselbe auf Browser und Android-Emulator nachvollziehen.

## Transparentes Berichtswesen

Für jeden Gate: ausgeführter Befehl/Test, Datum/Umgebung, Erfolg/Fehler, Pfad zum Artefakt/Screenshot. Nicht verfügbare SDKs oder Emulatoren als Blocker benennen, nie als Erfolg ausgeben.
