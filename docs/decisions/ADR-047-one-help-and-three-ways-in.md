# ADR-047: One „Hilfe“ (Help) button per level that asks what kind of help is needed

**Status:** Accepted (2026-11-26, after several feedback rounds on 2026-11-26; wishes and decisions of the project owner, implementation details by the coding agent – implements PD-017; amended by ADR-102 on 2026-11-26); amended by ADR-123 (2026-11-28)  
**Applies to:** Pandomat v1

## Context
During 2026-11-26 the help inside levels grew in several steps: a program help above table and graph (ADR-038), the button „Was muss ich jetzt tun?“ (What do I do now?, ADR-041), a quieter button after a test with a child (ADR-045) and the program help opening only once (ADR-044). Then the owner reported:
- There are two hint systems, „Tipp anzeigen“ (Show hint) in the task and „Was muss ich jetzt tun?“. For learners neither the difference is clear nor where to find the next useful help.
- Proposal: one help button that asks what one needs, e.g. „Was muss ich nochmal tun?“ (What do I have to do again? – the task in other words), „Gib mir einen Tipp“ (Give me a hint – a hint from a bird's-eye view), „Ich komme gar nicht weiter“ (I'm completely stuck – exactly the next step).

Asked back, the owner decided:
- „Ich komme gar nicht weiter“ shows the most concrete hint in levels without a guide. No new guides are written.
- „Was muss ich nochmal tun?“ gets its own text for every built-in level.
- Further questions: „Warum klappt es nicht?“ (Why doesn't it work?) after a failed test and „Erkläre den Fehler“ (Explain the error) when there is an error.

Later the owner asked that the program help become a question in „Hilfe“ as well (ADR-048).

## Decision
### One button, several questions
- Every level has exactly one button **„Hilfe“** (Help): program, acceptor and direct-control levels, built-in and custom. Position: on wide screens above the program, on phones above every view, in direct-control levels below the task.
- **Size:** in the first two levels of the path and the first two program levels (L04, L05) it is large and explained; afterwards it is a small button at the right edge without explanatory text. The opened help looks the same in both cases.
- **Opened**, the help asks „Wobei brauchst du Hilfe?“ (What do you need help with?) and offers questions as buttons (`core/help.ts`, `helpTopics`). The answer appears below:

| Question | Answer |
|---|---|
| „Was muss ich nochmal tun?“ | The task in other, simpler words (`content/task-retell.json`, for every built-in level). Custom levels show their task text. |
| „Gib mir einen Tipp“ | The graded hints of the level, one after the other („Noch ein Tipp (n von m)“ – Another hint (n of m)). |
| „Ich komme gar nicht weiter“ | With a guide: the next step with frame and text at the control, while testing the matching run hint (ADR-041). Without a guide: the most concrete, i.e. last, hint. |
| „Warum klappt es nicht?“ | Only after a failed test of the current program: what is not met (goals, wrong verdict or step limit), plus the way into the debugger with a frame on „… debuggen“ (debug). |
| „Erkläre den Fehler“ | Only for errors in the program (with „Zeigen“ – Show) or an error in the last run. It then replaces „Warum klappt es nicht?“. |
| „Wie baue ich ein Programm?“ / „Wie baue ich einen Akzeptor?“ (How do I build a program / an acceptor?) | The program help (below). Last question; not in direct-control levels. |

- The situation questions („Warum klappt es nicht?“, „Erkläre den Fehler“) come first and are highlighted in color. While the help is closed, the matching question appears as its own button next to „Hilfe“.
- A question that no longer fits (the error is fixed) is no longer answered.
- **Session:** `helpOpen` and `helpTopic` replace `guideOpen`. `askHelp(topic)` opens the help. The first „Gib mir einen Tipp“ reveals the first hint. „Ich komme gar nicht weiter“ without a guide reveals all hints up to the last.
- **Guide levels and the demo** keep their step card (PD-013, ADR-041, ADR-086). *Amended by ADR-123:* guide levels show a slim bar instead; the demo keeps its card. *Amended by ADR-102:* while the learner has hidden the guide of a guide level, the level shows this „Hilfe“ with the extra button „Anleitung zeigen“. The first visit of the first program level opens the help by itself (first-run tour, ADR-059).
- „Tipp anzeigen“ in the task is removed. The task keeps „Einführung noch einmal ansehen“ (View introduction again) and „Vorführung ansehen“ (Watch demo).
- The help above the program is not sticky; it scrolls with the page (the step text is at the control anyway). Guide and demo stay at the top.

### The program help
- Content: **state** – what it is and when a new one is needed (to remember something; several actions in a row, PD-011); **rule** – as the sentence „Wenn … dann … weiter mit …“ (If … then … continue with …) with a colored example, and when a new rule is needed (every situation the selected sensors distinguish); **steps** for the table or the graph, with a link to the glossary.
- In levels it is the question „Wie baue ich ein Programm?“ (above). In the **sandbox** it stays a collapsible section below table and graph:
  - it opens by itself only while the program has no rule, and only until it has been seen open once. The flag `program-help-seen` (for the acceptor help `acceptor-help-seen`, because its content is new) applies per profile, like „Einführung gesehen“ (`state/program-help.ts`). Afterwards it starts collapsed and opens via its heading;
  - the opened help has a close button with an X (details in `ui-and-interactions.md`);
  - „Lernpfad zurücksetzen“ (Reset learning path) resets both flags.
- **Explanations live in the help, not in the table:** removed from the table are „Keine Sensoren gewählt …“ (No sensors selected …), „Lies jede Zeile als Satz …“ (Read every row as a sentence …) and the long explanation for empty states, which now say only „Noch keine Regel.“ (No rule yet.). The sensor selection is visibly labeled only „Sensoren“ (Sensors); the full name stays for screen readers. A state without rules shows no warnings; they are in the list of notices, which now sits below the program. The acceptor table keeps its reading hint, because it explains the help stage (PD-012).

## Alternatives
- **Make the two systems clearer:** rejected. Even with better design the question would remain which button helps now. One help with questions answers it itself.
- **Write guides for all levels:** rejected by the project owner. The most concrete hint suffices there.
- **„Was muss ich nochmal tun?“ without new texts** (repeat the task highlighted): rejected by the project owner. The same words do not help someone who did not understand them.
- **„Zeig es mir“ (Show me) and „Was bedeutet das?“ (What does that mean?) as further questions:** not chosen. Demo and introduction remain buttons in the task.
- **Program help: remember it as seen as soon as it is closed:** rejected. A child who leaves it open would see it expanded in every new level; the owner wants "only the first time".
- **Program help without expanding, only a hint:** rejected. With the first program the help explains the terms the task introduces.
- **Program-help flag per device:** rejected. Every child (profile, PD-014) should see the help once.
- **Help as a guided tour (popover chain)** (2026-11-26, ADR-038): postponed. The guided start (PD-009) already exists; an always reachable explanation where one edits also helps later.

## Consequences
- New: `core/help.ts`, `content/task-retell.json`/`.ts`, `ui/learn/HelpPanel.tsx`, `state/program-help.ts`, the shared frame `HelpFrame` of `ProgramHelp` and `AcceptorHelp`, whose texts are shared with `ProgramHelpBody`/`AcceptorHelpBody`; `ProgramPane` gets `showHelp`; texts `levelHelp.*` (including `levelHelp.topic.howto*`), `help.close`, `program.sensors`.
- `GuidePanel` is only the step view: for guides, the demo, and embedded in „Ich komme gar nicht weiter“.
- Removed: the hint buttons of the task; `guideOpen`/`setGuideOpen`; texts `guide.whatNow`, `guide.requestHint`, `guide.intro`, `guide.introClose`, `learn.showFirstHint`, `learn.showHint`, `learn.allHintsShown`, `program.noSensors`, `program.readRule`.
- The readability check in `learn-path.test.ts` also covers the retellings (ADR-075).
- Pixel reference `table-0-1-5-sensors` renewed after visual review (less text, ADR-052).

## Evidence
- `src/core/help.test.ts`: which questions when, in which order; „Ich komme gar nicht weiter“ with and without a guide; „Wie baue ich …?“.
- `src/state/level-help.test.ts`: opening and closing, first hint, hints one at a time, all hints when stuck without a guide.
- `tests/golden/task-retell.test.ts`: one retelling for every built-in level, no copy of the task.
- `src/ui/program/TransitionTable.test.tsx`: program help opens the first time, the X collapses it, afterwards it stays collapsed; the acceptor help opens once on its own; reset; short text for empty states.
- E2E in all six projects: hints one at a time, task in other words, most concrete hint (`levels.spec.ts`); „Warum klappt es nicht?“ after the step limit, „Erkläre den Fehler“ for two rules for the same case (`lessons.spec.ts`); run hints under „Ich komme gar nicht weiter“ (`guides.spec.ts`); large and small help (`tester-feedback.spec.ts`); program help below the table, X collapses, collapsed in the next level, open on click, program help in the sandbox (`guides.spec.ts`).

## History
- **2026-11-26 (ADR-038):** collapsible „Hilfe: So baust du ein Programm“ (Help: how to build a program) above table and graph, open while the program had no rule; context texts in the table (reading hint above every rule table, explanatory empty text, sensor-selection hint, tooltip on „Zustand hinzufügen“ – Add state).
- **2026-11-26 (ADR-041):** button „Was muss ich jetzt tun?“ in the first program levels, showing only the next step.
- **2026-11-26 (ADR-044):** program help opens only the first time, sits below the program, has an X.
- **2026-11-26 (ADR-045):** after a test with a child the help was too obtrusive; the closed button stays large and explained only in L04 and L05, afterwards small; explanatory text removed from the table.
- **2026-11-26 (this record):** one „Hilfe“ with questions replaces „Tipp anzeigen“ and „Was muss ich jetzt tun?“.
- **2026-11-26 (ADR-048):** the program help becomes a question in „Hilfe“ in levels and stays below the program only in the sandbox; the help above the program is no longer sticky, because with questions and answers it was taller than a landscape tablet and permanently covered the table (found by the E2E suite in the profile "tablet landscape").
- Merged on 2026-11-26 from ADR-038 (help part), ADR-041 (button), ADR-044, ADR-045 (help size and table text) and ADR-048 (program help question, not sticky). Split out on 2026-11-26: the three ways out of the introduction → ADR-046.
- **2026-11-26 (ADR-102):** a guide level with its guide hidden falls back to „Hilfe“ plus „Anleitung zeigen“ (tester feedback #13).
- 2026-11-28: amended by ADR-123 (PD-060): guide levels and „Ich komme gar nicht weiter“ with a guide show a slim bar instead of the step card; below 1024 px the opened help of a level with a guide is a bottom sheet.
