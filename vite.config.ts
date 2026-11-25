import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// PWA (ADR-026) and Capacitor (ADR-001) are configured in their own milestones (M6, M7).
export default defineConfig({
  plugins: [react()],
  server: { port: 5173 },
  preview: { port: 4173, strictPort: true },
})
