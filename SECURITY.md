# Security policy

Pandomat is a static web app without a backend: no accounts, no server-side data, no network requests after loading. Everything a learner creates stays in the browser on the device ([`docs/security-and-recovery.md`](docs/security-and-recovery.md)).

## Reporting a vulnerability

Please report security problems **privately** through GitHub: *Security* tab → *Report a vulnerability* ([private vulnerability reporting](https://docs.github.com/en/code-security/security-advisories/guidance-on-reporting-and-writing-information-about-vulnerabilities/privately-reporting-a-security-vulnerability)). Do not open a public issue for them.

Helpful are: the affected version (shown in „Einstellungen und Hilfe“ (settings and help)), the browser, the steps or a file that triggers the problem (for example a level, pack or backup to import), and what an attacker could achieve.

## Scope

- The web app and its import of files (levels, packs, backups, gardens) – imported JSON is untrusted input and validated against schemas and limits.
- The Content Security Policy of the build and the hosting guidance in [`docs/development/deployment.md`](docs/development/deployment.md).
- The local starters in the download package (`tools/release/`).

There is only one supported version: the latest release.
