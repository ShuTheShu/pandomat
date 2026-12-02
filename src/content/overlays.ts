// The translations of the shipped content for the active locale (ADR-128). The app sets them once
// at start-up, before the content modules are first imported; without a call everything stays
// German, which is what the tests and the German app see.
import type { ContentOverlay } from './localize'

export const CONTENT_FILES = ['levels', 'lessons', 'glossary', 'learn-path', 'task-retell'] as const
export type ContentFile = (typeof CONTENT_FILES)[number]

let active: Partial<Record<ContentFile, ContentOverlay>> = {}

export function setContentOverlays(overlays: Partial<Record<ContentFile, ContentOverlay>>): void {
  active = overlays
}

export function contentOverlay(file: ContentFile): ContentOverlay | undefined {
  return active[file]
}
