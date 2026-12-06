// Service worker registration for the web build (ADR-026). Android registers none (VITE_TARGET).
import { registerSW } from 'virtual:pwa-register'
import { appUpdateStore } from '../state/app-update'
import { storageController } from '../state/hooks'

declare const __APP_TARGET__: 'web' | 'android'

/** An open app looks for a new version this often (ADR-137). */
export const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000
/** Coming back to the app looks again, but not more often than this (ADR-137). */
export const RESUME_CHECK_GAP_MS = 60 * 1000

/** The part of a service worker registration the update check needs. */
export interface UpdatableRegistration {
  readonly installing: ServiceWorker | null
  update(): Promise<unknown>
}

/**
 * Looks for a new version when the app comes back to the screen and once an hour while it stays open
 * (ADR-137). The browser itself looks only when a page loads; an app on the iPhone home screen is
 * resumed instead of loaded and can't be reloaded by hand, so without this it kept the old version.
 * A version found this way waits and is offered with „Neu laden“ like every other (ADR-026).
 */
export function watchForUpdates(registration: UpdatableRegistration, now: () => number = Date.now): void {
  let lastCheck = now()
  const check = () => {
    // A version is already being installed, or there is no network: the next occasion looks again.
    if (registration.installing !== null || !navigator.onLine) return
    lastCheck = now()
    // Fails offline or when the login of the closed test (ADR-110) has run out; nothing to report.
    registration.update().catch(() => undefined)
  }
  setInterval(check, UPDATE_CHECK_INTERVAL_MS)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && now() - lastCheck >= RESUME_CHECK_GAP_MS) check()
  })
}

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
    onRegisteredSW(_url, registration) {
      if (registration !== undefined) watchForUpdates(registration)
    },
  })
}
