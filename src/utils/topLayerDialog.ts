let supportsDisplayTransition: boolean | undefined

/**
 * Probe real discrete `display` transition support.
 * Firefox 129+ parses `transition-behavior: allow-discrete` without actually
 * transitioning `display`, so checking `CSS.supports()` alone is insufficient.
 */
function canTransitionDisplay(): boolean {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition
  if (
    typeof window === 'undefined' ||
    !window.CSS?.supports?.('transition-behavior', 'allow-discrete') ||
    !document.body
  ) {
    return false
  }
  const probe = document.createElement('div')
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;'
  document.body.appendChild(probe)
  void getComputedStyle(probe).display
  probe.style.display = 'none'
  supportsDisplayTransition = getComputedStyle(probe).display === 'block'
  probe.remove()
  return supportsDisplayTransition
}

export function supportsTopLayerExit(): boolean {
  if (typeof window === 'undefined') return false
  return Boolean(window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay())
}

export function openTopLayerDialog(dialog: HTMLDialogElement | null): void {
  if (!dialog || dialog.open) return
  dialog.removeAttribute('data-closing')
  dialog.showModal()
}

export async function closeTopLayerDialog(dialog: HTMLDialogElement | null): Promise<void> {
  if (!dialog || !dialog.open) return
  if (!supportsTopLayerExit()) {
    if (dialog.hasAttribute('data-closing')) return
    dialog.setAttribute('data-closing', '')
    const animations = dialog.getAnimations({ subtree: true })
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((animation) => animation.finished)),
        new Promise<void>((resolve) => setTimeout(resolve, 600)),
      ])
    }
    if (!dialog.hasAttribute('data-closing')) return
    dialog.removeAttribute('data-closing')
  }
  dialog.close()
}

/**
 * Attaches progressive-enhancement fallbacks for a modal `<dialog closedby="any">`:
 * 1. Light-dismiss backdrop-coordinate fallback for browsers lacking `closedby` (e.g. Safari).
 * 2. Smooth exit transition fallback for browsers lacking `overlay` or discrete `display` transitions.
 */
export function bindModalDialogFallbacks(dialog: HTMLDialogElement): () => void {
  const handleCancel = (event: Event) => {
    if (supportsTopLayerExit()) return
    event.preventDefault()
    void closeTopLayerDialog(dialog)
  }

  const needsLightDismissFallback = !('closedBy' in HTMLDialogElement.prototype)

  const handleBackdropClick = (event: MouseEvent) => {
    if (event.target !== dialog) return
    const rect = dialog.getBoundingClientRect()
    const isInsideDialogBox =
      rect.top <= event.clientY &&
      event.clientY <= rect.top + rect.height &&
      rect.left <= event.clientX &&
      event.clientX <= rect.left + rect.width

    if (isInsideDialogBox) return
    void closeTopLayerDialog(dialog)
  }

  dialog.addEventListener('cancel', handleCancel)
  if (needsLightDismissFallback) {
    dialog.addEventListener('click', handleBackdropClick)
  }

  return () => {
    dialog.removeEventListener('cancel', handleCancel)
    if (needsLightDismissFallback) {
      dialog.removeEventListener('click', handleBackdropClick)
    }
  }
}
