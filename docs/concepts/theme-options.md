# Concept: Two ways to make the theme fit older children

**Status:** Decided on 2026-11-27: option A, with „der Bambus“ instead of „die Bambussprosse“ (PD-041), plus outfits for the panda (PD-042, ADR-109). Option B is not pursued for now. Where the implementation differs from a sketch below (labels, the noun, L57 and three more levels with new revisions), the PDs apply.
**Audience:** project owner (decision, tester session), future developers and coding agents (implementation).
**Scope:** Presentation only: pictures, names and texts. The engine, the four object kinds, sensors, actions, file formats, identifiers and success rules stay as they are (AGENTS.md, `game-semantics.md`).

---

## 0. Summary

Feedback reached the project owner that boys aged 10 to 12 do not want to collect blossoms. Two answers are possible:

| | **Option A: stay in the garden, small changes** | **Option B: exchangeable themes** |
|---|---|---|
| Idea | The panda collects **bamboo shoots** („Bambussprossen“) instead of blossoms; a rare golden kind replaces the white one. Everything else stays. | A theme is a package of pictures, names and texts around the same game. The garden stays the default; a second theme, for example a **robot on Mars** collecting crystals, can be chosen in the settings. |
| What children see | The same app with a new collectible | A different world, chosen per profile |
| Code | Sprites and texts only | New theme layer: sprite catalogue, palette, word table, text placeholders, a setting |
| Texts | One editing pass over about 420 mentions of „Blüte“; grammar mostly stays because both nouns are feminine | Every theme-bearing text (about 690 of 1630) gets placeholders or a version per theme |
| Rough effort | 2–3 agent days plus drawing | 4–6 agent days for the layer, then 4–6 per theme plus drawing |
| Risk | Low; one level (L57) gets a new revision | Medium; layout with longer words, more texts to keep consistent |
| Answers the feedback if … | … the blossoms are the problem | … the panda and the garden are the problem too |

**Recommendation:** Show the mock-ups of section 5 to children of the target group first. If they accept the panda and only reject the blossoms, do option A. If the panda or the garden itself puts them off, do option B; its first stage changes nothing visible and can start at once. Option A does not block option B later: the garden with bamboo would simply be the default theme.

---

## 1. Where the theme lives today

| Area | Today | Effect on a change |
|---|---|---|
| Engine and files | Neutral identifiers: `pickBlossom`, `onBlossom`, `bonsais`, `blossoms`, kinds `pink`/`white` | None. PD-038 already set the rule: identifiers, file types, routes and level ids never change for wording. |
| Sprites | 18 panda sprites per outfit (3 views × 6 poses since PD-056; west is mirrored), blossom pink and white, bonsai, rock; one catalogue in `src/render/sprites.ts` | Swap files or make the catalogue per theme |
| World colours | `COLORS` in `src/render/world-renderer.ts` (sand, grid, edge, paw trail) | Swap values or make them per theme |
| UI texts | `src/i18n/locales/de.json` through keys: 186 of 738 prose strings name panda, blossom, bonsai, rock, garden or bed | Labels are one key each; prose needs rewriting |
| Learning content | German prose inline in `src/content/*.json` and `builtin-levels.json`: 505 of 896 prose strings name the theme. Guide steps and hints quote labels literally („Wähle ‚Blüte ablegen‘“). | The largest part of any change |
| Tests | 11 E2E spec files find elements by labels that contain „Blüte“; visual baselines show the sprites | Update with the texts and sprites |
| Rules | AGENTS.md and `docs/design/visual-guidelines.md` name the panda (south view with eyes), the blossom (one size everywhere), the bonsai (in a pot) | Option A: the blossom rules apply to the shoot. Option B: the rules become rules per theme. |

Two properties make both options safe for learners' data:

