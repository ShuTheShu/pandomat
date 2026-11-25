# ADR-026: PWA, Service Worker und Updates

**Status:** Accepted (25.11.2026; vom Projektinhaber delegiert und freigegeben – Produkt-/Architekturentscheidung, nicht Implementierungsnachweis)  
**Gültig für:** Panda Garden v1

## Kontext
ADR-011 fordert eine Service-Worker-Update-Strategie und Datenmigrationen; ein automatisches Neuladen während der Bearbeitung könnte Arbeit unterbrechen.

## Entscheidung
- `vite-plugin-pwa` (Workbox) mit `registerType: 'prompt'`: Vorab-Cache für App-Shell, Grafiken und eingebaute Level; keine externen Laufzeitressourcen (keine CDN-Fonts).
- Neue Versionen werden per Hinweis „Neue Version verfügbar – neu laden“ angeboten; das Neuladen erfolgt erst nach Abschluss des Autosaves, nie automatisch.
- Im Capacitor-Build wird kein Service Worker registriert (Assets liegen lokal; Build-Variable `VITE_TARGET=android`).
- IndexedDB-Migrationen laufen beim Start vor dem Rendern der Arbeitsbereiche. Ist die Datenbank neuer als die App (Downgrade), startet die App schreibgeschützt mit Hinweis und Exportmöglichkeit.
- Beim ersten Speichern wird `navigator.storage.persist()` angefragt; das Ergebnis erscheint in den Einstellungen zusammen mit dem Datensicherungshinweis.

## Alternativen
`autoUpdate`: unterbricht Bearbeitung. Kein Service Worker: kein Offline-Betrieb im Browser.

## Konsequenzen
`vite-plugin-pwa` wird benötigte Abhängigkeit (ADR-027). Offline-E2E muss nach Erstladung ohne Netz bestehen.

## Test-/Compliance-Nachweis
Playwright-Offline-Test, Update-Prompt-Test mit zwei Builds, Migrations- und Downgrade-Test.

## Ablösung
Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
