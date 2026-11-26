# ADR-095: Identifiers never name members of `Object.prototype`

**Status:** Accepted (2026-11-26; coding agent, after the repository review; extends PD-007 and ADR-021)  
**Applies to:** Panda Garden v1

## Context
Stores keep documents in plain objects keyed by id. A level imported with the id `constructor` matched the id pattern; lookups such as `references[levelId]` then returned an inherited function, rendering threw, and „Lernen“ and „Level erstellen“ stayed blank on every start. The level could not be deleted, because the delete button sat on the broken page.

## Decision
- The shared id pattern excludes the names of `Object.prototype` members: `constructor`, `hasOwnProperty`, `isPrototypeOf`, `propertyIsEnumerable`, `toLocaleString`, `toString`, `valueOf` (names starting with `_` were already excluded). The same pattern is used by the schema (`common-v1 $defs.id`), `ID_PATTERN` in `src/core/limits.ts`, the navigation and the Python check.
- Such files are rejected on import (`SCHEMA_VIOLATION`); records already stored fail validation on load and go to the quarantine, so an affected installation recovers.
- The reference lookup also reads own keys only (`Object.hasOwn`).

## Alternatives
- **Use `Map` or prototype-free objects in every store:** more robust, but a larger change across stores and persistence; kept as an option if more id-keyed records appear.

## Consequences
None for valid files: built-in ids are slugs, custom ids carry a UUID.

## Evidence
`tests/spec/limits-consistency.test.ts` (every `Object.prototype` name is rejected), `src/persistence/import.test.ts`.

## History
- 2026-11-26: recorded.
