// Learning path and glossary for the UI (ADR-035). The UI does not import content directly
// (ADR-019); it reads the path, branch points and glossary terms through state.
export {
  branchesOf,
  LEARN_PATH,
  nextMainLevel,
  pathEntries,
  pathEntry,
  type Chapter,
  type PathEntry,
  type PathLevel,
} from '../content/learn-path'
export { GLOSSARY, glossaryTerm, type GlossaryTerm } from '../content/glossary'
