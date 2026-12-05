/**
 * Copy text to clipboard with a top-layer-aware textarea fallback so copying works
 * reliably over HTTP(S), file:// offline mode, AND inside open modal `<dialog>` elements
 * (where `document.body` outside the dialog is marked `inert` by `showModal()`).
 */
export async function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // Fall through to legacy selection copy (e.g. file:// or restricted context)
    }
  }

  try {
    const activeDialog = document.querySelector<HTMLElement>('dialog[open]')
    const host = activeDialog ?? document.body
    const previousFocus = document.activeElement as HTMLElement | null

    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.setAttribute('readonly', '')
    textarea.style.position = 'fixed'
    textarea.style.left = '-9999px'
    textarea.style.top = '0'
    textarea.style.opacity = '0'
    host.appendChild(textarea)
    textarea.focus({ preventScroll: true })
    textarea.select()
    const ok = document.execCommand('copy')
    textarea.remove()
    previousFocus?.focus({ preventScroll: true })
    return ok
  } catch {
    return false
  }
}
