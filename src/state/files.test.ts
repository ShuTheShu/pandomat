// File use cases (ADR-025, ADR-018): the import reads a file only after its size passed, an export
// saves pending changes first, earlier versions and the quarantine come from the profile database.
import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { error } from '../core/diagnostics'
import { createWorld } from '../core/world-commands'
import { LIMITS } from '../core/limits'
import { openRepository, VERSION_INTERVAL_MS, type Repository } from '../persistence/database'
import { emptyProgram, projectDocument } from './projects'

interface Download {
  readonly name: string
  readonly text: Promise<string>
  /** Save status at the moment the browser starts the download. */
  readonly status: string
}

let downloads: Download[]
let clock: number

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory()
  downloads = []
  clock = Date.parse('2026-11-29T10:00:00.000Z')
})
afterEach(() => {
  vi.restoreAllMocks()
})

/** Fresh app-wide stores (hooks.ts holds them for the app's lifetime), optionally on a database. */
async function freshApp(mode: 'memory' | 'writable') {
  vi.resetModules()
  const hooks = await import('./hooks')
  const files = await import('./files')
  let repository: Repository | undefined
  if (mode === 'writable') {
    const opened = await openRepository({ now: () => new Date(clock).toISOString() })
    if (opened.mode !== 'writable') throw new Error(opened.mode)
    repository = opened.repository
    hooks.initializeAppState({ mode: 'writable', data: opened.data, repository })
  }
  // The browser boundary of a download: the Blob and the click on the temporary link.
  const blobs = new Map<string, Blob>()
  vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
    const url = `blob:test/${String(blobs.size + 1)}`
    blobs.set(url, blob as Blob)
    return url
  })
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    const blob = blobs.get(this.href)
    downloads.push({
      name: this.download,
      text: blob === undefined ? Promise.reject(new Error('no blob')) : blob.text(),
      status: hooks.storageController().store.getState().status,
    })
  })
  return { hooks, files, repository }
}

const file = (text: string) => ({
  size: new TextEncoder().encode(text).length,
  text: () => Promise.resolve(text),
})

describe('readImportFile', () => {
  it('refuses a file above the size limit without reading it (PD-007)', async () => {
    const { files } = await freshApp('memory')
    const text = vi.fn(() => Promise.resolve('{}'))
    const result = await files.readImportFile({ size: LIMITS.importFileMaxBytes + 1, text }, ['world'])
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.diagnostics.map((d) => d.code)).toEqual(['FILE_TOO_LARGE'])
    expect(text).not.toHaveBeenCalled()
  })

  it('returns the checked document of a valid file', async () => {
    const { files } = await freshApp('memory')
    const doc = files.worldDocument(createWorld(5, 4), 'Kleiner Garten')
    const result = await files.readImportFile(file(JSON.stringify(doc.document)), ['world', 'level'])
    expect(result).toEqual({ ok: true, document: doc })
  })

  it('reports why a broken file or a file of another kind cannot be read', async () => {
    const { files } = await freshApp('memory')
    const broken = await files.readImportFile(file('{"format":'), ['world'])
    expect(broken.ok ? [] : broken.diagnostics.map((d) => d.code)).toEqual(['INVALID_JSON'])
    const world = JSON.stringify(files.worldDocument(createWorld(3, 3)).document)
    const wrongKind = await files.readImportFile(file(world), ['level'])
    expect(wrongKind.ok).toBe(false)
  })

  it('checks a level fully as an exchange file and only its worlds as a stored record', async () => {
    const { hooks, files } = await freshApp('memory')
    const id = hooks.levelLibrary().getState().createCustom()
    const level = hooks
      .levelLibrary()
      .getState()
      .custom.find((l) => l.id === id)
    if (level === undefined) throw new Error('level missing')
    // A draft whose main world is not required yet: no valid level file, but a valid stored record.
    const draft = { ...level, testCases: level.testCases.map((tc) => ({ ...tc, required: false })) }
    const text = JSON.stringify(draft)
    const exchange = await files.readImportFile(file(text), ['level'])
    expect(exchange.ok ? [] : exchange.diagnostics.map((d) => d.code)).toEqual([
      'MAIN_TEST_CASE_NOT_REQUIRED',
    ])
    const stored = await files.readImportFile(file(text), ['level'], 'stored')
    expect(stored.ok && stored.document.kind).toBe('level')
  })
})

