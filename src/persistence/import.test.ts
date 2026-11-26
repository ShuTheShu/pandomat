import { describe, expect, it } from 'vitest'
import { canonicalJson, canonicalLevel } from '../core/canonical'
import { codesOf } from '../core/diagnostics'
import { LIMITS } from '../core/limits'
import type { Automaton, Level } from '../core/types'
import { createWorld } from '../core/world-commands'
import { BUILTIN_LEVELS } from '../content/levels'
import type { BackupDocument, ProjectDocument } from './documents'
import { fileName, packDocument, serializeDocument, slug, worldFile } from './export'
import { checkFileSize, jsonDepth, readDocument, readValue } from './import'
import { MIGRATIONS } from './migrations'

const L01 = BUILTIN_LEVELS[0]!

const walker: Automaton = {
  startStateId: 's1',
  states: [{ id: 's1', name: 'Zustand 1', selectedSensors: ['rockFront'] }],
  transitions: [
    { id: 't1', from: 's1', to: 'STOP', conditions: { rockFront: true }, actions: [] },
    { id: 't2', from: 's1', to: 's1', conditions: { rockFront: false }, actions: ['move'] },
  ],
}

const project: ProjectDocument = {
  format: 'panda-garden-project',
  schemaVersion: 1,
  id: 'project-1',
  title: 'Mein Projekt',
  world: createWorld(8, 8),
  automaton: walker,
  editor: { graph: { nodes: { s1: { x: 10, y: 20 } } } },
}

const codes = (result: ReturnType<typeof readDocument>) => (result.ok ? [] : codesOf(result.diagnostics))

describe('readDocument – malicious and broken files (security-and-recovery.md)', () => {
  it('rejects files above the size limit before parsing', () => {
    expect(checkFileSize(LIMITS.importFileMaxBytes + 1, ['level'])?.code).toBe('FILE_TOO_LARGE')
    expect(checkFileSize(LIMITS.importFileMaxBytes + 1, ['backup'])).toBeUndefined()
    expect(checkFileSize(LIMITS.backupFileMaxBytes + 1, ['backup'])?.code).toBe('FILE_TOO_LARGE')
    // Not even valid JSON: the size check comes first.
    expect(
      codes(readDocument('{', { byteLength: LIMITS.importFileMaxBytes + 1, expected: ['level'] })),
    ).toEqual(['FILE_TOO_LARGE'])
  })

  it('applies the 5 MiB limit to non-backups even when backups were also accepted', () => {
    const text = serializeDocument({ kind: 'level', document: L01 })
    expect(codes(readDocument(text, { byteLength: LIMITS.importFileMaxBytes + 1 }))).toEqual([
      'FILE_TOO_LARGE',
    ])
  })

  it('rejects deep nesting before JSON.parse and ignores brackets inside strings', () => {
    expect(jsonDepth('{"a":[[1]],"b":"[[[[{{{{"}')).toBe(3)
    expect(jsonDepth('{"a":"\\"[[[["}')).toBe(1)
    const deep = `${'['.repeat(LIMITS.jsonMaxDepth + 1)}${']'.repeat(LIMITS.jsonMaxDepth + 1)}`
    expect(codes(readDocument(deep))).toEqual(['JSON_TOO_DEEP'])
    // A 100 000-level nesting would overflow naive recursive parsers; it is rejected by scanning.
    expect(codes(readDocument('['.repeat(100_000)))).toEqual(['JSON_TOO_DEEP'])
  })

  it('rejects invalid JSON, unknown formats and unexpected kinds', () => {
    expect(codes(readDocument('{"format": '))).toEqual(['INVALID_JSON'])
    expect(codes(readDocument('[]'))).toEqual(['UNKNOWN_FORMAT'])
    expect(codes(readDocument('{"format":"kara-world"}'))).toEqual(['UNKNOWN_FORMAT'])
    const level = serializeDocument({ kind: 'level', document: L01 })
    expect(codes(readDocument(level, { expected: ['project'] }))).toEqual(['UNKNOWN_FORMAT'])
  })

  it('rejects newer schema versions and reports schema violations with a JSON pointer', () => {
    expect(codes(readDocument(JSON.stringify({ ...L01, schemaVersion: 2 })))).toEqual([
      'UNSUPPORTED_SCHEMA_VERSION',
    ])
    const bad = readDocument(JSON.stringify({ ...L01, testCases: [{ ...L01.testCases[0], maxSteps: 0 }] }))
    expect(bad.ok).toBe(false)
    if (!bad.ok) {
      expect(bad.diagnostics[0]?.code).toBe('SCHEMA_VIOLATION')
      expect(bad.diagnostics[0]?.params.path).toBe('/testCases/0/maxSteps')
    }
    expect(codes(readDocument(JSON.stringify({ ...L01, script: 'alert(1)' })))).toEqual(['SCHEMA_VIOLATION'])
  })

  it('rejects ids that are names of Object.prototype (they once blanked the level lists)', () => {
    for (const id of ['constructor', 'toString', 'valueOf', 'hasOwnProperty']) {
      expect(codes(readDocument(JSON.stringify({ ...L01, id }))), id).toEqual(['SCHEMA_VIOLATION'])
      expect(readValue({ ...L01, id }, { mode: 'stored' }).ok, id).toBe(false)
    }
  })

  it('keeps script-like texts as plain data (rendering is text-only)', () => {
    const tricky = { ...L01, metadata: { ...L01.metadata, title: '<img src=x onerror=alert(1)>' } }
    const result = readDocument(JSON.stringify(tricky))
    expect(result.ok && result.kind === 'level' && result.document.metadata.title).toBe(
      '<img src=x onerror=alert(1)>',
    )
  })

  it('rejects semantically invalid exchange files but accepts drafts in stored data', () => {
    const outOfBounds: Level = {
      ...L01,
      testCases: L01.testCases.map((tc) => ({
        ...tc,
        successCriteria: { all: [{ type: 'haltedNormally' }, { type: 'pandaAt', x: 19, y: 19 }] },
      })),
    }
    expect(codes(readDocument(JSON.stringify(outOfBounds)))).toContain('CRITERION_OUT_OF_BOUNDS')
    expect(readValue(outOfBounds, { mode: 'stored' }).ok).toBe(true)

    const overlapping: Automaton = {
      ...walker,
      transitions: [
        ...walker.transitions,
        { id: 't3', from: 's1', to: 'STOP', conditions: { rockFront: true }, actions: [] },
      ],
    }
    expect(readValue({ ...project, automaton: overlapping }).ok).toBe(true)
    const dangling: Automaton = { ...walker, transitions: [{ ...walker.transitions[0]!, to: 'nowhere' }] }
    expect(codes(readDocument(JSON.stringify({ ...project, automaton: dangling })))).toEqual([
      'TRANSITION_TO_UNKNOWN',
    ])

    const badWorld = { ...createWorld(5, 5), rocks: [{ x: 2, y: 2 }] } // rock on the panda
    expect(
      codes(readDocument(serializeDocument({ kind: 'world', document: worldFile(badWorld) }))),
    ).toContain('OVERLAP_PANDA_ROCK')
  })

  it('runs migrations step by step before schema validation', () => {
    const registry = {
      ...MIGRATIONS,
      world: { 0: (doc: unknown) => ({ ...(doc as object), schemaVersion: 1 }) },
    }
    const old = JSON.stringify({ format: 'panda-garden-world', schemaVersion: 0, world: createWorld(4, 4) })
    expect(readDocument(old, { migrations: registry }).ok).toBe(true)
    expect(codes(readDocument(old))).toEqual(['SCHEMA_VIOLATION'])
  })
})

