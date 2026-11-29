// File export on the web (ADR-025): a Blob behind a temporary download link, revoked later.
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { saveTextFile } from './files'

interface Download {
  readonly href: string
  readonly download: string
  readonly rel: string
  readonly attached: boolean
}

let blobs: Blob[]
let downloads: Download[]
let revoke: MockInstance<(url: string) => void>

beforeEach(() => {
  vi.useFakeTimers()
  blobs = []
  downloads = []
  vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
    blobs.push(blob as Blob)
    return `blob:test/${String(blobs.length)}`
  })
  revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
  // jsdom cannot navigate: the click is where the browser would start the download.
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    downloads.push({ href: this.href, download: this.download, rel: this.rel, attached: this.isConnected })
  })
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('saveTextFile', () => {
  it('offers the text as a UTF-8 JSON download under the given name', async () => {
    saveTextFile('mein-level.pmlevel.json', '{"title":"Blüte"}')
    expect(downloads).toEqual([
      { href: 'blob:test/1', download: 'mein-level.pmlevel.json', rel: 'noopener', attached: true },
    ])
    expect(blobs).toHaveLength(1)
    expect(blobs[0]?.type).toBe('application/json')
    expect(await blobs[0]?.text()).toBe('{"title":"Blüte"}')
  })

  it('removes the link at once and revokes the URL only after ten seconds', () => {
    saveTextFile('a.json', '{}')
    expect(document.querySelectorAll('a')).toHaveLength(0)
    vi.advanceTimersByTime(9_999)
    expect(revoke).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(revoke).toHaveBeenCalledWith('blob:test/1')
  })
})
