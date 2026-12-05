// Test-only page for visual regression: renders one fixture world (?case=…) at a fixed size.
// Built only with PANDA_RENDER_LAB=1 (see vite.config.ts); never part of the shipped app.
import { validateWorld } from '../core/world'
import { DEFAULT_OUTFIT, isPandaOutfit } from '../core/outfits'
import { WorldRenderer, type PandaEmote } from '../render/world-renderer'
import type { World } from '../core/types'
import { DEFAULT_GARDEN_STYLE, parseGardenStyle } from '../core/garden-style'
import { BED_ROW } from '../core/acceptor'
import { RENDER_LAB_ANIMATIONS, RENDER_LAB_BEDS, RENDER_LAB_CASES } from './render-lab-cases'

declare global {
  interface Window {
    pandaRenderLab?: { ready: boolean; scene: ReturnType<WorldRenderer['sceneSummary']>; error?: string }
  }
}

function checked(name: string, world: World | undefined): World {
  if (world === undefined) throw new Error(`unknown render lab case: ${name}`)
  const errors = validateWorld(world)
  if (errors.length > 0) throw new Error(`invalid fixture ${name}: ${errors.map((e) => e.code).join(', ')}`)
  return world
}

const EMOTES: readonly PandaEmote[] = ['bump', 'sleep', 'sad']

async function main(): Promise<void> {
  const params = new URLSearchParams(window.location.search)
  const host = document.getElementById('lab')
  if (host === null) throw new Error('render lab host missing')
  const animation = params.get('anim')
  // ?outfit=ninja dresses the panda (PD-042); unknown values fail loudly instead of falling back.
  const outfit = params.get('outfit') ?? DEFAULT_OUTFIT
  if (!isPandaOutfit(outfit)) throw new Error(`unknown outfit: ${outfit}`)
  // ?emote=sad shows a reaction of the panda (ADR-035, PD-056).
  const emote = params.get('emote') ?? undefined
  if (emote !== undefined && !EMOTES.includes(emote as PandaEmote)) throw new Error(`unknown emote: ${emote}`)
  // ?garden={"rocks":4,…} sets the garden style (PD-068); the seed is the case name, so a case
  // always looks the same.
  const garden = params.get('garden')
  const style = garden === null ? DEFAULT_GARDEN_STYLE : parseGardenStyle(garden)
  const renderer = await WorldRenderer.create(host, outfit, style)
  if (animation === null) {
    const name = params.get('case') ?? 'objects'
    // Beds (PD-072) are drawn like the acceptor levels draw them: no grid, soil beds and a flag.
    const symbols = RENDER_LAB_BEDS[name]
    renderer.setState({
      world: checked(name, RENDER_LAB_CASES[name]),
      gridVisible: symbols === undefined,
      gardenSeed: name,
      ...(symbols === undefined ? {} : { bed: { row: BED_ROW, symbols } }),
      ...(emote === undefined ? {} : { emote: emote as PandaEmote }),
    })
  } else {
    const frames = RENDER_LAB_ANIMATIONS[animation]
    const progress = Number(params.get('k') ?? '0.5')
    renderer.showInterpolated(checked(animation, frames?.prev), checked(animation, frames?.next), progress, {
      gridVisible: true,
      gardenSeed: animation,
    })
  }
  window.pandaRenderLab = { ready: true, scene: renderer.sceneSummary() }
  host.dataset.ready = 'true'
}

main().catch((e: unknown) => {
  window.pandaRenderLab = { ready: false, scene: [], error: String(e) }
  throw e
})
