# ADR-023: Schlanke typisierte i18n-Schicht ohne Bibliothek

**Status:** Accepted (25.11.2026; vom Projektinhaber delegiert und freigegeben – Produkt-/Architekturentscheidung, nicht Implementierungsnachweis)  
**Gültig für:** Panda Garden v1

## Kontext
ADR-013 verlangt stabile Keys, fehlende Keys als CI-Fehler und zentrale Plural-/Zahlenformatierung; v1 hat nur Deutsch. Eine i18n-Bibliothek war nicht ausgewählt.

## Entscheidung
- Eigenes Modul `src/i18n/`: Wörterbuch `locales/de.json` (verschachtelte Keys, z. B. `editor.table.addTransition`), daraus abgeleiteter Typ `MessageKey`, Funktion `t(key, params)`.
- Platzhalter `{name}`; Plural über Schlüssel-Suffixe `_one` / `_other`, ausgewählt mit `Intl.PluralRules('de')`; Zahlen über `Intl.NumberFormat('de-DE')`. Kein ICU-Parser.
- `<html lang="de">`; Diagnosetexte über `diagnostic.<CODE>.title|detail` (siehe Diagnosekatalog).

## Alternativen
i18next/react-i18next oder FormatJS: ausgereift, aber für eine Sprache überdimensioniert und zusätzliche Lizenz-/Updatepflege.

## Konsequenzen
Fehlende Keys scheitern bereits beim Typecheck. Ein Test prüft ungenutzte Keys, Diagnose-Keys für jeden Code und – per TypeScript-Compiler-API – dass `src/ui/` keine sichtbaren Textliterale in JSX enthält. Eine spätere zweite Sprache ergänzt nur eine Datei und eine Locale-Auswahl.

## Test-/Compliance-Nachweis
Typecheck, i18n-Vollständigkeitstest, JSX-Literal-Test, deutsche E2E-Fehlermeldungen.

## Ablösung
Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
