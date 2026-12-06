import AxeBuilder from '@axe-core/playwright'
import { expect, type Locator, type Page } from '@playwright/test'

/**
 * PD-010: serious and critical WCAG 2.2 AA violations found by axe, as readable lines.
 *
 * Not in Firefox (owner decision 26.11.2026): axe crashed the content process of Playwright's
 * Firefox build again and again, on more and more pages. The same pages are checked by axe in
 * Chromium (four viewports) and WebKit; Firefox still runs every functional check.
 */
export async function axeViolations(page: Page, label = ''): Promise<string[]> {
  if (page.context().browser()?.browserType().name() === 'firefox') return []
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  return results.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map(
      (v) =>
        `${label}${label === '' ? '' : ': '}${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`,
    )
}

/**
 * Scrolls so that no control of the page overlaps a control of the fixed debugger dock. axe's
 * target-size rule counts a control that a dock button half covers as too small, so the verdict
 * would depend on where the page happens to be scrolled and on the fonts of the machine (CI on Linux
 * fails where Windows passes). Users scroll, and `scroll-padding-bottom` keeps focus clear of the dock.
 */
export async function clearDockEdge(page: Page): Promise<void> {
  await page.evaluate(() => {
    const dock = document.querySelector('.debugger.is-dock')
    if (dock === null) return
    const controls = 'button, select, input, summary, a[href]'
    const overlap = (a: DOMRect, b: DOMRect): boolean =>
      a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
    // How far the page must move up so that every page control that touches a dock control ends above it.
    const needed = (): number => {
      const inDock = [...dock.querySelectorAll(controls)].map((e) => e.getBoundingClientRect())
      let most = 0
      for (const e of document.querySelectorAll(controls)) {
        if (dock.contains(e)) continue
        const r = e.getBoundingClientRect()
        if (r.height === 0) continue
        for (const d of inDock) if (overlap(r, d)) most = Math.max(most, r.bottom - d.top)
      }
      return most
    }
    for (let i = 0; i < 12; i++) {
      const by = needed()
      if (by === 0) return
      window.scrollBy(0, Math.ceil(by) + 1)
    }
  })
}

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
  return page.getByRole('region', { name: 'Objekte im Garten' })
}

/** The editable world section of the sandbox. */
export function worldSection(page: Page): Locator {
  return page.getByRole('region', { name: 'Garten gestalten' })
}

/** "Super, geschafft!" opens when a built-in level is completed (ADR-045); "Hier bleiben" closes it. */
export async function stayAfterCompletion(page: Page): Promise<void> {
  const dialog = page.getByRole('dialog', { name: 'Super, geschafft!' })
  await dialog.getByRole('button', { name: 'Hier bleiben' }).click()
  await expect(dialog).toBeHidden()
}

const ACTION_LABELS = {
  move: 'Vorwärts',
  turnLeft: 'Links drehen',
  turnRight: 'Rechts drehen',
  pickBlossom: 'Bambus ernten',
  placeBlossom: 'Bambus pflanzen',
} as const

export type ActionName = keyof typeof ACTION_LABELS

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** The tile of action `n` of a rule (PD-050); with `action`, only if it shows that action. */
export function actionTile(
  scope: Page | Locator,
  rule: number,
  state: string,
  n: number,
  action?: ActionName,
): Locator {
  const prefix = `Aktion ${String(n)} von Regel ${String(rule)} in „${state}“: `
  return scope.getByRole('button', {
    name: action === undefined ? new RegExp(`^${escape(prefix)}`) : `${prefix}${ACTION_LABELS[action]}`,
    exact: action !== undefined,
  })
}

/** Changes action `n` of a rule like a learner: tap the tile, „ändern“, then the new action (PD-050). */
export async function changeAction(
  scope: Page | Locator,
  rule: number,
  state: string,
  n: number,
  action: ActionName,
): Promise<void> {
  await actionTile(scope, rule, state, n).click()
  const tools = scope.getByRole('group', {
    name: new RegExp(`\\(${String(n)}\\. Aktion\\) von Regel ${String(rule)} in „${escape(state)}“$`),
  })
  await tools.getByRole('button', { name: 'ändern', exact: true }).click()
  await tools
    .getByRole('group', { name: 'Ändern in' })
    .getByRole('button', { name: ACTION_LABELS[action], exact: true })
    .click()
}

/**
 * Appends an action to a rule like a learner: „+ Aktion“ (empty rule) or „+ weitere Aktion“, then
 * the action in the row of buttons, then „Fertig“ if the row is still open (tester feedback #5:
 * the first action is added exactly like every further one). `scope` may be the details panel.
 */
export async function appendAction(
  scope: Page | Locator,
  rule: number,
  state: string,
  action: ActionName,
): Promise<void> {
  const name = `Regel ${String(rule)} in „${state}“`
  await scope
    .getByRole('button', { name: `Aktion für ${name}`, exact: true })
    .or(scope.getByRole('button', { name: `Weitere Aktion für ${name}`, exact: true }))
    .click()
  const palette = scope.getByRole('group', { name: `Aktion anhängen an ${name}`, exact: true })
  await palette.getByRole('button', { name: ACTION_LABELS[action], exact: true }).click()
  // Levels with one action per rule close the row by themselves after the first action.
  const done = palette.getByRole('button', { name: 'Fertig', exact: true })
  if (await done.isVisible()) await done.click()
}

/**
 * The text of the current guide step (PD-060): in the bubble next to its element, in the slim bar
 * when the element is not on the page, or in the open help.
 */
export function guideStep(page: Page): Locator {
  return page
    .locator(
      '.guide-pointer, .guide-bar-step .guide-text, .guide-panel .guide-text, .guide-steps .guide-text',
    )
    .first()
}

/**
 * Opens the full „Hilfe“ (help): unfolds the slim guide bar (PD-060) or presses the „Hilfe“ button;
 * an open help stays open.
 */
export async function openHelp(page: Page): Promise<void> {
  const chip = page.locator('.guide-bar .guide-chip[aria-expanded="false"]')
  // The closed help: one „Hilfe“ button; the open full help has neither.
  const help = page.locator('button.guide-button').filter({ hasText: /^Hilfe$/ })
  const open = page.locator('.help-questions')
  await expect(chip.or(help).or(open).first()).toBeVisible()
  if (await chip.isVisible()) await chip.click()
  else if (await help.isVisible()) await help.click()
  await expect(open).toBeVisible()
}

/** A link of the main navigation; on phones it waits behind the „Menü“ button (PD-059). */
export async function mainNavLink(
  page: Page,
  name: string,
  navigation = 'Hauptnavigation',
): Promise<Locator> {
  const toggle = page.locator('.nav-toggle')
  const link = page.getByRole('navigation', { name: navigation }).getByRole('link', { name, exact: true })
  // The menu closes on a press outside or a re-render around it; open it until the link shows.
  await expect(async () => {
    if ((await toggle.isVisible()) && (await toggle.getAttribute('aria-expanded')) !== 'true')
      await toggle.click()
    await expect(link).toBeVisible({ timeout: 1000 })
  }).toPass({ timeout: 10_000 })
  return link
}
