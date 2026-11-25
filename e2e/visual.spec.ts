// Visual regression (docs/testing/visual-regression.md, cases 1, 2, 4, 5, 6) plus semantic size checks.
// Pixel baselines are platform-specific; they are generated for chromium only.
import { expect, test } from '@playwright/test'
import { openWorldEditor } from './support'

const LAB_CASES = [
  'panda-north',
  'panda-east',
  'panda-south',
  'panda-west',
  'objects',
  'blossom-contexts',
  'torus-edges',
  'world-8',
  'world-12',
  'world-20',
] as const

type LabWindow = Window & { pandaRenderLab?: { scene: SceneSprite[] } }

interface SceneSprite {
  sprite: string
  layer: string
  width: number
  height: number
  ghost: boolean
}

test.describe('render lab', () => {
  test.beforeEach(() => {
    test.skip(
      test.info().project.name !== 'chromium-desktop',
      'pixel baselines exist for chromium-desktop only',
    )
  })

  for (const name of LAB_CASES) {
    test(`renders ${name}`, async ({ page }) => {
      await page.goto(`/render-lab.html?case=${name}`)
      await expect(page.locator('#lab[data-ready="true"]')).toHaveCount(1, { timeout: 30_000 })
      await expect(page.locator('#lab')).toHaveScreenshot(`${name}.png`)
    })
  }

  test('blossoms keep one rendered size alone, under the panda and under a bonsai', async ({ page }) => {
    await page.goto('/render-lab.html?case=blossom-contexts')
    await expect(page.locator('#lab[data-ready="true"]')).toHaveCount(1, { timeout: 30_000 })
    const scene = await page.evaluate(() => (window as LabWindow).pandaRenderLab?.scene ?? [])
    const blossoms = scene.filter((s) => s.sprite === 'blossom' && !s.ghost)
    expect(blossoms.map((b) => b.layer).sort()).toEqual(['blossoms', 'overlay', 'overlay'])
    expect(new Set(blossoms.map((b) => `${b.width.toFixed(3)}x${b.height.toFixed(3)}`)).size).toBe(1)
    const pandas = scene.filter((s) => s.layer === 'panda' && !s.ghost)
    expect(pandas).toHaveLength(1)
    expect(blossoms[0]!.width).toBeLessThan(pandas[0]!.width / 1.5)
  })

  test('all four panda directions are drawn at the same size', async ({ page }) => {
    const sizes: string[] = []
    for (const direction of ['north', 'east', 'south', 'west']) {
      await page.goto(`/render-lab.html?case=panda-${direction}`)
      await expect(page.locator('#lab[data-ready="true"]')).toHaveCount(1, { timeout: 30_000 })
      const scene = await page.evaluate(() => (window as LabWindow).pandaRenderLab?.scene ?? [])
      const panda = scene.find((s) => s.layer === 'panda' && !s.ghost)
      sizes.push(`${panda?.width.toFixed(3)}x${panda?.height.toFixed(3)}`)
    }
    expect(new Set(sizes).size).toBe(1)
  })
})

test.describe('world editor screenshots', () => {
  test('20 × 20 world is shown completely and stays readable', async ({ page }, info) => {
    test.skip(
      !['chromium-desktop', 'chromium-tablet-portrait', 'chromium-phone'].includes(info.project.name),
      'editor baselines for desktop, tablet and phone in chromium',
    )
    await openWorldEditor(page)
    await page.getByRole('button', { name: 'Neue Welt …' }).click()
    const dialog = page.getByRole('dialog', { name: 'Neue Welt' })
    await dialog.getByLabel('Breite').fill('20')
    await dialog.getByLabel('Höhe').fill('20')
    await dialog.getByRole('button', { name: 'Übernehmen' }).click()
    await expect(page.getByRole('region', { name: 'Objekte in der Welt' })).toContainText('Größe: 20 × 20')
    const canvas = page.getByRole('application')
    await canvas.scrollIntoViewIfNeeded()
    await expect(canvas).toHaveScreenshot('editor-20x20.png')
  })
})
