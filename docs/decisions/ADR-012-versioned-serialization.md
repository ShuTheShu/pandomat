# ADR-012: Versionierte JSON-Austauschformate

**Status:** Accepted (Produkt-/Architekturentscheidung, nicht Implementierungsnachweis)  
**Gültig für:** Panda Garden v1

## Kontext
Welten, Level und Projekte werden offline geteilt; spätere Schemaänderungen sind absehbar.

## Entscheidung
Getrennte, explizite `format`-Kennungen und `schemaVersion` für World/Level/Project/Pack/Backup, Schema-Validierung und Migrationspfade.

## Alternativen
Unversionierte JSONs: Migrationsbrüche; ausführbare JS-Leveldefinition: Sicherheitsrisiko.

## Konsequenzen
Stabile IDs, Levelrevisionen, Importgröße begrenzen, keine dynamische Codeausführung.

## Test-/Compliance-Nachweis
Roundtrips, Version-Fehler, Migrations- und bösartige Import-Fixtures.

## Ablösung
Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