- **Level texts are not semantics.** Title, description, hints, story and test-world names do not count for `levelSemantics` (ADR-055, ADR-106). Changing them keeps every revision and every completed level.
- **Exception:** state names of a given start program belong to the semantics. L57 „Ergänze: Zurück zur Blüte“ (Complete: back to the blossom) starts with the states „Zum Bonsai“ (to the bonsai) and „Zurück zur Blüte“ (back to the blossom). Renaming the second state raises the revision of L57; learners who solved it see „Neue Version verfügbar“ (new version available). Alternative: keep the state name, or exclude state names of locked parts from the semantics in a separate ADR.

## 2. Option A: stay in the garden, replace the blossoms

### 2.1 The collectible

| Candidate | For | Against |
|---|---|---|
| **Bambussprosse (bamboo shoot), recommended** | Fits the panda: it eats bamboo, so collecting has a reason (hunger, supplies). Feminine with plural „-n“ like „Blüte“: „die/eine/keine Blüte“ becomes „die/eine/keine Bambussprosse“, so most sentences keep their grammar. A golden shoot as the second kind feels rare and valuable. | Long word; labels use the short form „Bambus“. Placing a shoot is „pflanzen“ (plant), a new verb. |
| Münze (coin) | Feminine, short, attractive to the target group | Does not belong in a garden; why does a panda carry coins without an inventory? |
| Kastanie (chestnut) or Eichel (acorn) | Feminine, garden-like | Hardly more attractive than blossoms |
| Edelstein (gem) | Attractive | Masculine: every sentence needs rewriting; a step towards option B anyway |

Kara used clover leaves (README, acknowledgements); a natural object is in the spirit of the original.

### 2.2 New labels

| Key | Today | Option A |
|---|---|---|
| `action.pickBlossom` | „Blüte aufheben“ (pick up blossom) | „Bambus ernten“ (harvest bamboo) |
| `action.placeBlossom` | „Blüte ablegen“ (put down blossom) | „Bambus pflanzen“ (plant bamboo) |
| `sensor.onBlossom` | „Auf Blüte“ (on blossom) | „Auf Bambus“ (on bamboo) |
| `sensor.blossomKind` | „Blüte?“ (blossom?) | „Bambus?“ (bamboo?) |
| `condition.pink` / `condition.white` | „rosa“ / „weiß“ (pink / white) | „grün“ / „golden“ (green / golden) |
| `condition.none` with „Bambus?“ | „keine“ (none) | „keiner“ (none, masculine), because the label says „Bambus“ |

The short label „Bambus“ and the prose noun „Bambussprosse“ must be introduced together once („Bambus“ = „Bambussprosse“). The tester session should check whether children understand both, or whether „Sprosse“ alone reads better.

### 2.3 Work

1. **Sprites:** two new sprites (green and golden shoot) with the blossom metrics (`widthOfCell` 0.38, square box); the visual guidelines' blossom rules apply unchanged. The acceptor beds („Beet“) keep working: bamboo grows in beds too.
2. **Texts:** one editing pass, sentence by sentence as in PD-038, not a blind search-and-replace:
   - about 420 mentions of „Blüte“ in UI texts, glossary, lessons, retell texts and levels;
   - 32 mentions of „rosa“ need adjective endings, because „rosa“ never inflects and „grün“/„golden“ do;
   - verbs: „pflücken“ (pick) becomes „ernten“ (harvest);
   - stories become a little less sweet, such as „Ich bringe dem Bonsai eine Blüte als Geschenk“ (I bring the bonsai a blossom as a gift) becoming „Ich habe Hunger – die Sprosse dort hinten hole ich mir“ (I'm hungry – I'll fetch that shoot over there). `requirements.md` rules out scores, leaderboards and artificial rewards, so the tone changes and the game mechanics do not.
3. **Level titles** with „Blüte“ (about 20) get new titles; level ids stay („L17-bluetenreihe“ is an id, not text). L57: see section 1.
4. **Tests:** E2E selectors with the old labels, the visual baselines with blossoms, and i18n tests that name labels.
5. **Docs:** a PD (the collectible and its labels), the glossary, `user-guide.md`, `release-notes.md`, the visual guidelines, AGENTS.md („A blossom always has the same … size“ becomes the collectible).

