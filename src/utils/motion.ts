import type { PointerEvent as ReactPointerEvent } from 'react'

export const FINE_MOTION_QUERY =
  '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)'

export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

export interface Spring1D {
  value: number
  velocity: number
}

/**
 * Advances a 1D damped spring using sub-steps normalized to a 60Hz baseline
 * (`dt` clamped to <= 50ms) so 60Hz, 120Hz, 144Hz, and 240Hz displays share
 * identical inertia, responsiveness, and settling feel.
 */
export function stepSpring(
  state: Spring1D,
  target: number,
  stiffness: number,
  damping: number,
  dtSec: number,
): boolean {
  const clamped = Math.min(Math.max(dtSec, 0.001), 0.05)
  const steps = Math.max(1, Math.ceil(clamped / (1 / 120)))
  const h = (clamped / steps) * 60
  const dampPow = Math.pow(damping, h)
  for (let i = 0; i < steps; i++) {
    state.velocity = (state.velocity + (target - state.value) * stiffness * h) * dampPow
    state.value += state.velocity * h
  }
  const settled =
    Math.abs(target - state.value) < 0.0008 && Math.abs(state.velocity) < 0.0008
  if (settled) {
    state.value = target
    state.velocity = 0
  }
  return !settled
}

/** Frame-rate independent exponential smoothing toward `target`. */
export function expDecay(current: number, target: number, lambda: number, dtSec: number): number {
  const clamped = Math.min(Math.max(dtSec, 0), 0.05)
  return current + (target - current) * (1 - Math.exp(-lambda * clamped))
}

export function canUseFinePointerMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia(FINE_MOTION_QUERY).matches
}

/**
 * Lightweight zero-listener magnetic pull + specular glow pointer handlers.
 * Only writes CSS custom properties while hovering an element on fine-pointer devices.
 */
export function updateMagneticSurface(
  event: ReactPointerEvent<HTMLElement>,
  maxShiftX = 6,
  maxShiftY = 5,
): void {
  if (!canUseFinePointerMotion()) return
  const el = event.currentTarget
  const rect = el.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return

  const relX = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width))
  const relY = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height))
  const normX = relX * 2 - 1
  const normY = relY * 2 - 1

  el.style.setProperty('--mag-x', `${(normX * maxShiftX).toFixed(2)}px`)
  el.style.setProperty('--mag-y', `${(normY * maxShiftY).toFixed(2)}px`)
  el.style.setProperty('--glow-x', `${(relX * 100).toFixed(1)}%`)
  el.style.setProperty('--glow-y', `${(relY * 100).toFixed(1)}%`)
}

export function resetMagneticSurface(el: HTMLElement | null): void {
  if (!el) return
  el.style.setProperty('--mag-x', '0px')
  el.style.setProperty('--mag-y', '0px')
  el.style.removeProperty('--glow-x')
  el.style.removeProperty('--glow-y')
}
