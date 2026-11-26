# Binding license and provenance policy

1. **Before installation**: check the license of the specific package release as well as peer and transitive dependencies; record the source address and SPDX identifier.
2. Record runtime, development, build and Android/Maven dependencies separately. **Unknown** licenses block inclusion until clarified.
3. Provide license texts/copyright/NOTICE for distribution per license; no blind copying of complete texts into files without provenance.
4. For copyleft, NC, proprietary licenses or special conditions, document a decision beforehand; do not use React Flow Pro templates.
5. Document asset origin/author/usage rights per graphic/font/icon; no copied Kara/KaraWeb assets.
6. CI must generate a JSON/Markdown report from the real lockfile with a verifiable dependency scanner and fail on new unresolved licenses.
7. Documented exceptions with a rationale, an approving review and, if needed, an ADR; no silent CI ignore rules.
8. Before an Android store release, check further Google/F-Droid/SDK compliance separately.

The tables in `third-party-licenses.md` are preliminary checks **without a specific installed version** and must be updated as soon as there is a lockfile.
