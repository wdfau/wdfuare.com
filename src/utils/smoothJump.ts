import { REDUCED_MOTION_QUERY } from './motion'

// Matches READING_END (0.93) in AboutSection.tsx with a tiny margin so all letters are 100% lit.
const ABOUT_FULLY_LIT_RATIO = 0.945
const SCROLL_IDLE_MS = 140
const MAX_JUMP_WAIT_MS = 4500

const JUMP_CLASS = 'is-auto-jumping'
const INSTANT_CLASS = 'is-scroll-instant'
const INTERRUPT_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'PageUp',
  'PageDown',
  'Home',
  'End',
  ' ',
  'Spacebar',
])

let currentJumpId = 0
let isBypassActive = false
let activeInterruptCleanup: (() => void) | null = null

function scrollInstant(top: number): void {
  const html = document.documentElement
  const clamped = Math.max(0, top)
  html.classList.add(INSTANT_CLASS)
  window.scrollTo({ top: clamped, left: window.scrollX, behavior: 'instant' as ScrollBehavior })
  html.classList.remove(INSTANT_CLASS)
}

function getAboutNodes(): {
  track: HTMLElement | null
  sticky: HTMLElement | null
  afterAnchor: HTMLElement | null
} {
  const track = document.getElementById('about')
  const sticky = track?.querySelector<HTMLElement>('.about') ?? null
  const afterAnchor =
    document.getElementById('capabilities') ?? (track?.nextElementSibling as HTMLElement | null)
  return { track, sticky, afterAnchor }
}

/**
 * Collapses the pinned `#about` scrollytelling runway during programmatic jumps
 * while compensating `scrollY` synchronously so the currently visible viewport
 * shifts by 0px regardless of whether the jump starts above, inside, or below `#about`.
 */
function enterAboutBypass(targetId: string): void {
  const html = document.documentElement
  const { track, sticky, afterAnchor } = getAboutNodes()
  if (!track || !sticky) return

  if (targetId === 'about') {
    if (!isBypassActive) {
      const stickyH = sticky.offsetHeight || window.innerHeight
      const runway = Math.max(0, track.offsetHeight - stickyH)
      const total = stickyH * 2 + runway
      const raw = total > 0 ? (stickyH + runway * ABOUT_FULLY_LIT_RATIO) / total : 0.5
      const factor = raw * 2 - 1
      html.style.setProperty('--jump-deco-t', raw.toFixed(4))
      html.style.setProperty('--jump-deco-f', factor.toFixed(4))
    }
    html.dataset.jumpTarget = 'about'
  } else {
    delete html.dataset.jumpTarget
  }

  if (isBypassActive) return

  const rect = track.getBoundingClientRect()
  const stickyH = sticky.offsetHeight || window.innerHeight
  const runway = track.offsetHeight - stickyH
  if (runway <= 2) return

  if (rect.top >= 0) {
    // Strictly above or aligned with `#about`: collapsing below causes 0px shift.
    html.classList.add(JUMP_CLASS)
  } else if (rect.bottom <= stickyH && afterAnchor) {
    // Below `#about` or in its un-stuck exit tail: anchor the first element below `#about`.
    const beforeTop = afterAnchor.getBoundingClientRect().top
    html.classList.add(JUMP_CLASS)
    const afterTop = afterAnchor.getBoundingClientRect().top
    const delta = afterTop - beforeTop
    if (Math.abs(delta) > 0.5) {
      scrollInstant(window.scrollY + delta)
    }
  } else {
    // Actively pinned inside `#about` (`top: 0` visually): lock `.about` at `top: 0`.
    html.classList.add(JUMP_CLASS)
    const aboutDocTop = track.getBoundingClientRect().top + window.scrollY
    scrollInstant(aboutDocTop)
  }

  isBypassActive = true
}

/**
 * Restores `#about`'s pinned scrollytelling track synchronously without any visual jump.
 * When landing undisturbed on `#about`, positions at the fully-lit reading end so every
 * word stays crisp white and scrolling down enters `#capabilities` smoothly.
 */
