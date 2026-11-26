# ADR-042: Lokale Profile und Zurücksetzen des Lernpfads

**Status:** Accepted (26.11.2026; Wunsch des Projektinhabers, Umsetzungsdetails vom Coding-Agenten; ergänzt ADR-011, ADR-018, ADR-026 und ADR-032, setzt PD-014 um)  
**Gültig für:** Panda Garden v1

## Kontext

Der Projektinhaber wünscht zwei Dinge:

- den Lernpfad zurücksetzen können
- mehrere Profile am gleichen PC

Bisher hatte die App genau einen lokalen Datenbestand: eine IndexedDB-Datenbank `panda-garden` und Flags in `localStorage`. Fortschritt wurde nie gelöscht.

## Entscheidung

### Ein Profil = eine eigene Datenbank

- Jedes Profil hat eine eigene IndexedDB-Datenbank.
  - Das erste Profil (`standard`) behält `panda-garden`. Vorhandene Daten gehören damit ohne Migration zum ersten Profil.
  - Weitere Profile heißen `panda-garden-profile-<uuid>`.
- Liste und aktives Profil stehen in `localStorage` (`panda-garden:profiles`, `panda-garden:active-profile`), denn die App muss vor allem anderen wissen, welche Datenbank sie öffnet (`state/bootstrap.ts`).
  - Fehlerhafte Einträge werden ignoriert. Das erste Profil ist immer da.
  - Datenbanken ohne Listeneintrag werden beim Start wieder aufgenommen (`findOrphanedProfileIds`).
- **Wechseln:** Die App schreibt alles Ausstehende (`storageController().flush()`), setzt das aktive Profil und lädt neu. Die Stores sind Singletons, die einmal aus den geladenen Daten entstehen (ADR-026). Ein Neuladen trennt die Daten zweier Profile sicher; keine Komponente kann noch Daten des alten Profils halten.
- **Einstellungen:** `readFlag`/`writeFlag` haben einen Geltungsbereich.
  - Lern-Einstellungen gelten pro Profil (Präfix `profile-<id>:`; das erste Profil behält die bisherigen Schlüssel).
  - „Bewegung reduzieren“ gilt für das Gerät.
- **Löschen:** `indexedDB.deleteDatabase`, danach werden die Einstellungen des Profils entfernt.
  - Das aktive und das erste Profil lassen sich nicht löschen.
  - Ist die Datenbank in einem anderen Tab offen (`blocked`), meldet die App das und lässt den Listeneintrag stehen.
- **Grenzen:** höchstens 20 Profile, Namen mit 1–30 Zeichen, ohne Unterscheidung von Groß- und Kleinschreibung eindeutig.
- **Oberfläche:**
  - Abschnitt „Profile“ in „Einstellungen und Hilfe“: anlegen, umbenennen, wechseln, löschen mit Rückfrage.
  - Im Kopf erscheint „Profil: ‹Name› – wechseln“, sobald es ein zweites Profil gibt.

### Lernpfad zurücksetzen

`resetLearningPath()` arbeitet im aktiven Profil:

- entfernt alle Level-Projekte, also die Programme in den Leveln (über die vorhandene Synchronisierung samt Versionen)
- leert den Fortschritt: neue Aktion `progress.reset()`; die Synchronisierung löscht jetzt entfernte Einträge mit `repository.deleteProgress`
- verwirft alle Level-Sitzungen
- setzt „Einführung gesehen“ zurück

Sandbox-Projekte, eigene Level und Referenzlösungen bleiben. Die Oberfläche fragt vorher nach und empfiehlt ein Backup.

## Alternativen

- **Profil-ID in jedem Datensatz einer gemeinsamen Datenbank:** verworfen. Jede Abfrage, jeder Import und jedes Backup müsste filtern, und ein Fehler mischte die Daten zweier Kinder. Getrennte Datenbanken trennen sicher und brauchen keine Migration.
- **Wechsel ohne Neuladen:** verworfen. Alle Stores, Sitzungen und Editoren müssten neu aufgebaut werden. Ein Neuladen ist einfach, schnell und sicher.
- **Passwortschutz:** verworfen (Nicht-Ziel „kein Mehrbenutzerkonto“, Zielgruppe Kinder an einem Familien- oder Schulgerät). Die Einstellungen sagen ausdrücklich, dass Profile kein Schutz sind.
- **Fortschritt einzelner Level zurücksetzen:** hier nicht verlangt und zurückgestellt; später als „Level neu beginnen“ umgesetzt (ADR-043).

## Konsequenzen

- Neue Module: `platform/profiles.ts`, `state/profiles.ts`, `ui/settings/ProfilesSection.tsx`, `ui/settings/ProfileChip.tsx`.
- `Repository` hat `deleteProgress`.
- Ein Backup enthält nur das aktive Profil. Ein Import geht ins aktive Profil.

## Test-/Compliance-Nachweis

- `src/state/profiles.test.ts`:
  - Profilliste und Rückfall auf das erste Profil
  - Einstellungen pro Profil und pro Gerät
  - Wiederfinden verlorener Profile
  - Anlegen, Umbenennen, Wechseln mit Speichern vorher, Löschen samt Datenbank
  - Zurücksetzen löscht Fortschritt in der Datenbank und lässt Sandbox-Projekte stehen
- E2E `e2e/profiles.spec.ts`:
  - „Lernpfad zurücksetzen“ auch nach Neuladen
  - zwei Profile mit getrenntem Lernpfad, Wechsel hin und zurück, Löschen

## Ablösung

Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
