# Project license

**Status: decided on 2026-11-27 by the project owner (PD-039).** The machine-readable assignment per file is [`REUSE.toml`](../../REUSE.toml) (REUSE specification 3.3); the license texts are in [`LICENSES/`](../../LICENSES/). Copyright notices name „The Pandomat contributors“; each contributor keeps the copyright in their own contributions (PD-039, amended 2026-12-02).

| Part | License | Files |
|---|---|---|
| Source code, tests, tools, configuration | **MIT** ([`LICENSE`](../../LICENSE)) | everything not listed below |
| Learning content, documentation, game graphics | **CC BY 4.0** ([`LICENSES/CC-BY-4.0.txt`](../../LICENSES/CC-BY-4.0.txt)) | `src/content/**/*.json` (levels, learning path, lessons, learning book, glossary), `docs/**` including the reference images, the root Markdown documents, `src/assets/**` (panda, blossoms, rock, bonsai), visual test baselines |
| Project name and app icon | **reserved** ([`LICENSES/LicenseRef-Brand.txt`](../../LICENSES/LicenseRef-Brand.txt)) | the name „Pandomat“ (PD-043), `public/icons/**` |

## What this allows

- **Code:** anyone may use, change and redistribute it, also in closed or commercial products. The copyright notice and the MIT license text must stay in every copy.
- **Content and graphics:** teachers and others may copy, change and reuse levels, texts and graphics, for example on worksheets or in their own levels, also commercially, as long as they name the source (CC BY 4.0, Section 3). This makes the content Open Educational Resources (OER).
- **Name and icon:** unmodified copies and unmodified builds may be redistributed and hosted under the original name and icon, for example by a school. A **modified version** must use a different name and icon and must not appear to be the official project.

## Why this combination

The project owner's answers in the interview of 2026-11-27:

| Question | Answer | Consequence |
|---|---|---|
| May a company build a closed, commercial product from it? | Yes | permissive licenses, no copyleft |
| Must redistributors name the project? | Yes | MIT for code (the notice stays), CC BY instead of CC0 for content |
| What may teachers do with the content outside the app? | Use freely with attribution | CC BY 4.0 instead of CC BY-SA or "app only" |
| May a modified version keep the name and logo? | No | name and icon excluded from both licenses |

The game panda and the app icon look alike: the icon is rendered from `panda-south.svg`. A modified version may use the game panda in the game (CC BY 4.0), but not as its logo or icon.

## Points to know

- **The name is „Pandomat“** (PD-043). A rename changes only `LicenseRef-Brand.txt`, `REUSE.toml` (`SPDX-PackageName`) and this page; the licenses of code and content stay.
- **Trademark search** (2026-11-27; the project owner searched TMview in classes 9, 28, 41 and 42 and without a class, the coding agent assessed the hits):
  - „Pandomat“ and „Pandomatic“: three expired marks and one live Romanian mark „Pandomatik Music Great Things are coming“ (music, valid only in Romania).
  - „Pandamat“: a Turkish mark „pandamatik“ and a US mark „PandaMatte“. „Panda-mat“ and „Pando-mat“: nothing relevant.
  - A web search found a digital self-test „Pandomat“ of the Diakonie about pandemic types, far from a learning app, and no app, software or learning offer of that name.
  - Result: no mark covers Germany or the EU for learning software; the name can be used. In Germany the app title is protected as a work title (§ 5 MarkenG) once the app is published under it; a „Titelschutzanzeige“ (title protection notice) could secure that earlier.
  - Domains (DNS lookup, 2026-11-27): `pandomat.com` is parked; `pandomat.de`, `.app`, `.org`, `.net` and `.eu` had no entry and are probably free. None is registered for the project yet.
- **The name is not a registered trademark.** The reservation states the project owner's terms; without a registration it is harder to enforce. This is not legal advice.
- **AI-generated parts.** Much of the code and the graphics was written by a coding agent on behalf of the project owner, and the project owner generated the reference images with an AI tool. Whether such output is protected by copyright is legally unclear. The licenses apply to the extent that rights exist; they state the terms clearly either way.
- **Contributions** are accepted under the same licenses, confirmed with a Developer Certificate of Origin sign-off ([`CONTRIBUTING.md`](../../CONTRIBUTING.md)).
- **Dependencies** keep their own licenses and notice obligations ([`third-party-licenses.md`](third-party-licenses.md), [`THIRD_PARTY_NOTICES.md`](../../THIRD_PARTY_NOTICES.md)). All shipped dependencies are MIT, ISC, Apache-2.0 or BSD and allow this combination.
- **Kara.** The idea and the concept come from Kara, the ladybug programmed with finite automata (Raimond Reichert, ETH Zürich; [SwissEduc](https://www.swisseduc.ch/informatik/karatojava/kara/)); the acknowledgement is in the [README](../../README.md#acknowledgements-kara). No code, graphics, level data or texts were taken from Kara or KaraWeb, so the repository contains no Kara material.
