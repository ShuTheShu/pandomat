// File use cases for the UI (ADR-019: ui reaches persistence and platform only through state):
// reading an imported file with all checks, exporting documents, earlier versions.
import type { Diagnostic } from '../core/diagnostics'
import type { Level, World } from '../core/types'
import type { StoredVersion, VersionedKind } from '../persistence/database'
import type { AnyDocument, DocumentKind, PackDocument, ProjectDocument } from '../persistence/documents'
import { fileName, packDocument, serializeDocument, worldFile } from '../persistence/export'
import { checkFileSize, readDocument, type ValidationMode } from '../persistence/import'
import { saveTextFile } from '../platform/files'
import { repository, storageController } from './hooks'

export type { AnyDocument, DocumentKind, ProjectDocument, StoredVersion, ValidationMode, VersionedKind }

export type FileReadResult =
  | { readonly ok: true; readonly document: AnyDocument }
  | { readonly ok: false; readonly diagnostics: readonly Diagnostic[] }

/** The size is checked before the file is read; then the full import check (persistence/import). */
export async function readImportFile(
  file: { readonly size: number; text(): Promise<string> },
  expected: readonly DocumentKind[],
  mode?: ValidationMode,
): Promise<FileReadResult> {
  const tooLarge = checkFileSize(file.size, expected)
  if (tooLarge !== undefined) return { ok: false, diagnostics: [tooLarge] }
  const result = readDocument(await file.text(), {
    expected,
    byteLength: file.size,
    ...(mode === undefined ? {} : { mode }),
  })
  if (!result.ok) return result
  return { ok: true, document: { kind: result.kind, document: result.document } as AnyDocument }
}

/** Saves pending changes first so the file matches what the user sees, then offers the download. */
export async function exportDocument(doc: AnyDocument, title: string): Promise<void> {
  await storageController().flush()
  saveTextFile(fileName(title, doc.kind), serializeDocument(doc))
}

export function saveRawJson(name: string, value: unknown): void {
  saveTextFile(name, `${JSON.stringify(value, null, 2)}\n`)
}

export const worldDocument = (world: World, title?: string): AnyDocument => ({
  kind: 'world',
  document: worldFile(world, title),
})

export const packOf = (id: string, title: string, levels: readonly Level[]): PackDocument =>
  packDocument(id, title, levels)

/** Stored versions, newest first; empty when nothing is stored locally. */
export async function loadVersions(kind: VersionedKind, id: string): Promise<StoredVersion[] | undefined> {
  const repo = repository()
  if (repo === undefined) return undefined
  await storageController().flush()
  return repo.versions(kind, id)
}

export async function clearQuarantine(): Promise<void> {
  await repository()?.clearQuarantine()
  storageController().store.setState({ quarantine: [] })
}

export const canKeepVersions = (): boolean => repository() !== undefined
