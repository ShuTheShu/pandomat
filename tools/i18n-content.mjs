// Keeps the translations of the shipped content in step with the German source (ADR-128).
//
//   node tools/i18n-content.mjs                         check every locale; exit 1 if anything is
//                                                       missing, stale or left over
//   node tools/i18n-content.mjs template <dir> [en]     write <dir>/<file>.json: path → German text
//                                                       of every missing or stale entry
//   node tools/i18n-content.mjs apply <dir> [en]        merge <dir>/<file>.json (path → translation)
//                                                       into src/content/locales/<locale>/
//
// The overlay stores each translation with the hash of the German text it was made from, so a
// later change of the German text marks the translation as stale.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { checkOverlay, contentTexts, sourceHash } from '../src/content/localize.ts'

const FILES = {
  levels: 'src/content/levels/builtin-levels.json',
  lessons: 'src/content/lessons.json',
  glossary: 'src/content/glossary.json',
  'learn-path': 'src/content/learn-path.json',
  'task-retell': 'src/content/task-retell.json',
}
const TRANSLATED = ['en']

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'))
const overlayPath = (locale, file) => join('src/content/locales', locale, `${file}.json`)
const loadOverlay = (locale, file) =>
  existsSync(overlayPath(locale, file)) ? readJson(overlayPath(locale, file)) : {}

function check() {
  let problems = 0
  for (const locale of TRANSLATED)
    for (const [file, source] of Object.entries(FILES)) {
      const report = checkOverlay(readJson(source), loadOverlay(locale, file))
      for (const kind of ['missing', 'stale', 'extra'])
        for (const path of report[kind]) {
          problems++
          console.log(`${locale}/${file}: ${kind} ${path}`)
        }
    }
  console.log(problems === 0 ? 'Content translations complete.' : `${problems} problem(s).`)
  return problems === 0 ? 0 : 1
}

function template(dir, locale) {
  mkdirSync(dir, { recursive: true })
  for (const [file, source] of Object.entries(FILES)) {
    const texts = contentTexts(readJson(source))
    const report = checkOverlay(readJson(source), loadOverlay(locale, file))
    const todo = Object.fromEntries([...report.missing, ...report.stale].map((p) => [p, texts.get(p)]))
    writeFileSync(join(dir, `${file}.json`), JSON.stringify(todo, null, 2) + '\n')
    console.log(`${file}: ${Object.keys(todo).length} text(s) to translate`)
  }
}

function apply(dir, locale) {
  for (const [file, source] of Object.entries(FILES)) {
    const input = join(dir, `${file}.json`)
    if (!existsSync(input)) continue
    const texts = contentTexts(readJson(source))
    const translated = readJson(input)
    const overlay = loadOverlay(locale, file)
    for (const [path, text] of Object.entries(translated)) {
      if (!texts.has(path)) throw new Error(`${file}: unknown path ${path}`)
      if (typeof text !== 'string' || text.trim() === '')
        throw new Error(`${file}: empty translation for ${path}`)
      overlay[path] = { text, source: sourceHash(texts.get(path)) }
    }
    // Document order, without entries whose German text is gone.
    const ordered = Object.fromEntries(
      [...texts.keys()].filter((p) => p in overlay).map((p) => [p, overlay[p]]),
    )
    mkdirSync(join('src/content/locales', locale), { recursive: true })
    writeFileSync(overlayPath(locale, file), JSON.stringify(ordered, null, 2) + '\n')
    console.log(`${file}: ${Object.keys(translated).length} applied, ${Object.keys(ordered).length} in total`)
  }
}

const [command = 'check', dir, locale = 'en'] = process.argv.slice(2)
if (command === 'check') process.exit(check())
else if (command === 'template' && dir) template(dir, locale)
else if (command === 'apply' && dir) apply(dir, locale)
else {
  console.error('usage: node tools/i18n-content.mjs [check | template <dir> [locale] | apply <dir> [locale]]')
  process.exit(2)
}
