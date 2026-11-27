// Test-only page for visual regression: renders one fixture world (?case=…) at a fixed size.
// Built only with PANDA_RENDER_LAB=1 (see vite.config.ts); never part of the shipped app.
import { validateWorld } from '../core/world'
import { DEFAULT_OUTFIT, isPandaOutfit } from '../core/outfits'
import { WorldRenderer } from '../render/world-renderer'
import type { World } from '../core/types'
import { RENDER_LAB_ANIMATIONS, RENDER_LAB_CASES } from './render-lab-cases'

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

async function main(): Promise<void> {
  const params = new URLSearchParams(window.location.search)
  const host = document.getElementById('lab')
  if (host === null) throw new Error('render lab host missing')
  const animation = params.get('anim')
  // ?outfit=ninja dresses the panda (PD-042); unknown values fail loudly instead of falling back.
  const outfit = params.get('outfit') ?? DEFAULT_OUTFIT
  if (!isPandaOutfit(outfit)) throw new Error(`unknown outfit: ${outfit}`)
  const renderer = await WorldRenderer.create(host, outfit)
  if (animation === null) {
    const name = params.get('case') ?? 'objects'
    renderer.setState({ world: checked(name, RENDER_LAB_CASES[name]), gridVisible: true })
  } else {
    const frames = RENDER_LAB_ANIMATIONS[animation]
    const progress = Number(params.get('k') ?? '0.5')
    renderer.showInterpolated(checked(animation, frames?.prev), checked(animation, frames?.next), progress, {
      gridVisible: true,
    })
  }
  window.pandaRenderLab = { ready: true, scene: renderer.sceneSummary() }
  host.dataset.ready = 'true'
}

main().catch((e: unknown) => {
  window.pandaRenderLab = { ready: false, scene: [], error: String(e) }
  throw e
})
