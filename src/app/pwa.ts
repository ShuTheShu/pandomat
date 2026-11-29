// Service worker registration for the web build (ADR-026). Android registers none (VITE_TARGET).
import { registerSW } from 'virtual:pwa-register'
import { appUpdateStore } from '../state/app-update'
import { storageController } from '../state/hooks'

declare const __APP_TARGET__: 'web' | 'android'

export function registerServiceWorker(): void {
  if (__APP_TARGET__ !== 'web' || !('serviceWorker' in navigator)) return
  const updateSW = registerSW({
    onNeedRefresh() {
      appUpdateStore.setState({
        available: true,
        // Reload only after pending changes are stored (autosave first, never automatically). If a
        // write failed, the reload would lose it: the banner stays and the header shows the error.
        activate: async () => {
          if (await storageController().flush()) await updateSW(true)
        },
      })
    },
    onOfflineReady() {
      appUpdateStore.setState({ offlineReady: true })
    },
  })
}
