// Captures the screenshots of the project overview (docs/overview.md) from the production build.
//
//   pnpm build && pnpm screenshots
//
// Starts `vite preview` on its own port, restores a backup with two reference programs and some
// progress (so the views show real content, not empty editors), and writes PNGs to
// docs/media/screenshots/. The pictures are documentation, not tests: nothing is compared.
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from '@playwright/test'

const PORT = Number(process.env.SCREENSHOT_PORT ?? 4398)
const BASE = `http://localhost:${String(PORT)}`
const OUT = 'docs/media/screenshots'

const levels = JSON.parse(readFileSync('src/content/levels/builtin-levels.json', 'utf8')).levels
const solutions = JSON.parse(readFileSync('fixtures/levels/seed-reference-automata.json', 'utf8')).solutions
const path = JSON.parse(readFileSync('src/content/learn-path.json', 'utf8'))

/** A backup (format pandomat-backup v1) with the reference programs of `programIds` and progress. */
function showcaseBackup(programIds, completedCount) {
  const now = '2026-12-01T10:00:00.000Z'
  const level = (id) => levels.find((l) => l.id === id)
  const projects = programIds.map((id, n) => ({
    format: 'pandomat-project',
    schemaVersion: 1,
    id: `showcase-${String(n + 1)}`,
    title: level(id).metadata.title,
    updatedAt: now,
    level: { id, revision: level(id).revision },
    automaton: solutions.find((s) => s.levelId === id).automaton,
  }))
  const order = path.chapters.flatMap((c) => c.levels.map((l) => l.levelId)) // every path, in order
  const progress = order.slice(0, completedCount).map((id) => ({
    levelId: id,
    levelRevision: level(id)?.revision ?? 1,
    status: 'completed',
    updatedAt: now,
    completedAt: now,
  }))
  return { format: 'pandomat-backup', schemaVersion: 1, createdAt: now, projects, customLevels: [], progress }
}

async function waitForServer() {
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(BASE)).ok) return
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 200))
  }
  throw new Error(`vite preview did not answer on ${BASE}`)
}

async function restore(page, file) {
  await page.goto(`${BASE}/#/settings`)
  await page.getByLabel('Backup einlesen').setInputFiles(file)
  await page
    .getByRole('region', { name: 'Import prüfen' })
    .getByRole('button', { name: 'Importieren' })
    .click()
  await page.getByText('Import abgeschlossen:').waitFor()
}

/** Opens a level page and waits until the garden is drawn (phones show it in its own view). */
async function openLevel(page, route) {
  await page.goto(`${BASE}/#/learn/${route}`)
  await page.locator('[role="application"][data-ready="true"]').first().waitFor({ timeout: 30_000 })
}

async function step(page, times) {
  const button = page.getByRole('button', { name: 'Einzelschritt', exact: true })
  for (let i = 0; i < times; i++) {
    await button.click()
    await page.waitForTimeout(450)
  }
}

async function shoot(page, name, { top = true } = {}) {
  if (top) await page.evaluate(() => globalThis.scrollTo(0, 0))
  await page.waitForTimeout(600)
  await page.screenshot({ path: join(OUT, `${name}.png`) })
  console.log(`  ${OUT}/${name}.png`)
}

const server = spawn('pnpm', ['exec', 'vite', 'preview', '--port', String(PORT), '--strictPort'], {
  stdio: 'ignore',
  shell: true,
})
try {
  await waitForServer()
  mkdirSync(OUT, { recursive: true })
  const backup = join(tmpdir(), 'pandomat-showcase.pmbackup.json')
  writeFileSync(backup, JSON.stringify(showcaseBackup(['L31-garten-bepflanzen', 'L30-labyrinth'], 14)))

  const browser = await chromium.launch()
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'de-DE' })
  let page = await desktop.newPage()
  await restore(page, backup)

  await page.goto(`${BASE}/#/`)
  await shoot(page, 'start')

  await page.goto(`${BASE}/#/learn`)
  await page.getByRole('heading', { name: 'Pfad 1: Panda-Programme' }).waitFor()
  // The two path cards (PD-078) above the map of path 1, with its first chapter done.
  const cards = page.getByRole('group', { name: 'Lernpfad wählen' })
  await page.evaluate(() => globalThis.scrollTo(0, 0))
  await page.evaluate((y) => globalThis.scrollBy(0, y - 24), (await cards.boundingBox()).y)
  await shoot(page, 'learning-path', { top: false })

  await openLevel(page, 'L31-garten-bepflanzen/table')
  await step(page, 7)
  await shoot(page, 'table-and-debugger')

  await openLevel(page, 'L30-labyrinth/table')
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await page.getByRole('dialog', { name: 'Super, geschafft!' }).waitFor({ timeout: 60_000 })
  await shoot(page, 'level-solved')

  await page.goto(`${BASE}/#/sandbox/world`)
  await page.locator('[role="application"][data-ready="true"]').first().waitFor({ timeout: 30_000 })
  await shoot(page, 'sandbox')

  // Path 4 (PD-081): a written pattern; after „Lücke“ the two places it may have been light up.
  await openLevel(page, 'L94-endet-mit-luecke-bambus-als-muster/task')
  await page.getByRole('textbox', { name: /Dein Muster/ }).focus()
  for (const key of ['(', 'B', '|', 'L', ')', '*', 'L', 'B']) await page.keyboard.press(key)
  await step(page, 1)
  await shoot(page, 'pattern')
  await desktop.close()

  // Below 1024 px the graph is a tab of its own and gets the whole width.
  const tablet = await browser.newContext({
    viewport: { width: 1000, height: 820 },
    deviceScaleFactor: 1.5,
    locale: 'de-DE',
  })
  page = await tablet.newPage()
  await restore(page, backup)
  await page.goto(`${BASE}/#/learn/L31-garten-bepflanzen/table`)
  await page.getByRole('link', { name: 'Graph', exact: true }).click()
  await page.waitForTimeout(1500)
  await page.getByRole('button', { name: 'Ganzes Diagramm zeigen' }).click()
  await page.waitForTimeout(1000)
  await page
    .locator('.react-flow')
    .first()
    .screenshot({ path: join(OUT, 'state-diagram.png') })
  console.log(`  ${OUT}/state-diagram.png`)
  await tablet.close()

  const phone = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'de-DE',
  })
  page = await phone.newPage()
  await restore(page, backup)
  // On phones task, table, graph and debugger are tabs; the debugger shows the garden mid-run.
  await page.goto(`${BASE}/#/learn/L31-garten-bepflanzen/table`)
  await page.getByRole('link', { name: 'Debugger', exact: true }).click()
  await page.locator('[role="application"][data-ready="true"]').first().waitFor({ timeout: 30_000 })
  await step(page, 9)
  const garden = page.locator('[role="application"]').first()
  await page.evaluate((y) => globalThis.scrollBy(0, y), (await garden.boundingBox()).y - 300)
  await shoot(page, 'phone', { top: false })
  await phone.close()
  await browser.close()
} finally {
  server.kill()
  if (process.platform === 'win32' && server.pid !== undefined)
    spawn('taskkill', ['/pid', String(server.pid), '/T', '/F'], { stdio: 'ignore' })
}
