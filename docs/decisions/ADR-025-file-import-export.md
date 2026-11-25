# ADR-025: Dateiimport und -export auf Web und Android

**Status:** Accepted (25.11.2026; vom Projektinhaber delegiert und freigegeben – Produkt-/Architekturentscheidung, nicht Implementierungsnachweis)  
**Gültig für:** Panda Garden v1

## Kontext
`.pgworld.json`, `.pglevel.json`, `.pgproject.json`, `.pgpack.json` und `.pgbackup.json` sollen auf allen Plattformen importiert und exportiert werden; `mobile.md` ließ die Android-Umsetzung offen.

## Entscheidung
- **Import** überall über `<input type="file" accept=".json,application/json">`; in der Capacitor-WebView öffnet das den System-Dateiauswahldialog. Danach Größenprüfung vor `JSON.parse` (PD-007), Schema, Migration, Semantik, Konfliktdialog.
- **Export Web:** `Blob` + Download-Link mit Dateinamen `<slug>.<typ>.json` (Slug: ASCII, Kleinbuchstaben, `-`).
- **Export Android:** `@capacitor/filesystem` schreibt in `Directory.Cache`, `@capacitor/share` öffnet das Teilen-Menü (Speichern in Dateien, Drive, E-Mail). Keine Speicherberechtigungen.
- Öffnen von Dateien aus anderen Apps (Intent-Filter) ist nicht Teil von v1.

## Alternativen
Storage Access Framework direkt per eigenem Plugin: mehr nativer Code. Web Share API im Browser: uneinheitliche Unterstützung.

## Konsequenzen
`@capacitor/filesystem` und `@capacitor/share` werden von „optional“ zu benötigten Abhängigkeiten (ADR-027). Der Plattformadapter kapselt beide Wege hinter einem Interface in `platform/`.

## Test-/Compliance-Nachweis
E2E-Roundtrip im Browser; Emulator-Test Export über Teilen-Menü und Import über Dateiauswahl.

## Ablösung
Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
