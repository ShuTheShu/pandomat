# Accessibility audit (PD-010) – as of M6, 2026-11-26

Goal according to PD-010: WCAG 2.2 level AA for all workflows. This document records what is **actually checked** and what is still missing.

## Automated check (axe-core 4.14.1 in Playwright)

Rule sets `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`; failure on `serious` or `critical`. In addition, each of these tests checks that the page does not overflow horizontally.

| View | Test | Chromium (4 viewports) | WebKit | Firefox |
|---|---|---|---|---|
| Start page | `app-shell.spec.ts` | ✓ | ✓ | – (function only, see below) |
| Sandbox: table, graph, debugger | `program.spec.ts` | ✓ | ✓ | – (function only, see below) |
| World editor | `world-editor.spec.ts` | ✓ | ✓ | – (function only, see below) |
| Learning path | `levels.spec.ts` | ✓ | ✓ | – (function only, see below) |
| Level page (initial state) | `levels.spec.ts` | ✓ | ✓ | – (function only, see below) |
| Level page with result | `levels.spec.ts` | ✓ | ✓ | – (function only, see below) |
| Level editor | `levels.spec.ts` | ✓ | ✓ | – (function only, see below) |
| Projects | `persistence.spec.ts` | ✓ | ✓ | – (function only, see below) |
| Settings and help | `persistence.spec.ts` | ✓ | ✓ | – (function only, see below) |
| Introductions before levels (ADR-046) | `lessons.spec.ts` | ✓ | ✓ | – (function only, see below) |

Viewports according to PD-010: 1440 × 900, 1024 × 768, 768 × 1024, 360 × 800.

**Firefox: axe switched off (decision of the project owner, 2026-11-26):**
- In Playwright's Firefox build, the content process crashed reproducibly during `axe.run` as soon as a `<select>` in the app was focused or changed. This showed up on more and more pages (level page with result, acceptors, most recently the introductions), and under load also on pages without select fields.
- Verified: the crash also occurs without PixiJS and without stylesheets, and also with a direct `axe.run` instead of AxeBuilder. It does not occur with a static copy of the same DOM, nor on a minimal page with a `<select>`. Without axe, the same workflows pass in Firefox.
- Therefore axe no longer runs in Firefox at all: the shared helper `axeViolations` in `e2e/support.ts` reports no violations there. All function and overflow checks keep running in Firefox; axe checks the same pages in Chromium (four viewports) and WebKit.
- Check again as soon as Playwright or axe-core is updated.

## Keyboard and focus (automated)
- **Gate 5 keyboard only** (`e2e/keyboard-only.spec.ts`, M7): load a level in the learning path, write a program in the table, test the world, single step forward and back in the debugger, test all worlds. Focus moves only with Tab, activation uses Enter/Space, select fields by letter. This runs in the four Chromium projects (desktop, tablet landscape and portrait, phone). Firefox and WebKit are excluded because closed select fields react differently to letters in their Playwright builds.
- World editor fully by keyboard: cursor, placing, rejection, undo/redo (`world-editor.spec.ts`).
- Program fully through the transition table; the graph may require a pointer (PD-010).
- Test world tabs follow the WAI-ARIA tabs pattern: arrow keys change selection and focus (`levels.spec.ts`).
- Focus not obscured (WCAG 2.4.11): below fixed tabs, `scroll-padding-top` keeps targeted elements visible; before, the tabs covered the toolbar on phones.
- Visible focus outlines (3 px `--color-focus`) for all buttons, tabs, file selection, and file buttons.

## Further criteria
- **Text alternative of the world:** object list with coordinates and panda status; on the level page only for screen readers, under the heading „Objekte im Garten“ (objects in the garden); it is no longer shown as a fold-out below the garden, because children opened it by accident (tester feedback 2026-11-27).
- **Status not only through color:** results have an icon, title, and text; tabs have ✓/✗/○ and a text for screen readers; errors and warnings have badges with an icon.
- **Live regions:** save status, result banner, import result, and hints are announced (`role="status"` or `aria-live`).
- **Text only for screen readers (UX round 2026-11-28):** the save status is a cloud icon whose text stays visually hidden and in the tooltip (PD-059); an empty rule says „keine Aktion“ only to screen readers (PD-054); a failed action names its cell only to screen readers (PD-055); graph labels are chips hidden from screen readers, which read the rule as a sentence (PD-061); undo and redo in the garden editor are icon buttons with their names as accessible names and tooltips (PD-062).
- **Disclosures:** „Menü“ on phones and „Mehr“ in the level header and the debugger are buttons with `aria-expanded`; Escape closes the two popups and gives the focus back to their button (ADR-122). The non-modal „Super, geschafft!“ closes on Escape and returns the focus (ADR-126).
- **Motion:** `prefers-reduced-motion` and the switch „Bewegung reduzieren“ (reduce motion) in the settings turn off step, joy, and fade-in animations (E2E: the switch works and survives a reload).
- **Touch targets:** controls are at least 44 × 44 CSS pixels (`--touch-target`). The exception are the edge labels in the graph, which may require a pointer.
- **Contrast:** the color tokens (`tokens.css`) meet AA; axe checks the contrast of every tested view.
- **No layout shifts:** the save status has a fixed height because a text change shifted the page on phones.

## Not yet done (open)
- **Manual check with a screen reader** (NVDA or comparable): not done. No screen reader is available in this environment.
- **TalkBack smoke test in the Android emulator:** not applicable until M8 (Android postponed by the project owner).
- **Manual keyboard-only pass** over all pages by a human: not done; only the automated keyboard workflows above are covered.
- **Firefox:** axe does not run there (tool limitation above, decision of the project owner). Check again as soon as Playwright or axe-core is updated.
