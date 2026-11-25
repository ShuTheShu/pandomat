// PWA update state (ADR-026): a waiting new version is offered, never activated automatically.
import { createStore } from 'zustand/vanilla'

export interface AppUpdateState {
  /** A new version is installed and waits for "Neu laden". */
  readonly available: boolean
  /** The app shell is cached: the app works without network from now on. */
  readonly offlineReady: boolean
  /** Activates the waiting version and reloads; set by the service worker registration. */
  readonly activate: (() => Promise<void>) | undefined
}

export const appUpdateStore = createStore<AppUpdateState>()(() => ({
  available: false,
  offlineReady: false,
  activate: undefined,
}))
