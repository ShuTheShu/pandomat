# ADR-018: Lokal gespeicherter Lernfortschritt

**Status:** Accepted (Produkt-/Architekturentscheidung, nicht Implementierungsnachweis)  
**Gültig für:** Panda Garden v1

## Kontext
Die Anwendung soll ohne Anmeldung oder Server arbeiten. Lernende benötigen dennoch dauerhaften Überblick über begonnenen und abgeschlossenen Aufgaben.

## Entscheidung
Fortschritt wird lokal mit IndexedDB gespeichert. Ein Eintrag ist an stabile Level-ID und Revision gebunden und besitzt einen der Status `notStarted`, `inProgress`, `completed`. `completed` setzt erfolgreiche Ausführung aller verpflichtenden Testwelten voraus. Fortschritt und Projekt-Arbeitsstand werden getrennt geführt. Ein überarbeiteter Level gilt nicht automatisch als abgeschlossen. Ein expliziter Backup-Export/-Import umfasst auch Fortschritt und behandelt Konflikte ohne stilles Überschreiben.

## Alternativen
- Kein Fortschritt: geringere Komplexität, schlechtere Orientierung.
- Backend/Cloud: geräteübergreifend, aber Konten-, Datenschutz- und Infrastrukturkosten.

## Konsequenzen
- Versioniertes Speicherschema, Migrations- und Wiederherstellungstests.
- Deutlicher Hinweis: Geräteverlust oder gelöschte App-Daten können lokale Daten vernichten.
- Keine Telemetrie, keine geräteübergreifende Synchronisierung in Version 1.

## Test-/Compliance-Nachweis
Abnahmefälle PROG-01 bis PROG-08; Migrations- und Backup-Konflikttests.

## Ablösung
Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
