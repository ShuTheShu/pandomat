# Sicherheit, Datenschutz und Wiederherstellung

**Status: Normativ** (erfüllt `requirements.md` §M). Grundlage: PD-004, PD-007, ADR-011, ADR-021, ADR-025, ADR-026.

## Bedrohungsmodell

Panda Garden hat kein Backend, keine Konten und keine Netzwerkkommunikation außer dem Laden der App selbst. Relevante Risiken sind daher **manipulierte Austauschdateien** (Level, Pakete, Projekte, Backups von Dritten), **Datenverlust** auf dem Gerät und **versehentliches Überschreiben** beim Import.

## Importierte Dateien

1. Dateigröße vor dem Lesen prüfen (PD-007), danach `JSON.parse` – nie `eval`, `new Function`, dynamisches `import()` oder HTML-Interpretation.
2. Verschachtelungstiefe und Anzahlen prüfen, dann Schema (Ajv-Standalone), Migration, semantische Validierung.
3. Alle Texte aus Dateien (Titel, Beschreibungen, Hinweise, Namen) werden ausschließlich als Text gerendert; kein `dangerouslySetInnerHTML`, kein Markdown-/HTML-Rendering in v1.
4. Konflikte (gleiche ID) werden nie still aufgelöst: Behalten, als Kopie importieren oder nach ausdrücklicher Bestätigung ersetzen. Eingebaute Level können nicht ersetzt werden (PD-008).
5. Fehlerhafte Dateien werden vollständig abgelehnt; es gibt keinen Teilimport innerhalb eines Dokuments. Bei Paketen und Backups zeigt die Vorschau je Element den Status.

Bösartige Fixtures (zu groß, zu tief, falsches Format, unbekannte Version, Skript-ähnliche Texte) gehören in die Testsuite (ADR-012).

## Content Security Policy

Ziel für den Web-Build: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'` – **ohne `unsafe-eval`**. Umgesetzt in M6 (ADR-033) als `<meta>`-Tag (zusätzlich `manifest-src 'self'`, `form-action 'none'`); `frame-ancestors` wirkt nur als HTTP-Header und wird beim Hosting gesetzt (Header-Werte in `docs/development/deployment.md`, ADR-036). Benötigt eine Bibliothek trotzdem `unsafe-eval` (z. B. ein PixiJS-Codepfad), wird zuerst deren CSP-sicherer Modus genutzt (bei PixiJS `pixi.js/unsafe-eval`-Import); andernfalls wird die Ausnahme hier dokumentiert.

## Datenschutz

Keine Analytik, keine Telemetrie, keine Drittanbieter-SDKs, keine externen Fonts oder CDNs. Alle Daten bleiben in IndexedDB auf dem Gerät. Exporte erzeugt die Nutzerin oder der Nutzer bewusst; Levelpakete enthalten keine Lernergebnisse (PROG-08).

## Profile (PD-014, ADR-042)

Profile trennen die Daten mehrerer Kinder an einem Gerät. Sie sind **kein Zugriffsschutz**: kein Passwort, jede Person am Gerät kann jedes Profil öffnen. Jedes Profil hat eine eigene IndexedDB-Datenbank (`panda-garden` für das erste Profil, `panda-garden-profile-<id>` für weitere). Liste und aktives Profil stehen in `localStorage`. Geht die Liste verloren, findet die App vorhandene Profil-Datenbanken beim Start wieder (`indexedDB.databases()`, wo verfügbar). Ein Profil zu löschen löscht seine Datenbank; ist sie in einem anderen Tab offen, meldet die App das und löscht nichts.

## Datenverlust und Wiederherstellung

- **Autosave:** gültige Dokumente werden nach 1 s Inaktivität (Debounce) und sofort bei `visibilitychange`/App-Pause gespeichert. Speichern erfolgt transaktional je Dokument; ein abgebrochener Schreibvorgang lässt die vorige Version intakt.
- **Letzte Versionen:** je Projekt und eigenem Level werden die letzten 5 gespeicherten Versionen aufbewahrt (eine neue Version höchstens alle 2 Minuten, ADR-032); „Frühere Version wiederherstellen“ in der Projektbibliothek.
- **Beschädigte Einträge:** Datensätze, die beim Laden die Validierung nicht bestehen, werden in einen Quarantänebereich verschoben, nicht gelöscht; die App startet trotzdem und bietet Export der Quarantäne als Datei an.
- **Persistenter Speicher:** `navigator.storage.persist()` wird angefragt (ADR-026); das Ergebnis und ein Hinweis zu Browserdaten-Löschung, Deinstallation und Gerätewechsel stehen in den Einstellungen und vor dem ersten Speichern.
- **Backup:** Vollständige Sicherung (`.pgbackup.json`) jederzeit über Einstellungen; die App erinnert nicht aufdringlich, zeigt aber das Datum der letzten Sicherung.
- **Migration und Downgrade:** Migrationen laufen vor dem Start der Arbeitsbereiche; vorher wird automatisch eine interne Sicherung der alten Datenbankversion angelegt. Eine neuere Datenbank als die App führt zu schreibgeschütztem Modus (ADR-026).

## Android

Keine Signaturschlüssel, Keystores oder `local.properties` in Git (`.gitignore`). Keine Speicherberechtigungen; Export über Teilen-Menü (ADR-025). Debug-Builds sind nicht zur Verteilung bestimmt.