describe('exports', () => {
  it('saves pending changes before the download, so the file matches what is shown', async () => {
    const { hooks, files, repository } = await freshApp('writable')
    hooks
      .projectLibrary()
      .getState()
      .upsert(
        projectDocument({
          id: 'project-a',
          title: 'Mein Garten',
          program: emptyProgram(),
          world: createWorld(4, 4),
        }),
      )
    expect(hooks.storageController().store.getState().status).toBe('pending')
    const project = hooks.projectLibrary().getState().projects['project-a']
    if (project === undefined) throw new Error('project missing')
    await files.exportDocument({ kind: 'project', document: project }, 'Mein Gärtchen')
    expect(downloads.map((d) => [d.name, d.status])).toEqual([['mein-gaertchen.pmproject.json', 'saved']])
    expect((await repository?.load())?.projects.map((p) => p.id)).toEqual(['project-a'])
    // The file reads back as the same project.
    const back = await files.readImportFile(file(await (downloads[0]?.text ?? '')), ['project'])
    expect(back.ok && back.document.document).toEqual(project)
    repository?.close()
  })

  it('exports a level pack that reads back with its levels', async () => {
    const { hooks, files } = await freshApp('memory')
    const level = hooks.levelLibrary().getState().builtIn[0]
    if (level === undefined) throw new Error('no level')
    const pack = files.packOf('pack-1', 'Meine Sammlung', [level])
    await files.exportDocument({ kind: 'pack', document: pack }, pack.title)
    expect(downloads.map((d) => d.name)).toEqual(['meine-sammlung.pmpack.json'])
    const back = await files.readImportFile(file(await (downloads[0]?.text ?? '')), ['pack'])
    expect(back.ok && back.document).toEqual({ kind: 'pack', document: pack })
  })

  it('saves raw JSON indented, with a final newline', async () => {
    const { files } = await freshApp('memory')
    files.saveRawJson('diagnose.json', { codes: [error('INVALID_JSON', { kind: 'file' }).code] })
    expect(downloads.map((d) => d.name)).toEqual(['diagnose.json'])
    expect(await downloads[0]?.text).toBe('{\n  "codes": [\n    "INVALID_JSON"\n  ]\n}\n')
  })
})

describe('earlier versions and quarantine', () => {
  it('keeps no versions without a database', async () => {
    const { files } = await freshApp('memory')
    expect(files.canKeepVersions()).toBe(false)
    expect(await files.loadVersions('project', 'project-a')).toBeUndefined()
  })

  it('lists the stored versions newest first, including the change not yet saved', async () => {
    const { hooks, files, repository } = await freshApp('writable')
    expect(files.canKeepVersions()).toBe(true)
    const projects = () => hooks.projectLibrary().getState()
    projects().upsert(
      projectDocument({
        id: 'project-a',
        title: 'Erster',
        program: emptyProgram(),
        world: createWorld(4, 4),
      }),
    )
    await hooks.storageController().flush()
    clock += VERSION_INTERVAL_MS
    projects().rename('project-a', 'Zweiter')
    const versions = await files.loadVersions('project', 'project-a')
    expect(versions?.map((v) => (v.document as { title: string }).title)).toEqual(['Zweiter', 'Erster'])
    repository?.close()
  })

  it('empties the quarantine in the database and in the header', async () => {
    const first = await openRepository()
    if (first.mode !== 'writable') throw new Error(first.mode)
    await first.repository.quarantine('levels', { id: 'kaputt' }, [error('INVALID_JSON', { kind: 'file' })])
    first.repository.close()
    const { hooks, files, repository } = await freshApp('writable')
    expect(hooks.storageController().store.getState().quarantine).toHaveLength(1)
    await files.clearQuarantine()
    expect(hooks.storageController().store.getState().quarantine).toEqual([])
    expect((await repository?.load())?.quarantine).toEqual([])
    repository?.close()
  })

  it('empties the shown quarantine also without a database', async () => {
    const { hooks, files } = await freshApp('memory')
    const entry = { store: 'levels', value: {}, diagnostics: [], quarantinedAt: '2026-11-29T10:00:00.000Z' }
    hooks.storageController().store.setState({ quarantine: [entry] })
    await files.clearQuarantine()
    expect(hooks.storageController().store.getState().quarantine).toEqual([])
  })
})