describe('export and import round trip (acceptance criterion 8, EDIT-05, PROG-08)', () => {
  it('every built-in level survives export and import semantically identical', () => {
    for (const level of BUILTIN_LEVELS) {
      const text = serializeDocument({ kind: 'level', document: level })
      const result = readDocument(text, { expected: ['level'] })
      expect(result.ok).toBe(true)
      if (result.ok)
        expect(canonicalJson(canonicalLevel(result.document as Level))).toBe(
          canonicalJson(canonicalLevel(level)),
        )
    }
  })

  it('exports canonically sorted, indented JSON independent of input order', () => {
    const a = {
      ...createWorld(6, 6),
      rocks: [
        { x: 4, y: 1 },
        { x: 1, y: 1 },
      ],
    }
    const b = { ...a, rocks: [...a.rocks].reverse() }
    const text = serializeDocument({ kind: 'world', document: worldFile(a, 'Garten') })
    expect(text).toBe(serializeDocument({ kind: 'world', document: worldFile(b, 'Garten') }))
    expect(text).toContain('\n  "format": "panda-garden-world"')
  })

  it('round-trips projects, packs and backups; packs contain no progress', () => {
    const projectText = serializeDocument({ kind: 'project', document: project })
    const p = readDocument(projectText, { expected: ['project'] })
    expect(p.ok && p.kind === 'project' && p.document.editor?.graph?.nodes?.s1).toEqual({ x: 10, y: 20 })

    const pack = packDocument('pack-1', 'Mein Paket', BUILTIN_LEVELS.slice(0, 3))
    const packText = serializeDocument({ kind: 'pack', document: pack })
    expect(readDocument(packText, { expected: ['pack'] }).ok).toBe(true)
    expect(packText).not.toMatch(/"progress"|"status"|"completed"/)

    const backup: BackupDocument = {
      format: 'panda-garden-backup',
      schemaVersion: 1,
      createdAt: '2026-11-25T10:00:00.000Z',
      projects: [project],
      customLevels: [{ ...L01, id: 'custom-1' }],
      referenceSolutions: [{ levelId: 'custom-1', automaton: walker }],
      progress: [
        { levelId: L01.id, levelRevision: 1, status: 'completed', completedAt: '2026-11-25T10:00:00.000Z' },
      ],
    }
    const restored = readDocument(serializeDocument({ kind: 'backup', document: backup }), {
      expected: ['backup'],
    })
    expect(
      restored.ok && restored.kind === 'backup' && restored.document.referenceSolutions?.[0]?.levelId,
    ).toBe('custom-1')
    expect(codes(readDocument(JSON.stringify({ ...backup, createdAt: 'gestern' })))).toEqual([
      'SCHEMA_VIOLATION',
    ])
  })

  it('builds ASCII file names with the type suffix', () => {
    expect(slug('Blüte zum Bonsai bringen!')).toBe('bluete-zum-bonsai-bringen')
    expect(slug('Façade – Größe')).toBe('facade-groesse')
    expect(slug('🐼🐼')).toBe('panda-garden')
    expect(fileName('Vor dem Felsen', 'level')).toBe('vor-dem-felsen.pglevel.json')
    expect(fileName('Sicherung', 'backup')).toBe('sicherung.pgbackup.json')
  })
})
