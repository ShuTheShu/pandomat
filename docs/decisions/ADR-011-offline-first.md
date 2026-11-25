# ADR-011: Offline-first mit IndexedDB

**Status:** Accepted (Produkt-/Architekturentscheidung, nicht Implementierungsnachweis)  
**Gültig für:** Panda Garden v1

## Kontext
Die Lernumgebung soll in Klassenzimmern unabhängig von Netz und Nutzerkonten verwendbar sein.

## Entscheidung
IndexedDB für lokale Bibliothek/Arbeitsstand/Fortschritt; PWA-Cache für App-Shell; Capacitor für Android. Daten-Backup und transparente Speicherrisiken.

## Alternativen
Cloud-Konten: Datenschutz/Komplexität; nur File-Export ohne Autosave: Datenverlustrisiko.

## Konsequenzen
Service-Worker-Update-Strategie, Datenmigrationen, Restore und App-Lifecycle berücksichtigen.

## Test-/Compliance-Nachweis
Offline-Neustart, Project Roundtrip, Android-Resume und Konflikt-Backup.

## Ablösung
Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
