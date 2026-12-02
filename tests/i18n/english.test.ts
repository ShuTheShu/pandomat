// The English locale is complete and consistent (PD-066, ADR-128).
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { checkOverlay, contentTexts, type ContentOverlay } from '../../src/content/localize'
import { CONTENT_FILES, type ContentFile } from '../../src/content/overlays'
import { allMessageKeys } from '../../src/i18n'
import de from '../../src/i18n/locales/de.json'
import en from '../../src/i18n/locales/en.json'

const SOURCES: Readonly<Record<ContentFile, string>> = {
  levels: 'src/content/levels/builtin-levels.json',
  lessons: 'src/content/lessons.json',
  glossary: 'src/content/glossary.json',
  'learn-path': 'src/content/learn-path.json',
  'task-retell': 'src/content/task-retell.json',
}
const readJson = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'))
const overlay = (file: ContentFile) => readJson(`src/content/locales/en/${file}.json`) as ContentOverlay

function flat(node: unknown, prefix = '', out: Record<string, string> = {}): Record<string, string> {
  if (typeof node === 'string') out[prefix] = node
  else if (typeof node === 'object' && node !== null)
    for (const [k, v] of Object.entries(node)) flat(v, prefix ? `${prefix}.${k}` : k, out)
  return out
}
const DE = flat(de)
const EN = flat(en)
const placeholders = (text: string): string =>
  [...text.matchAll(/\{\w+\}/g)]
    .map((m) => m[0])
    .sort()
    .join(',')

/** Every German text with its English counterpart: messages and content. */
function textPairs(): { where: string; german: string; english: string }[] {
  const pairs = Object.keys(DE).map((key) => ({ where: key, german: DE[key] ?? '', english: EN[key] ?? '' }))
  for (const file of CONTENT_FILES) {
    const translations = overlay(file)
    for (const [path, german] of contentTexts(readJson(SOURCES[file])))
      pairs.push({ where: `${file}:${path}`, german, english: translations[path]?.text ?? '' })
  }
  return pairs
}

describe('English locale (PD-066, ADR-128)', () => {
  it('en.json has exactly the keys of de.json', () => {
    expect(allMessageKeys(en)).toEqual(allMessageKeys(de))
  })

  it('every English message keeps the placeholders of its German message', () => {
    const differing = Object.keys(DE).filter(
      (key) => placeholders(DE[key] ?? '') !== placeholders(EN[key] ?? ''),
    )
    expect(differing).toEqual([])
  })

  it.each(CONTENT_FILES)(
    'the translation of %s is complete and made from the current German text',
    (file) => {
      expect(checkOverlay(readJson(SOURCES[file]), overlay(file))).toEqual({
        missing: [],
        stale: [],
        extra: [],
      })
    },
  )

  it('no English text uses German quotation marks', () => {
    expect(
      textPairs()
        .filter((p) => p.english.includes('„'))
        .map((p) => p.where),
    ).toEqual([])
  })

  it('a quoted interface label is quoted with its English label in the English text', () => {
    // German label → its English labels (a few German words have two translations by context).
    const labels = new Map<string, Set<string>>()
    for (const [key, german] of Object.entries(DE)) {
      if (german.length > 45 || german.includes('{') || /[.!?]$/.test(german)) continue
      const english = labels.get(german) ?? new Set<string>()
      english.add(EN[key] ?? '')
      labels.set(german, english)
    }
    const norm = (s: string) => s.toLowerCase().replace(/’/g, "'")
    const mismatches: string[] = []
    for (const { where, german, english } of textPairs())
      for (const match of german.matchAll(/„([^“]+)“/g)) {
        const options = labels.get(match[1] ?? '')
        if (options === undefined) continue
        const found = [...options].some((label) =>
          [`“${label}”`, `‘${label}’`].some((quoted) => norm(english).includes(norm(quoted))),
        )
        if (!found) mismatches.push(`${where}: „${match[1] ?? ''}“ → “${[...options].join('” / “')}”`)
      }
    expect(mismatches).toEqual([])
  })
})