function exitAboutBypass(landedOnAbout: boolean): void {
  if (!isBypassActive) return
  const html = document.documentElement
  const { track, sticky, afterAnchor } = getAboutNodes()

  if (!track || !sticky) {
    html.classList.remove(JUMP_CLASS)
    delete html.dataset.jumpTarget
    html.style.removeProperty('--jump-deco-t')
    html.style.removeProperty('--jump-deco-f')
    isBypassActive = false
    return
  }

  if (landedOnAbout) {
    html.classList.remove(JUMP_CLASS)
    const stickyH = sticky.offsetHeight || window.innerHeight
    const runway = Math.max(0, track.offsetHeight - stickyH)
    const aboutDocTop = track.getBoundingClientRect().top + window.scrollY
    if (runway > 2) {
      scrollInstant(aboutDocTop + Math.round(runway * ABOUT_FULLY_LIT_RATIO))
    }
  } else {
    const rect = track.getBoundingClientRect()
    if (rect.top >= -1 || !afterAnchor) {
      // Settled strictly above or at top of `#about`: removing runway causes 0px shift.
      html.classList.remove(JUMP_CLASS)
    } else {
      // Settled below `#about` or mid-exit: lock the element below `#about` at its exact screen Y.
      const beforeTop = afterAnchor.getBoundingClientRect().top
      html.classList.remove(JUMP_CLASS)
      const afterTop = afterAnchor.getBoundingClientRect().top
      const delta = afterTop - beforeTop
      if (Math.abs(delta) > 0.5) {
        scrollInstant(window.scrollY + delta)
      }
    }
  }

  delete html.dataset.jumpTarget
  html.style.removeProperty('--jump-deco-t')
  html.style.removeProperty('--jump-deco-f')
  isBypassActive = false
}

function getMaxScrollY(): number {
  return Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
}

/**
 * Waits for a programmatic smooth scroll on `window` to settle.
 * Feature-detects native scroll-method Promises (`window.scrollTo` returning a Promise),
 * guards against Chrome's early-resolving root-scroller Promise bug, and falls back to
 * `scrollend` + scroll-idle debouncing for Firefox/Safari.
 */
function smoothScrollWindowAsync(
  targetTop: number,
  onUserInterrupt: () => void,
): Promise<{ interrupted: boolean }> {
  const clampedTarget = Math.max(0, Math.min(getMaxScrollY(), targetTop))
  if (Math.abs(window.scrollY - clampedTarget) <= 1.5) {
    return Promise.resolve({ interrupted: false })
  }

  return new Promise((resolve) => {
    let settled = false
    let idleTimerId = 0
    let maxTimerId = 0
    const startTime = performance.now()

    const cleanup = () => {
      window.clearTimeout(idleTimerId)
      window.clearTimeout(maxTimerId)
      window.removeEventListener('scrollend', handleScrollEnd)
      window.removeEventListener('scroll', handleScroll)
      window.removeEventListener('wheel', handleInterrupt)
      window.removeEventListener('touchstart', handleInterrupt)
      window.removeEventListener('pointerdown', handlePointerInterrupt)
      window.removeEventListener('keydown', handleKeyInterrupt)
      if (activeInterruptCleanup === cleanup) {
        activeInterruptCleanup = null
      }
    }

    const finish = (interrupted: boolean) => {
      if (settled) return
      settled = true
      cleanup()
      resolve({ interrupted })
    }

    const handleScrollEnd = () => {
      // Ignore any stale `scrollend` queued by the synchronous instant scroll compensation
      // right before `window.scrollTo({ behavior: 'smooth' })` begins moving.
      if (performance.now() - startTime < 90 && Math.abs(window.scrollY - clampedTarget) > 2) {
        return
      }
      finish(false)
    }

    const handleScroll = () => {
      window.clearTimeout(idleTimerId)
      if (Math.abs(window.scrollY - clampedTarget) <= 1.5) {
        idleTimerId = window.setTimeout(() => finish(false), 40)
      } else {
        idleTimerId = window.setTimeout(() => finish(false), SCROLL_IDLE_MS)
      }
    }

    const handleInterrupt = () => {
      onUserInterrupt()
      finish(true)
    }

    const handlePointerInterrupt = (event: PointerEvent) => {
      // Only treat dragging the native viewport scrollbar (outside clientWidth) as a scroll interrupt;
      // clicking another nav link is handled cleanly via incrementing `currentJumpId`.
      if (event.clientX >= document.documentElement.clientWidth) {
        handleInterrupt()
      }
    }

    const handleKeyInterrupt = (event: KeyboardEvent) => {
      if (INTERRUPT_KEYS.has(event.key)) {
        handleInterrupt()
      }
    }

    if (activeInterruptCleanup) activeInterruptCleanup()
    activeInterruptCleanup = cleanup

    window.addEventListener('scrollend', handleScrollEnd)
    window.addEventListener('scroll', handleScroll, { passive: true })
    window.addEventListener('wheel', handleInterrupt, { passive: true })
    window.addEventListener('touchstart', handleInterrupt, { passive: true })
    window.addEventListener('pointerdown', handlePointerInterrupt, { passive: true })
    window.addEventListener('keydown', handleKeyInterrupt)

    idleTimerId = window.setTimeout(() => finish(false), SCROLL_IDLE_MS + 120)
    maxTimerId = window.setTimeout(() => finish(false), MAX_JUMP_WAIT_MS)

    const result = window.scrollTo({
      top: clampedTarget,
      left: 0,
      behavior: 'smooth',
    }) as unknown

    if (result instanceof Promise) {
      void result.then(() => {
        // Guard Chrome's known root-scroller bug where the scroll Promise resolves early
        if (Math.abs(window.scrollY - clampedTarget) <= 2) {
          finish(false)
        }
      })
    }
  })
}

