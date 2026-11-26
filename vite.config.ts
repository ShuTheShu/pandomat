import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version: string
}

// The render lab (visual regression fixtures) is only built for tests: PANDA_RENDER_LAB=1.
const withRenderLab = process.env.PANDA_RENDER_LAB === '1'
// Android (Capacitor) loads the assets locally and registers no service worker (ADR-026).
const target = process.env.VITE_TARGET === 'android' ? 'android' : 'web'

/**
 * Content Security Policy of the web build (security-and-recovery.md): no 'unsafe-eval' (PixiJS
 * runs through pixi.js/unsafe-eval, Ajv validators are standalone code). 'unsafe-inline' for
 * styles only (React Flow and PixiJS set element styles). frame-ancestors needs an HTTP header and
 * is documented for hosting. Not applied to the dev server (Vite injects inline scripts there).
 */
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ')

function contentSecurityPolicy(): Plugin {
  return {
    name: 'panda-garden-csp',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: CONTENT_SECURITY_POLICY },
        injectTo: 'head-prepend',
      },
    ],
  }
}

export default defineConfig({
  // Relative asset paths: the static build runs under any path, e.g. https://example.org/panda-garden/
  // (deployment.md). Routes live in the hash, so the document URL never changes below the base.
  base: './',
  plugins: [
    react(),
    contentSecurityPolicy(),
    VitePWA({
      // ADR-026: a new version is offered ("Neue Version verfügbar – neu laden"), never forced.
      registerType: 'prompt',
      injectRegister: false,
      disable: target === 'android',
      includeAssets: ['icons/favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'Panda Garden',
        short_name: 'Panda Garden',
        description: 'Lernumgebung für deterministische Mealy-Automaten',
        lang: 'de',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        background_color: '#fbf6ec',
        theme_color: '#efe4cf',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // App shell, lazily loaded workspaces, sprites and icons: everything works offline.
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
        globIgnores: ['**/render-lab*'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: 'index.html',
        // The first installation controls the open page at once; later versions wait for the user.
        clientsClaim: true,
        cleanupOutdatedCaches: true,
      },
      devOptions: { enabled: false },
    }),
  ],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __APP_TARGET__: JSON.stringify(target),
  },
  // Pre-bundle lazily loaded libraries: otherwise the dev server re-optimises on first use and
  // reloads the page.
  optimizeDeps: { include: ['pixi.js', '@xyflow/react'] },
  server: { port: 5173 },
  preview: { port: 4173, strictPort: true },
  build: {
    // Sprites stay files: PixiJS fetches them, and data: URLs would need connect-src data: (CSP).
    assetsInlineLimit: 0,
    rolldownOptions: {
      input: withRenderLab ? { main: 'index.html', renderLab: 'render-lab.html' } : { main: 'index.html' },
    },
  },
})
