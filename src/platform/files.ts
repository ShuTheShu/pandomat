// File export behind one interface (ADR-025). Web: Blob + download link. Android (Capacitor
// Filesystem + Share) is added with the Android build in M8 (postponed); import uses <input type="file">
// on both platforms and needs no adapter.

/** Offers `text` as a download named `fileName` (UTF-8 JSON). */
export function saveTextFile(fileName: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.rel = 'noopener'
  document.body.append(link)
  link.click()
  link.remove()
  // Revoke later: some browsers start the download asynchronously.
  setTimeout(() => {
    URL.revokeObjectURL(url)
  }, 10_000)
}
