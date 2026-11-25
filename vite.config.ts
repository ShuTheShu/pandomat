import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version: string
}

// The render lab (visual regression fixtures) is only built for tests: PANDA_RENDER_LAB=1.
const withRenderLab = process.env.PANDA_RENDER_LAB === '1'

// PWA (ADR-026) and Capacitor (ADR-001) are configured in their own milestones (M6, M7).
export default defineConfig({
  plugins: [react()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  // Pre-bundle lazily loaded libraries: otherwise the dev server re-optimises on first use and
  // reloads the page, which loses the (not yet persisted) sandbox state.
  optimizeDeps: { include: ['pixi.js', '@xyflow/react'] },
  server: { port: 5173 },
  preview: { port: 4173, strictPort: true },
  build: {
    rolldownOptions: {
      input: withRenderLab ? { main: 'index.html', renderLab: 'render-lab.html' } : { main: 'index.html' },
    },
  },
})
