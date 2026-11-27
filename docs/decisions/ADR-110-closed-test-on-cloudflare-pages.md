# ADR-110: A closed test on Cloudflare Pages behind Cloudflare Access, deployed by CI

**Status:** Accepted (2026-11-27; requirement and provider account by the project owner, set-up by the coding agent)  
**Applies to:** Pandomat v1

## Context
- PD-040 lets the app run on any static web server with HTTPS and left open where the owner's demo runs.
- The project owner put the code into a private GitHub repository (`ShuTheShu/pandomat`) and wants to test it first with invited testers: „Ich hätte gerne globalen Zugriff, aber veröffentlichen im engeren Sinne möchte ich das noch nicht. […] Ich will wirklich wirklich nicht meine privaten Daten ins offene Web stellen.“ (I want global access, but not publish it in the narrow sense yet; I really do not want to put my private data on the open web.)
- GitHub Pages cannot do this: on the free plan a Pages site is public and needs a public repository; access control for Pages exists only in GitHub Enterprise Cloud.

## Decision
- **Host:** Cloudflare Pages, project `pandomat` in the owner's Cloudflare account, address `https://pandomat.pages.dev/`. The build runs under it unchanged (relative paths, ADR-094).
- **Access:** Cloudflare Access protects `pandomat.pages.dev` **and** `*.pandomat.pages.dev` (every preview address). Only e-mail addresses on the owner's list get in; they log in with a one-time PIN sent by mail. Nobody else sees the app or anything about the owner. The list is kept in Cloudflare, not in the repository.
- **Order:** the project is created empty by the hand-started workflow [`cloudflare-pages-setup.yml`](../../.github/workflows/cloudflare-pages-setup.yml); Access is set up and checked from outside without a login; only then is the deploy switched on with the repository variable `DEPLOY_CLOUDFLARE` = `true`.
- **What and when:** the `deploy` job in [`web.yml`](../../.github/workflows/web.yml) uploads exactly the `dist/` that the `check` job built and tested (artifact `dist`), only on a push to `main` and only after `check`, `e2e` and `e2e-windows` passed. Pull requests never deploy.
- **Secrets:** the API token (only „Cloudflare Pages: Edit“ for the one account) is the repository secret `CLOUDFLARE_API_TOKEN`; the account id is the variable `CLOUDFLARE_ACCOUNT_ID`. No job gets write rights on the repository.
- **Installing behind the login:** the web app manifest is fetched with credentials (`useCredentials`), because Access answers a request without its cookie with the login page.

## Alternatives
- **GitHub Pages:** public, see Context. It stays the obvious host once the project goes public.
- **Netlify or Vercel with a password:** password protection only in paid plans.
- **Own web space with HTTP basic auth:** one shared password for everyone, and it needs web space that allows it.
- **A ZIP for local use:** no access from everywhere, no updates.

## Consequences
- Testers must log in again when the Access session ends (duration set in Access); offline the installed app keeps working from its cache. Updates arrive once they are logged in again.
- Storage is per origin: moving the test to another address later loses what testers stored there.
- Cloudflare learns the testers' e-mail addresses and logs requests. A closed test for invited people is not a public offering; a privacy notice and the legal notice (Impressum) are needed when the project goes public, not before.
- `useCredentials` sends cookies with the manifest request; on hosts without cookies it changes nothing.
- The CI depends on `cloudflare/wrangler-action` v4 (Apache-2.0) in the deploy job only; nothing is added to the app's dependencies.

## Evidence
- `tests/spec/deployment.test.ts` (`closed test on Cloudflare Pages (ADR-110)`): the deploy job needs all three gates, runs only on pushes to `main` with `DEPLOY_CLOUDFLARE`, uploads the tested `dist/` without building or checking out, takes the token from a secret and grants no write rights; the set-up workflow only creates the project.
- Check from outside that every hostname answers with the Access login before the first upload: see the log in [`../development/progress.md`](../development/progress.md).

## History
- Created 2026-11-27 when the project went to GitHub. A first draft deployed to GitHub Pages; the owner then asked for a closed test, so GitHub Pages was dropped before anything was deployed.
