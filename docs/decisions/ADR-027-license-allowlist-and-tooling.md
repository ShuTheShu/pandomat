# ADR-027: Lizenz-Allowlist und Prüfwerkzeuge

**Status:** Accepted (25.11.2026; vom Projektinhaber delegiert und freigegeben – Produkt-/Architekturentscheidung, nicht Implementierungsnachweis)  
**Gültig für:** Panda Garden v1

## Kontext
`license-policy.md` verlangt eine automatische unknown/restricted-Prüfung, ohne Werkzeug und erlaubte Lizenzen festzulegen.

## Entscheidung
- **Ausgelieferte Abhängigkeiten** (im Web-Bundle oder APK enthalten): erlaubt sind `MIT`, `ISC`, `BSD-2-Clause`, `BSD-3-Clause`, `Apache-2.0`, `0BSD`, `Zlib`, `CC0-1.0`.
- **Nur Entwicklung/Build/Test** (nicht ausgeliefert): zusätzlich `BlueOak-1.0.0`, `CC-BY-4.0` (z. B. Browserdaten), `Python-2.0`, `Unlicense` sowie `MPL-2.0` bei unveränderter Nutzung (z. B. `axe-core` für Barrierefreiheitstests).
- Alles andere – insbesondere GPL/LGPL/AGPL, SSPL, NC-Klauseln, proprietär, `UNLICENSED`, unbekannt – lässt die CI scheitern, außer es gibt eine begründete Ausnahme in `docs/legal/license-exceptions.md`.
- **npm:** `pnpm licenses list --json` (Prod und gesamt), ausgewertet durch ein eigenes Skript `tools/check-licenses.mjs` ohne Zusatzabhängigkeit. Der maschinenlesbare Bericht `docs/legal/npm-license-report.json` wird committet; die CI erzeugt ihn neu und scheitert bei Abweichungen. Diese Datei ist eine bewusste Ausnahme von „keine generierten Artefakte committen“, weil `AGENTS.md` die Lizenzdokumentation in Git verlangt.
- **Android/Gradle:** Lizenzbericht über ein Gradle-Lizenzreport-Plugin (Kandidat `com.github.jk1.dependency-license-report`; Version und Lizenz bei Installation prüfen), gleiche Allowlist.

## Alternativen
license-checker o. ä. als npm-Paket: weitere Abhängigkeit mit eigener Pflege. Manuelle Prüfung: nicht reproduzierbar.

## Konsequenzen
Jede neue Abhängigkeit ergänzt `third-party-licenses.md`; Notices für ausgelieferte Pakete in `THIRD_PARTY_NOTICES.md` und in der App (Einstellungen → Lizenzen).

## Test-/Compliance-Nachweis
CI-Schritt Lizenzprüfung für npm und Gradle; Negativtest mit einer simulierten verbotenen Lizenz im Skripttest.

## Ablösung
Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
