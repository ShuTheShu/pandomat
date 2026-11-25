// Writing exchange files (ADR-020, ADR-025): canonically sorted, readable indentation, file names
// `<slug>.<typ>.json`. Exported files never contain learning progress except in backups (PROG-08).
import { canonicalAutomaton, canonicalJson, canonicalLevel, canonicalWorld } from '../core/canonical'
import type { Level } from '../core/types'
import {
  FILE_SUFFIXES,
  type AnyDocument,
  type BackupDocument,
  type PackDocument,
  type ProjectDocument,
  type WorldFile,
} from './documents'

const canonicalProject = (p: ProjectDocument): ProjectDocument => ({
  ...p,
  automaton: canonicalAutomaton(p.automaton),
  ...(p.world === undefined ? {} : { world: canonicalWorld(p.world) }),
})

function canonicalDocument(doc: AnyDocument): unknown {
  switch (doc.kind) {
    case 'world':
      return { ...doc.document, world: canonicalWorld(doc.document.world) } satisfies WorldFile
    case 'level':
      return canonicalLevel(doc.document)
    case 'project':
      return canonicalProject(doc.document)
    case 'pack':
      return { ...doc.document, levels: doc.document.levels.map(canonicalLevel) } satisfies PackDocument
    case 'backup':
      return {
        ...doc.document,
        projects: doc.document.projects.map(canonicalProject),
        customLevels: doc.document.customLevels.map(canonicalLevel),
        ...(doc.document.referenceSolutions === undefined
          ? {}
          : {
              referenceSolutions: doc.document.referenceSolutions.map((r) => ({
                ...r,
                automaton: canonicalAutomaton(r.automaton),
              })),
            }),
      } satisfies BackupDocument
  }
}

/** Canonical content with two-space indentation; the hash does not depend on the indentation. */
export function serializeDocument(doc: AnyDocument): string {
  return `${JSON.stringify(JSON.parse(canonicalJson(canonicalDocument(doc))), null, 2)}\n`
}

const TRANSLITERATION: Readonly<Record<string, string>> = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' }

/** ASCII, lower case, words joined by `-` (ADR-025); falls back to `panda-garden`. */
export function slug(title: string): string {
  const ascii = title
    .toLowerCase()
    .replace(/[äöüß]/g, (c) => TRANSLITERATION[c] ?? c)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '')
  return ascii === '' ? 'panda-garden' : ascii
}

export function fileName(title: string, kind: AnyDocument['kind']): string {
  return `${slug(title)}${FILE_SUFFIXES[kind]}`
}

export function worldFile(world: WorldFile['world'], title?: string): WorldFile {
  return { format: 'panda-garden-world', schemaVersion: 1, ...(title === undefined ? {} : { title }), world }
}

export function packDocument(id: string, title: string, levels: readonly Level[]): PackDocument {
  return { format: 'panda-garden-pack', schemaVersion: 1, id, title, levels }
}
