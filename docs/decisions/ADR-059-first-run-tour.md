# ADR-059: First-run tour – the help opens by itself in the first program level

**Status:** Accepted (2026-11-25, changed 2026-11-26 several times; owner feedback, implementation details by the coding agent – implements PD-009); amended by ADR-123 (2026-11-28)  
**Applies to:** Pandomat v1

## Context
PD-009 requires a short guided start on first launch that can be skipped and restarted. Its form changed four times after the owner tried it; this record describes the current state and what changed when.

## Decision
- **Current form:** while the tour is active (flag „Einführung gesehen“ (Introduction seen) not set), the level help opens by itself on the first visit of the first program level, on the answer „Ich komme gar nicht weiter“ (I'm completely stuck, ADR-047), with a short explanation above it:
  - here the next step is always shown;
  - the frame at the control shows where to click (since ADR-041/ADR-046 it carries the step text);
  - the next step comes by itself;
  - the X closes the help, the button brings it back.
  - *Amended by ADR-123:* the explanation is now one line, „Wähle eine Frage. „Ich komme gar nicht weiter“ zeigt dir den nächsten Schritt.“ (Choose a question; „Ich komme gar nicht weiter“ shows you the next step.)
- The tour ends when the help is closed or the level is solved. In the second case the help stays open for this visit and shows „Geschafft!“ (Done!).
- **Restart:** „Rundgang: So funktioniert die Hilfe“ (Tour: how the help works) on the learning path and in the settings opens the first program level with the explained help. The name avoids confusion with the introduction pages (ADR-046).
- **Flag:** „Einführung gesehen“ is stored per profile (ADR-042) under the former key `pandomat:onboarding-seen` for the first profile. It is a learning setting, not learning progress in the sense of ADR-018. If storage is unavailable, the tour stays visible. „Lernpfad zurücksetzen“ (Reset learning path, ADR-084) resets it.
- The help the app opens by itself does not count as strong help (ADR-087).

## Alternatives
- **Tour as a modal wizard** (2026-11-25): blocks operation and is hard to use on phones.
- **Keep the tour card and the help side by side** (2026-11-26): the owner considers one of them superfluous ("Ich denke nicht, dass wir beides brauchen" – I don't think we need both), and two helps in one place confuse.

## Consequences
- Removed with ADR-043: `ui/learn/OnboardingGuide.tsx`, `completedSteps`, `ONBOARDING_STEPS`, texts `onboarding.*`.
- The first program level is the only level where help opens without being asked.

## Evidence
- `src/state/levels.test.ts` (introduction).
- E2E `e2e/levels.spec.ts`: the tour opens the help with its explanation; closing ends it, also after a reload; introduction in the first program level.

## History
- **2026-11-25 (ADR-031):** a non-modal checklist with three steps in the first level of the learning path: direct control, first rule with sensor, run/single step. Progress was derived from the actual state, not ticked off. Flag `pandomat:onboarding-seen` in `localStorage` as a device setting. Restart via „Einführung starten“ (Start introduction) in the level list.
- **2026-11-26 (ADR-035):** direct control is learned beforehand in the direct-control levels of chapter 1, so the tour runs in the first program level with only the steps "first rule" and "run".
- **2026-11-26 (ADR-042):** the flag is stored per profile.
- **2026-11-26 (ADR-043):** the tour card (`OnboardingGuide`, two check steps) was replaced by the help „Was muss ich jetzt tun?“ (What do I do now?) opening by itself with an explanation. Next to the closed button stood „Weißt du nicht weiter? Dann zeige ich dir den nächsten Schritt.“ (Stuck? Then I'll show you the next step.)
- **2026-11-26 (ADR-047):** the help is now „Hilfe“ (Help) with questions; the tour opens it on „Ich komme gar nicht weiter“.
- **2026-11-26 (ADR-048):** „Einführung starten“ was renamed „Rundgang: So funktioniert die Hilfe“.
- Merged from ADR-031, ADR-035, ADR-043, ADR-047 and ADR-048 on 2026-11-26.
- 2026-11-28: amended by ADR-123 (PD-060): the explanation above the help is one line, „Wähle eine Frage. „Ich komme gar nicht weiter“ zeigt dir den nächsten Schritt.“ (`levelHelp.introShort`), instead of the four points.
