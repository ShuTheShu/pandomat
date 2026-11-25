# ADR-013: Deutsch zuerst, Lokalisierbarkeit strukturell

**Status:** Accepted (Produkt-/Architekturentscheidung, nicht Implementierungsnachweis)  
**Gültig für:** Panda Garden v1

## Kontext
Die erste Nutzergruppe ist deutschsprachiger Unterricht; künftige Übersetzungen sollen keine UI-Umbauten erfordern.

## Entscheidung
Alle sichtbaren Strings/Fehler/Hilfetexte über stabile i18n-Keys; ausschließlich deutsche Übersetzungsdatei v1. Interne Kennungen englisch.

## Alternativen
Hardcoded deutsche Komponenten: spätere umfangreiche Änderung; sofort 10 Sprachen: hoher Zusatzaufwand.

## Konsequenzen
Fehlende Keys als CI-Fehler; Formatierung von Zahlen/Pluralen an einer Stelle.

## Test-/Compliance-Nachweis
Test für fehlende Schlüssel, deutsche E2E-Fehlermeldungen, l10n-Smoke.

## Ablösung
Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
