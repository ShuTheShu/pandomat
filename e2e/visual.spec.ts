// Visual regression (docs/testing/visual-regression.md, cases 1, 2, 4, 5, 6) plus semantic size checks.
// Pixel baselines are platform-specific; they are generated for chromium only.
import { expect, test } from '@playwright/test'
import { appendAction, openWorldEditor } from './support'

const LAB_CASES = [
  'panda-north',
  'panda-east',
  'panda-south',
  'panda-west',
  'objects',
  'shapes',
  'blossom-contexts',
  'torus-edges',
  'world-8',
  'world-12',
  'world-20',
  'bed-empty',
  'bed-bamboo-gap',
] as const

/** Garden styles other than the default (PD-068): every shape, or the most decoration. */
const garden = (style: object) => `&garden=${encodeURIComponent(JSON.stringify(style))}`
const LAB_QUERY: Partial<Record<string, string>> = { shapes: garden({ rocks: 4, bonsais: 4 }) }

type LabWindow = Window & { pandaRenderLab?: { scene: (SceneSprite & { alpha: number })[] } }

interface SceneSprite {
  sprite: string
  layer: string
  width: number
  height: number
  ghost: boolean
}

test.describe('render lab', { tag: '@pixels' }, () => {
  test.beforeEach(() => {
    test.skip(
      test.info().project.name !== 'chromium-desktop',
      'pixel baselines exist for chromium-desktop only',
    )
  })

  for (const name of LAB_CASES) {
    test(`renders ${name}`, async ({ page }) => {
      await page.goto(`/render-lab.html?case=${name}${LAB_QUERY[name] ?? ''}`)
      await expect(page.locator('#lab[data-ready="true"]')).toHaveCount(1, { timeout: 30_000 })
      // Sprites are small parts of these scenes: a fixed pixel budget instead of the global 1 %
      // ratio, so a changed sprite (e.g. a new panda pose) cannot slip through (M6).
      await expect(page.locator('#lab')).toHaveScreenshot(`${name}.png`, { maxDiffPixels: 60 })
    })
  }

  // „Garten“ (PD-068): the most decoration, scattered and turned, in the most varied garden.
  test('renders world-12 in the most varied garden style', async ({ page }) => {
    await page.goto(`/render-lab.html?case=world-12${garden({ rocks: 4, bonsais: 4, decor: 5 })}`)
    await expect(page.locator('#lab[data-ready="true"]')).toHaveCount(1, { timeout: 30_000 })
    await expect(page.locator('#lab')).toHaveScreenshot('world-12-garden-max.png', { maxDiffPixels: 60 })
  })

  // Finished, but the goal was missed (PD-056): the sad pose and the rain cloud, also from behind.
  for (const direction of ['south', 'north'] as const) {
    test(`renders the sad panda facing ${direction}`, async ({ page }) => {
      await page.goto(`/render-lab.html?case=panda-${direction}&emote=sad`)
      await expect(page.locator('#lab[data-ready="true"]')).toHaveCount(1, { timeout: 30_000 })
      await expect(page.locator('#lab')).toHaveScreenshot(`panda-sad-${direction}.png`, { maxDiffPixels: 60 })
    })
  }

  // „Dein Panda“ (PD-042): every outfit in all four directions.
  for (const outfit of [
    'ninja',
    'karate',
    'girl',
    'ballerina',
    'farmer',
    'knight',
    'football',
    'longhair',
  ] as const) {
    for (const direction of ['north', 'east', 'south', 'west'] as const) {
      test(`renders the ${outfit} outfit facing ${direction}`, async ({ page }) => {
        await page.goto(`/render-lab.html?case=panda-${direction}&outfit=${outfit}`)
        await expect(page.locator('#lab[data-ready="true"]')).toHaveCount(1, { timeout: 30_000 })
        await expect(page.locator('#lab')).toHaveScreenshot(`${outfit}-panda-${direction}.png`, {
          maxDiffPixels: 60,
        })
      })
    }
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

  test('all four panda directions are drawn at the same size, in every outfit', async ({ page }) => {
    const sizes: string[] = []
    for (const outfit of [
      'classic',
      'ninja',
      'karate',
      'girl',
      'ballerina',
      'farmer',
      'knight',
      'football',
      'longhair',
    ])
      for (const direction of ['north', 'east', 'south', 'west']) {
        await page.goto(`/render-lab.html?case=panda-${direction}&outfit=${outfit}`)
        await expect(page.locator('#lab[data-ready="true"]')).toHaveCount(1, { timeout: 30_000 })
        const scene = await page.evaluate(() => (window as LabWindow).pandaRenderLab?.scene ?? [])
        const panda = scene.find((s) => s.layer === 'panda' && !s.ghost)
        sizes.push(`${panda?.width.toFixed(3)}x${panda?.height.toFixed(3)}`)
      }
    expect(new Set(sizes).size).toBe(1)
  })
})

test.describe('animation frames (case 3)', { tag: '@pixels' }, () => {
  test.beforeEach(() => {
    test.skip(
      test.info().project.name !== 'chromium-desktop',
      'pixel baselines exist for chromium-desktop only',
    )
  })

  for (const name of ['anim-pick', 'anim-place', 'anim-move-wrap', 'anim-push'] as const) {
    test(`renders ${name} halfway`, async ({ page }) => {
      await page.goto(`/render-lab.html?anim=${name}&k=0.5`)
      await expect(page.locator('#lab[data-ready="true"]')).toHaveCount(1, { timeout: 30_000 })
      await expect(page.locator('#lab')).toHaveScreenshot(`${name}.png`, { maxDiffPixels: 60 })
    })
  }

  test('picking and placing keep the blossom size and differ visibly in direction', async ({ page }) => {
    const sample = async (name: string, k: number) => {
      await page.goto(`/render-lab.html?anim=${name}&k=${String(k)}`)
      await expect(page.locator('#lab[data-ready="true"]')).toHaveCount(1, { timeout: 30_000 })
      const scene = await page.evaluate(() => (window as LabWindow).pandaRenderLab?.scene ?? [])
      const blossom = scene.find((s) => s.sprite === 'blossom' && !s.ghost)
      if (blossom === undefined) throw new Error(`no blossom in ${name}`)
      return blossom
    }
    const pickStart = await sample('anim-pick', 0.2)
    const pickEnd = await sample('anim-pick', 0.8)
    const placeStart = await sample('anim-place', 0.2)
    const placeEnd = await sample('anim-place', 0.8)
    expect(new Set([pickStart, pickEnd, placeStart, placeEnd].map((b) => b.width.toFixed(3))).size).toBe(1)
    // Picking fades out, placing fades in.
    expect(pickStart.alpha).toBeGreaterThan(pickEnd.alpha)
    expect(placeStart.alpha).toBeLessThan(placeEnd.alpha)
  })
})

test.describe('program editor screenshots (cases 7 and 8)', { tag: '@pixels' }, () => {
  test.beforeEach(() => {
    test.skip(
      test.info().project.name !== 'chromium-desktop',
      'pixel baselines exist for chromium-desktop only',
    )
  })

  test('graph with three states, self loop, start, stop and the last rule highlighted', async ({ page }) => {
    await page.goto('/#/sandbox/table')
    // Every state has its rules from the start, and they stop (PD-046).
    await page.getByRole('checkbox', { name: 'Felsen vorne' }).check()
    await appendAction(page, 2, 'Zustand 1', 'move')
    await page.getByLabel('Folgezustand für Regel 2 in „Zustand 1“').selectOption({ label: 'Zustand 1' })
    await page.getByRole('button', { name: 'Zustand hinzufügen' }).click()
    await page.getByRole('button', { name: 'Zustand hinzufügen' }).click()
    await page.getByLabel('Folgezustand für Regel 1 in „Zustand 1“').selectOption({ label: 'Zustand 2' })
    await page.getByLabel('Folgezustand für Regel 1 in „Zustand 2“').selectOption({ label: 'Zustand 3' })
    await appendAction(page, 1, 'Zustand 2', 'turnLeft')
    await expect(page.getByLabel('Folgezustand für Regel 1 in „Zustand 3“')).toHaveValue('STOP')
    await page.getByRole('button', { name: 'Einzelschritt' }).click()
    await page.getByRole('link', { name: 'Graph', exact: true }).click()
    const graph = page.locator('.program-graph')
    await expect(graph.locator('.graph-node')).toHaveCount(4)
    await expect(graph.locator('.edge-label.is-last')).toHaveCount(1)
    // The first view keeps a readable zoom from the start state (PD-061); the picture shows all.
    await page.getByRole('button', { name: 'Ganzes Diagramm zeigen' }).click()
    await page.mouse.move(0, 0)
    await expect(graph).toHaveScreenshot('graph-three-states.png')
  })

  test('table with zero, one and five selected sensors', async ({ page }) => {
    await page.goto('/#/sandbox/table')
    // Every state has its rules from the start (PD-046): one sensor brings two rules.
    await page.getByRole('button', { name: 'Zustand hinzufügen' }).click()
    await page.getByRole('checkbox', { name: 'Auf Bambus' }).nth(1).check()
    await page.getByRole('button', { name: 'Zustand hinzufügen' }).click()
    const sensors = ['Felsen vorne', 'Felsen links', 'Felsen rechts', 'Bonsai vorne', 'Auf Bambus']
    for (const sensor of sensors) {
      await page
        .getByRole('group', { name: 'Aktive Sensoren von „Zustand 3“' })
        .getByRole('checkbox', { name: sensor })
        .check()
    }
    // Five sensors mean 32 rules; „egal“ everywhere in rule 1 merges them into one again.
    for (const sensor of sensors)
      await page.getByLabel(`${sensor} für Regel 1 in „Zustand 3“`).selectOption('any')
    await expect(page.getByLabel('Felsen vorne für Regel 2 in „Zustand 3“')).toHaveCount(0)
    await expect(
      page.getByRole('table', { name: 'Regeln von „Zustand 3“' }).getByRole('columnheader'),
    ).toHaveCount(8) // rule, five sensors, actions, next state; no delete column any more (PD-046)
    await page.mouse.move(0, 0)
    // The whole table in one picture: on screen the program column scrolls by itself next to the
    // world and the debugger dock sticks to the bottom (ADR-038); both would cut the capture.
    await page.addStyleTag({
      content:
        '.sandbox-wide .sandbox-program { position: static; max-height: none; overflow: visible }' +
        ' .debugger.is-dock { position: static }',
    })
    await expect(page.locator('.transition-table')).toHaveScreenshot('table-0-1-5-sensors.png')
  })

  test('a given automaton with jumps as a graph: dashed arrows labelled „—“ (PD-079)', async ({ page }) => {
    await page.goto('/#/learn/L84-entweder-oder-ohne-spruenge/task')
    const given = page.getByRole('region', { name: 'Gegebener Automat' })
    await given.getByRole('button', { name: 'Graph' }).click()
    const graph = given.locator('.program-graph')
    await expect(graph.locator('.graph-node')).toHaveCount(4)
    await given.getByRole('button', { name: 'Ganzes Diagramm zeigen' }).click()
    await page.mouse.move(0, 0)
    await expect(graph).toHaveScreenshot('graph-given-jumps.png')
  })

  test('a written pattern: tiles with place numbers, the lit places and the palette (PD-081)', async ({
    page,
  }) => {
    await page.goto('/#/learn/L94-endet-mit-luecke-bambus-als-muster/task')
    await page.getByRole('textbox', { name: /Dein Muster/ }).focus()
    for (const key of ['(', 'B', '|', 'L', ')', '*', 'L', 'B']) await page.keyboard.press(key)
    // After „Lücke“ the two places it may have been light up.
    await page.getByRole('button', { name: 'Einzelschritt' }).click()
    await expect(page.getByText('Leuchtet: Stelle 2, Stelle 3')).toBeVisible()
    await page.mouse.move(0, 0)
    await expect(page.locator('.pattern-editor')).toHaveScreenshot('pattern-lit.png')
  })
})

test.describe('world editor screenshots', { tag: '@pixels' }, () => {
  test('20 × 20 world is shown completely and stays readable', async ({ page }, info) => {
    test.skip(
      !['chromium-desktop', 'chromium-tablet-portrait', 'chromium-phone'].includes(info.project.name),
      'editor baselines for desktop, tablet and phone in chromium',
    )
    await openWorldEditor(page)
    await page.getByRole('button', { name: 'Neuer Garten …' }).click()
    const dialog = page.getByRole('dialog', { name: 'Neuer Garten' })
    await dialog.getByLabel('Breite').fill('20')
    await dialog.getByLabel('Höhe').fill('20')
    await dialog.getByRole('button', { name: 'Übernehmen' }).click()
    await expect(page.getByRole('region', { name: 'Objekte im Garten' })).toContainText('Größe: 20 × 20')
    const canvas = page.getByRole('application')
    await canvas.scrollIntoViewIfNeeded()
    await expect(canvas).toHaveScreenshot('editor-20x20.png')
  })
})

test.describe('learning path and reactions (ADR-035)', { tag: '@pixels' }, () => {
  test.beforeEach(() => {
    test.skip(
      test.info().project.name !== 'chromium-desktop',
      'pixel baselines exist for chromium-desktop only',
    )
  })

  test('the first chapter of the path map', async ({ page }) => {
    await page.goto('/#/learn')
    const chapter = page.locator('.path-chapter').first()
    // The suggested station pulses; freeze animations for a stable picture.
    await expect(chapter).toHaveScreenshot('path-chapter-1.png', { animations: 'disabled' })
  })

  test('paw trail and the bump reaction in a direct-control level', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/#/learn/L12-um-die-ecke/task')
    const controls = page.getByRole('group', { name: 'Panda steuern' })
    // Around the corner and back up into the rock: the trail shows the way, the bump the error.
    for (const action of [
      'Vorwärts',
      'Rechts drehen',
      'Vorwärts',
      'Vorwärts',
      'Links drehen',
      'Vorwärts',
      'Links drehen',
      'Vorwärts',
      'Vorwärts',
    ])
      await controls.getByRole('button', { name: action, exact: true }).click()
    await expect(controls.getByRole('alert')).toContainText('Felsen im Weg')
    await expect(page.locator('.level-stage').getByRole('application')).toHaveScreenshot(
      'trail-and-bump.png',
      {
        maxDiffPixels: 60,
      },
    )
  })
})
