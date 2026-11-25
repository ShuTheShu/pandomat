# Geplante CI-Workflows – noch nicht implementiert

Dieses Dokument definiert CI-Anforderungen, **ohne** eine fiktive lauffähige CI-Konfiguration vorzutäuschen. Der Coding-Agent erstellt nach Installation der echten Toolchain mindestens:

1. `web.yml`: `python3 tools/validate_bundle.py` → pnpm frozen lockfile install → typecheck (inkl. `tsconfig.core.json`) → lint → unit/integration/architecture → coverage → engine- und automaton-golden & built-in reference-level tests inkl. Negativtest → Web build → Playwright E2E inkl. axe → Lizenzprüfung (ADR-027).
2. `android.yml`: JDK/Android SDK auf kompatiblen Versionen → pnpm install → Web build → capacitor sync → Gradle assembleDebug → APK-Artefakt → falls verfügbar Emulator-Smoke.
3. Changes an dependencies/assets invalidieren Lizenzinventar und erfordern neue Hinweise in Git.

Falls Referenzlevel fehlen oder fehlschlagen, darf keine CI grün sein, die einen vollständigen Release behauptet.
