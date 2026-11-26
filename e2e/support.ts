import { expect, type Locator, type Page } from '@playwright/test'

/** Opens the sandbox world editor and waits until the PixiJS scene is ready. */
export async function openWorldEditor(page: Page, navigate = true): Promise<Locator> {
  if (navigate) await page.goto('/#/sandbox/world')
  const canvas = page.getByRole('application')
  await canvas.and(page.locator('[data-ready="true"]')).waitFor({ timeout: 30_000 })
  return canvas
}

/** Screen position of the centre of a world cell, from the geometry the view exposes. */
export async function cellCenter(canvas: Locator, x: number, y: number): Promise<{ x: number; y: number }> {
  await canvas.scrollIntoViewIfNeeded()
  const box = await canvas.boundingBox()
  if (box === null) throw new Error('world canvas not visible')
  const size = Number(await canvas.getAttribute('data-cell-size'))
  const ox = Number(await canvas.getAttribute('data-origin-x'))
  const oy = Number(await canvas.getAttribute('data-origin-y'))
  return { x: box.x + ox + (x + 0.5) * size, y: box.y + oy + (y + 0.5) * size }
}

export async function clickCell(page: Page, canvas: Locator, x: number, y: number): Promise<void> {
  const p = await cellCenter(canvas, x, y)
  await page.mouse.click(p.x, p.y)
}

export function objectList(page: Page): Locator {
  return page.getByRole('region', { name: 'Objekte in der Welt' })
}

/** The editable world section of the sandbox. */
export function worldSection(page: Page): Locator {
  return page.getByRole('region', { name: 'Welt gestalten' })
}

/** "Super, geschafft!" opens when a built-in level is completed (ADR-045); "Hier bleiben" closes it. */
export async function stayAfterCompletion(page: Page): Promise<void> {
  const dialog = page.getByRole('dialog', { name: 'Super, geschafft!' })
  await dialog.getByRole('button', { name: 'Hier bleiben' }).click()
  await expect(dialog).toBeHidden()
}
