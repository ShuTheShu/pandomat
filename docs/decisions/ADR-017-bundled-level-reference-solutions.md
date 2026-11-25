# ADR-017: Verpflichtende Referenzlösungen für mitgelieferte Level

**Status:** Accepted (Produkt-/Architekturentscheidung, nicht Implementierungsnachweis)  
**Gültig für:** Panda Garden v1

## Kontext
Aufgaben können unbemerkt unlösbar werden, insbesondere wenn mehrere Testwelten oder Engine-Änderungen hinzukommen. Ein textueller Lösbarkeitshinweis genügt nicht.

## Entscheidung
Jedes mit der App ausgelieferte Level hat einen versionierten Referenz-Mealy-Automaten als Test-Fixture. Derselbe Automat muss alle erforderlichen Testwelten in der echten Core Engine erfolgreich abschließen. Die CI führt diese Fälle headless mit Schrittlimit aus und bricht bei Fehlschlägen ab. Referenzlösungen eigener Level sind optional; fehlen sie, kennzeichnet die UI die Lösbarkeit als unbestätigt.

## Alternativen
- Keine Referenzlösungen: günstigere Pflege, kein zuverlässiger Lösbarkeitsnachweis.
- Allgemeiner Solver: komplexer, derzeit unverhältnismäßig und nicht für alle didaktischen Fragen geeignet.

## Konsequenzen
- Fixtures pro Levelrevision, reproduzierbare Testdaten und klare CI-Fehlerberichte.
- Referenzlösungen müssen nicht in Endnutzer-Leveldateien enthalten sein.
- Ein bestandener Referenztest beweist Existenz mindestens einer Lösung, nicht ihre pädagogische Qualität.

## Test-/Compliance-Nachweis
Abnahmefälle REF-01 bis REF-05; CI-Referenzlauf aller eingebauten Level inklusive Negativtest.

## Ablösung
Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
