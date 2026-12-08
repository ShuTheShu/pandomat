// Translations of the shipped content (ADR-128). The German JSON files stay the single source; a
// translation is an overlay that maps the path of every display text to its translation and to a
// short hash of the German text it was made from, so a changed German text shows up as stale.
// Pure and without imports: tools/i18n-content.mjs runs this file directly with Node.

/** One translated text and the hash of the German source it translates. */
export interface OverlayEntry {
  readonly text: string
  readonly source: string
}

/** Path ("levels/L01-…/metadata/title") → translation. */
export type ContentOverlay = Readonly<Record<string, OverlayEntry>>

// Keys whose string values (or arrays of strings) are display text. Ids, sensor and action names,
// tags and everything the engine reads are never in this list.
const TEXT_KEYS = new Set([
  'title',
  'intro',
  'lead',
  'heading',
  'paragraphs',
  'more',
  'text',
  'term',
  'name',
  'names',
  'description',
  'story',
  'hints',
  'languageNotation',
])

/** FNV-1a, 32 bit, as 8 hex digits: enough to notice that a German text changed. */
export function sourceHash(text: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(16).padStart(8, '0')
}

type Json = string | number | boolean | null | readonly Json[] | { readonly [key: string]: Json }

function isObject(v: unknown): v is Readonly<Record<string, Json>> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/** Path segment of an array element: its `id`, `levelId` or index. */
function segment(item: unknown, index: number): string {
  if (isObject(item)) {
    if (typeof item.id === 'string') return item.id
    if (typeof item.levelId === 'string') return item.levelId
  }
  return String(index)
}

function isText(key: string, parent: Readonly<Record<string, Json>>, path: readonly string[]): boolean {
  if (TEXT_KEYS.has(key)) return true
  // Every value of the retell map (task-retell.json) is a sentence.
  if (path[0] === 'retell') return true
  // The renaming figure shows an old and a new state name (lessons.json, ADR-049); elsewhere `from`
  // and `to` are state ids.
  if ((key === 'from' || key === 'to') && parent.kind === 'renameState') return true
  // The small example of „Das kannst du jetzt“ (learn-path.json, PD-090); lessons have other examples.
  return key === 'example' && path.at(-1) === 'recap'
}

/** Every display text of a content file: path → German text, in document order. */
export function contentTexts(data: unknown): Map<string, string> {
  const out = new Map<string, string>()
  const visit = (node: unknown, path: string[], text: boolean): void => {
    if (typeof node === 'string') {
      if (!text) return
      const key = path.join('/')
      // Two texts on one path would share one translation: a content error, never silently merged.
      if (out.has(key)) throw new Error(`Duplicate content path: ${key}`)
      out.set(key, node)
      return
    }
    if (Array.isArray(node)) {
      node.forEach((item, i) => {
        visit(item, [...path, segment(item, i)], text)
      })
      return
    }
    if (isObject(node))
      for (const [key, value] of Object.entries(node)) visit(value, [...path, key], isText(key, node, path))
  }
  visit(data, [], false)
  return out
}

/**
 * A deep copy of `data` with every text the overlay translates. Texts without a translation stay
 * German; a stale translation (German changed since) is still used, because it is closer than
 * nothing – `tools/i18n-content.mjs` and the tests report it.
 */
export function localizeContent<T>(data: T, overlay: ContentOverlay | undefined): T {
  if (overlay === undefined) return data
  const visit = (node: unknown, path: string[], text: boolean): unknown => {
    if (typeof node === 'string') return text ? (overlay[path.join('/')]?.text ?? node) : node
    if (Array.isArray(node)) return node.map((item, i) => visit(item, [...path, segment(item, i)], text))
    if (isObject(node)) {
      const copy: Record<string, unknown> = {}
      for (const [key, value] of Object.entries(node))
        copy[key] = visit(value, [...path, key], isText(key, node, path))
      return copy
    }
    return node
  }
  return visit(data, [], false) as T
}

export interface OverlayReport {
  readonly missing: readonly string[]
  readonly stale: readonly string[]
  readonly extra: readonly string[]
}

/** What an overlay lacks, which entries were made from an older German text, and leftovers. */
export function checkOverlay(data: unknown, overlay: ContentOverlay): OverlayReport {
  const texts = contentTexts(data)
  const missing: string[] = []
  const stale: string[] = []
  for (const [path, german] of texts) {
    const entry = overlay[path]
    if (entry === undefined) missing.push(path)
    else if (entry.source !== sourceHash(german)) stale.push(path)
  }
  const extra = Object.keys(overlay).filter((path) => !texts.has(path))
  return { missing, stale, extra }
}
