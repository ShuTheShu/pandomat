# ADR-078: Hosting requirements without choosing a provider

**Status:** Accepted (2026-11-26; coding agent on behalf of the project owner, who released M7: „triff sinnvolle Entscheidungen“ – make sensible decisions; amended by PD-040 on 2026-11-27)  
**Applies to:** Panda Garden v1, web/PWA

## Context
M7 prepares the publication of the web version. ADR-033 leaves `frame-ancestors` and other headers to the hosting configuration. The hosting provider has not been decided.

## Decision
- `docs/development/deployment.md` sets binding requirements:
  - HTTPS;
  - CSP as an **HTTP header** including `frame-ancestors 'none'`;
  - `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`;
  - `no-cache` for `index.html`, `sw.js` and the manifest; `immutable` for hashed assets.
- *Amended by PD-040:* only HTTPS, correct MIME types and unchanged files are required. The headers and cache rules are **recommended**, and the recommended CSP header has **no `frame-ancestors 'none'`**, because other pages may embed the app. Hosts without own headers, such as GitHub Pages, are allowed.
- A test keeps the documented header value and the build's CSP equal.
- **No provider is chosen:** where to publish is a decision of the project owner. Provider-specific files (`_headers`, server configuration) are created only afterwards.

## Alternatives
- **Hosting configuration for a specific provider:** that would be a product decision that does not rest with the coding agent.

## Consequences
New files `tests/spec/deployment.test.ts` and `docs/development/deployment.md`.

## Evidence
`tests/spec/deployment.test.ts` (CSP header equals the build CSP, no `frame-ancestors 'none'`, no `unsafe-eval`).

## History
- Split from ADR-036 on 2026-11-26.
- 2026-11-27: amended by PD-040 (headers recommended instead of required; embedding allowed).