function focusTargetSafely(target: HTMLElement | null): void {
  if (!target) return
  if (!target.hasAttribute('tabindex')) {
    target.setAttribute('tabindex', '-1')
  }
  target.focus({ preventScroll: true })
}

export interface SmoothJumpOptions {
  updateHash?: boolean
  focusTarget?: boolean
  instant?: boolean
}

/**
 * Smoothly jumps to an in-page section `#id` while cleanly gliding straight past
 * `#about`'s pinned scrollytelling runway (no sticky stall, no char-by-char flicker).
 */
export async function smoothJumpToId(
  rawId: string,
  options: SmoothJumpOptions = {},
): Promise<void> {
  const { updateHash = true, focusTarget = true, instant = false } = options
  const id = rawId.replace(/^#/, '')
  if (!id) return

  const target = document.getElementById(id)
  if (!target) return

  const jumpId = ++currentJumpId
  const reduced = window.matchMedia(REDUCED_MOTION_QUERY).matches

  if (updateHash) {
    const nextUrl =
      id === 'top'
        ? `${window.location.pathname}${window.location.search}`
        : `${window.location.pathname}${window.location.search}#${id}`
    if (window.location.hash !== (id === 'top' ? '' : `#${id}`)) {
      window.history.pushState(null, '', nextUrl)
    }
  }

  if (instant || reduced) {
    exitAboutBypass(false)
    if (id === 'about' && !reduced) {
      const { track, sticky } = getAboutNodes()
      if (track && sticky) {
        const runway = Math.max(0, track.offsetHeight - (sticky.offsetHeight || window.innerHeight))
        const docTop = track.getBoundingClientRect().top + window.scrollY
        scrollInstant(docTop + Math.round(runway * ABOUT_FULLY_LIT_RATIO))
      } else {
        scrollInstant(target.getBoundingClientRect().top + window.scrollY)
      }
    } else if (id === 'top') {
      scrollInstant(0)
    } else {
      scrollInstant(target.getBoundingClientRect().top + window.scrollY)
    }
    if (focusTarget) focusTargetSafely(target)
    return
  }

  enterAboutBypass(id)

  const targetTop = id === 'top' ? 0 : target.getBoundingClientRect().top + window.scrollY
  const { interrupted } = await smoothScrollWindowAsync(targetTop, () => {
    if (jumpId === currentJumpId) {
      exitAboutBypass(false)
    }
  })

  // Abort restoration & focus if another programmatic jump superseded this one
  if (jumpId !== currentJumpId) return

  exitAboutBypass(!interrupted && id === 'about')

  if (!interrupted && focusTarget) {
    focusTargetSafely(target)
  }
}

export async function smoothJumpToTop(options: SmoothJumpOptions = {}): Promise<void> {
  const hasTop = Boolean(document.getElementById('top'))
  if (hasTop) {
    await smoothJumpToId('top', { focusTarget: false, ...options })
    return
  }

  const jumpId = ++currentJumpId
  const reduced = window.matchMedia(REDUCED_MOTION_QUERY).matches
  if (options.instant || reduced) {
    exitAboutBypass(false)
    scrollInstant(0)
    return
  }

  enterAboutBypass('top')
  await smoothScrollWindowAsync(0, () => {
    if (jumpId === currentJumpId) {
      exitAboutBypass(false)
    }
  })
  if (jumpId !== currentJumpId) return
  exitAboutBypass(false)
}

/**
 * Installs a single delegated listener for all in-page `#anchor` links (top nav,
 * footer nav, etc.) plus clean handling for direct initial `#about` hash visits.
 */
export function bindSmoothAnchorJumps(): () => void {
  const handleDocumentClick = (event: MouseEvent) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return
    }
    const anchor = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[href^="#"]')
    if (!anchor) return
    const href = anchor.getAttribute('href')
    if (!href || href === '#') return
    const id = href.slice(1)
    if (!document.getElementById(id)) return

    event.preventDefault()
    void smoothJumpToId(id, { updateHash: true, focusTarget: true })
  }

  const handleHashChange = () => {
    const id = window.location.hash.replace(/^#/, '')
    if (!id || !document.getElementById(id)) return
    void smoothJumpToId(id, { updateHash: false, focusTarget: true })
  }

  // If landing directly on `/#about`, position at the fully-lit reading frame immediately
  if (window.location.hash === '#about') {
    window.requestAnimationFrame(() => {
      void smoothJumpToId('about', { updateHash: false, focusTarget: false, instant: true })
    })
  }

  document.addEventListener('click', handleDocumentClick)
  window.addEventListener('hashchange', handleHashChange)

  return () => {
    document.removeEventListener('click', handleDocumentClick)
    window.removeEventListener('hashchange', handleHashChange)
    if (activeInterruptCleanup) activeInterruptCleanup()
    exitAboutBypass(false)
  }
}