Effort: about 2–3 agent days for texts, tests and docs; the two sprites are small. The risk is low, because no code path changes.

## 3. Option B: exchangeable themes

### 3.1 What a theme is

A theme is a package with:

- **sprites** for the figure (3 views × 6 poses), the collectible in two kinds, the pushable and the fixed obstacle, with the same metrics and the same rules (one collectible size everywhere, figure in four directions, a face in the south view);
- **a palette** for ground, grid, edge and trail;
- **a word table** with every form the texts need (section 3.2);
- **narrative texts** of its own: level titles, stories, the figure's speech bubbles, the narrative parts of lessons;
- optionally a subtitle. The app name stays: „Pandomat“ (PD-043) does not name the garden, so it fits every theme.

The garden is the default theme. The engine, files and progress do not know about themes: a program written in the garden runs unchanged on Mars, and a shared project file looks the same in either theme.

### 3.2 Texts and German grammar

A word cannot simply be swapped in German: „Heb **die** Blüte auf“ becomes „Heb **den** Kristall auf“, and „eine weiße Blüte“ becomes „ein blauer Kristall“. So texts are handled at two levels:

1. **Factual texts with placeholders** (UI, hints, guide steps, diagnostics, glossary definitions). The word table lists the needed forms in full; there is no grammar generator. Guide steps and hints refer to labels instead of quoting them, as they already refer to state names with `{state0}`.

   | Placeholder | Garden | Garden with bamboo | Mars |
   |---|---|---|---|
   | `{figure:nom.def}` | der Panda | der Panda | der Rover |
   | `{item:acc.def}` | die Blüte | die Bambussprosse | den Kristall |
   | `{item:nom.indef}` | eine Blüte | eine Bambussprosse | ein Kristall |
   | `{item.white:nom.indef}` | eine weiße Blüte | eine goldene Bambussprosse | ein blauer Kristall |
   | `{items}` | Blüten | Bambussprossen | Kristalle |
   | `{pushable:acc.def}` | den Bonsai | den Bonsai | die Kiste |
   | `{world}` | Garten | Garten | Krater |
   | `{action.pickBlossom}` | „Blüte aufheben“ | „Bambus ernten“ | „Kristall aufheben“ |

   Example: „Heb {item:acc.def} auf und schiebe {pushable:acc.def} weiter.“ gives „Heb die Blüte auf und schiebe den Bonsai weiter.“ or „Heb den Kristall auf und schiebe die Kiste weiter.“ Where a sentence cannot be written with forms alone (the pronoun after the noun: „… bleibt sie liegen“ / „… bleibt er liegen“), the text gets a pronoun form as well (`{item:pron.nom}`) or one version per theme.

2. **Narrative texts per theme.** A robot speaks differently from a panda; placeholders would sound wooden. About 63 stories, 53 titles and the narrative parts of the lessons are written per theme. A missing text falls back to the garden text, so a theme can be shown before its last story is written.

Own levels keep the text their authors wrote. The level editor can offer the placeholders later.

### 3.3 Choosing a theme

- „Thema“ (theme) in „Einstellungen und Hilfe“ (settings and help), stored as a profile preference (`src/platform/preferences.ts`, PD-014), so children who share a computer can each choose; the default is the garden.
- The change applies at once and is reversible. It does not touch progress, programs or files.
- Not in v1: a teacher lock for one theme per class, themes as importable files.

### 3.4 A first second theme: robot on Mars

| Role | Garden | Mars |
|---|---|---|
| Figure | Panda | Rover robot („der Rover“) |
| Collectible, two kinds | blossom pink/white | crystal red/blue („Kristall“) |
| Pushable obstacle | bonsai in a pot | cargo crate („Frachtkiste“, short „Kiste“) |
| Fixed obstacle | rock | boulder („Felsen“, red stone) |
| Playing field | „Garten“, „Testgarten“ | „Krater“, „Testkrater“ |
| Acceptor row | „Beet“ (bed) | „Lager“ (store) |
| Motive | the panda tends its garden | the rover collects energy crystals for the base |

