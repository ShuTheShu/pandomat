// Test-only page for visual regression: renders one fixture world (?case=…) at a fixed size.
// Built only with PANDA_RENDER_LAB=1 (see vite.config.ts); never part of the shipped app.
import { validateWorld } from '../core/world'
import { WorldRenderer } from '../render/world-renderer'
import { RENDER_LAB_CASES } from './render-lab-cases'

declare global {
  interface Window {
    pandaRenderLab?: { ready: boolean; scene: ReturnType<WorldRenderer['sceneSummary']>; error?: string }
  }
}

async function main(): Promise<void> {
  const name = new URLSearchParams(window.location.search).get('case') ?? 'objects'
  const world = RENDER_LAB_CASES[name]
  const host = document.getElementById('lab')
  if (world === undefined || host === null) throw new Error(`unknown render lab case: ${name}`)
  const errors = validateWorld(world)
  if (errors.length > 0) throw new Error(`invalid fixture ${name}: ${errors.map((e) => e.code).join(', ')}`)
  const renderer = await WorldRenderer.create(host)
  renderer.setState({ world, gridVisible: true })
  window.pandaRenderLab = { ready: true, scene: renderer.sceneSummary() }
  host.dataset.ready = 'true'
}

main().catch((e: unknown) => {
  window.pandaRenderLab = { ready: false, scene: [], error: String(e) }
  throw e
})
