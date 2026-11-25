// Renders the PWA icons from the production panda sprite (ADR-026): PNG 192/512, a maskable 512
// with safe-zone padding and the Apple touch icon; the SVG favicon is the sprite on a round tile.
// Output: public/icons/* – committed assets (assets-manifest.json). Run: node tools/render-icons.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'public', 'icons')
mkdirSync(outDir, { recursive: true })
const panda = readFileSync(join(root, 'src', 'assets', 'sprites', 'panda-south.svg'), 'utf8')
const inner = panda
  .replace(/^[\s\S]*?<svg[^>]*>/, '')
  .replace(/<\/svg>\s*$/, '')
  .replace(/<title>[^<]*<\/title>/, '')

const SAND = '#efe4cf'
const MOSS = '#4f6b3a'

/** Square icon: sand tile (rounded unless maskable), panda scaled to `scale` of the tile. */
function iconSvg({ maskable, scale }) {
  const tile = maskable
    ? `<rect width="512" height="512" fill="${SAND}"/>`
    : `<rect x="8" y="8" width="496" height="496" rx="112" fill="${SAND}" stroke="${MOSS}" stroke-width="16"/>`
  // The sprite's viewBox is 8 4 88 96; centre it on the tile.
  const h = 512 * scale
  const w = (h * 88) / 96
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">${tile}<svg x="${(512 - w) / 2}" y="${(512 - h) / 2 + 6}" width="${w}" height="${h}" viewBox="8 4 88 96">${inner}</svg></svg>`
}

writeFileSync(join(outDir, 'favicon.svg'), `${iconSvg({ maskable: false, scale: 0.78 })}\n`)

const browser = await chromium.launch()
const page = await browser.newPage({ deviceScaleFactor: 1 })
const variants = [
  { file: 'icon-192.png', size: 192, maskable: false, scale: 0.78 },
  { file: 'icon-512.png', size: 512, maskable: false, scale: 0.78 },
  // Maskable icons keep the motif inside the central 80 % safe zone.
  { file: 'maskable-512.png', size: 512, maskable: true, scale: 0.62 },
  { file: 'apple-touch-icon.png', size: 180, maskable: true, scale: 0.72 },
]
for (const v of variants) {
  await page.setViewportSize({ width: v.size, height: v.size })
  const svg = iconSvg(v).replace(
    'width="512" height="512" viewBox',
    `width="${String(v.size)}" height="${String(v.size)}" viewBox`,
  )
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`)
  await page.screenshot({ path: join(outDir, v.file), omitBackground: !v.maskable })
}
await browser.close()
console.log(`icons: wrote favicon.svg and ${String(variants.length)} PNG files to public/icons/`)