A robot keeps the deterministic, rule-following character of the figure plausible: it does exactly what its program says. Alternatives such as a pirate collecting coins on an island are possible later; one theme is enough to build and test the layer.

### 3.5 Stages

| Stage | Content | Visible? |
|---|---|---|
| 1. Layer | Theme type; sprite catalogue and palette per theme; word table; factual texts rewritten with placeholders; guide steps and hints refer to labels; a guard test (next section). The garden is the only theme. | No; the app looks as it does today |
| 2. Second theme | Sprites incl. poses, palette, word table, narrative texts; the setting | Yes |
| 3. More themes | Content only | Yes |

Stage 1 is useful on its own: guide steps and hints that quote labels literally break silently whenever a label changes, and tester feedback has changed labels before (PD-038).

### 3.6 Checks

- **Guard test:** no theme word in a factual text outside a placeholder. A list of theme words per theme feeds it, so a new text cannot bring the garden back into the Mars theme.
- **Completeness:** every theme fills every form of the word table and every sprite id; the check works like the existing i18n completeness test.
- **Visual baselines** per theme for the figure in four directions, all objects and the pick/place animation.
- **Layout:** longer labels („Kristall aufheben“) in the table, the graph (labels are measured since ADR-107) and on phones; a short E2E run in the second theme.
- **Rules:** a PD for themes; AGENTS.md and the visual guidelines say „figure“ and „collectible“ with the garden as the example; an ADR for the theme layer (module boundaries per ADR-019: `core` and `simulation` stay theme-free; the theme lives in `render`, `i18n`/`content` and `ui`).

Effort: stage 1 about 4–6 agent days, mainly the text pass and the guard test; stage 2 about 4–6 agent days for texts and tests plus drawing 15 figure sprites and 4 objects.

## 4. A, B or both

- **A only:** cheapest; right if the panda is fine for the target group.
- **B only:** right if the garden itself is the problem; stage 1 can start before the theme is chosen.
- **A, later B:** A's new texts are then rewritten once more with placeholders in stage 1. The extra work is small, because stage 1 has to touch these texts anyway.

## 5. Mock-ups for a tester session

The pictures in [`theme-options/`](theme-options/) were made from the real app in a throwaway copy: the draft sprites of [`theme-options/draft-sprites/`](theme-options/draft-sprites/) replaced the blossom, panda, bonsai and rock files, a few labels and the texts of L19 and L42 were rewritten, and the Mars palette replaced the world colours. They are not part of the app.

- [`comparison.png`](theme-options/comparison.png): the worlds of L42 „Nur die weißen“ (only the white ones; top) and L19 „Bis zur Blüte schieben“ (push up to the blossom; bottom) today, in option A and in option B.
- [`a-table.png`](theme-options/a-table.png) and [`b-table.png`](theme-options/b-table.png): L42 with a first rule in the table, labels of option A and B.
- [`a-task.png`](theme-options/a-task.png) and [`b-task.png`](theme-options/b-task.png): L19 with task text and story of option A and B.

![Today, option A and option B side by side](theme-options/comparison.png)

Limits of the mock-ups: the robot has only its idle pose (walking, bending and the happy pose are copies), the shoots and crystals are first drafts at the blossom size, and only two levels have rewritten texts; other screens still say „Blüte“ or „Panda“ where the grammar did not allow a plain swap.

Suggested questions for children of the target group (without explaining the options first):

1. Which of the three would you rather play? Why?
2. What is the panda (the robot) collecting? Would you want to collect that?
3. Option A: is „Bambus ernten“ clear? „Sprosse“ or „Bambus“?
4. Does the robot fit „programming“ better than the panda, or is it the same to you?

## 6. Open questions for the project owner

1. Which option, after the tester session?
2. Option A: „Bambussprosse“/„Bambus“, or another collectible from section 2.1?
3. L57: accept a new revision (re-solve) or keep the state name „Zurück zur Blüte“?
4. Option B: Mars rover as the first theme? (The name question is settled: „Pandomat“ fits every theme, PD-043.)
