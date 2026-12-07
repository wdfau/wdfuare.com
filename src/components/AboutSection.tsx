import { Fragment, useEffect, useRef, type CSSProperties, type PointerEvent as ReactPointerEvent, type RefObject } from 'react'
import { useScroll } from 'framer-motion'
import { FileText } from 'lucide-react'
import { ABOUT_DECORATIONS, ABOUT_TEXT } from '../data/portfolio'
import { expDecay, resetMagneticSurface, stepSpring, updateMagneticSurface } from '../utils/motion'
import { ContactButton } from './ContactButton'
import { FadeIn } from './FadeIn'

// Keep the complete paragraph lit for the tail end of the pinned reading track.
const READING_END = 0.93

/**
 * Split About text into 3 semantic mobile reveal beats so mobile visitors read
 * Sentence 1 immediately on entry and reveal the remaining clauses in one swipe.
 */
function getMobileClauseIndex(chars: string[], charPosition: number): 0 | 1 | 2 {
  const firstPeriodIdx = chars.indexOf('。')
  if (firstPeriodIdx === -1 || charPosition <= firstPeriodIdx) return 0
  const restStart = firstPeriodIdx + 1
  const restLength = chars.length - restStart
  const midTarget = restStart + restLength * 0.5
  let splitAt = Math.floor(midTarget)
  let bestDist = Infinity

  for (let i = restStart; i < chars.length - 1; i++) {
    if (chars[i] === '，' || chars[i] === '。') {
      const dist = Math.abs(i - midTarget)
      if (dist < bestDist) {
        bestDist = dist
        splitAt = i
      }
    }
  }

  return charPosition <= splitAt ? 1 : 2
}

const MOBILE_CLAUSE_RANGES: Record<0 | 1 | 2, { from: string; to: string; start: number; span: number }> = {
  0: { from: '0%', to: '0%', start: 0, span: 1 },
  1: { from: '4%', to: '46%', start: 0.04, span: 0.42 },
  2: { from: '36%', to: '78%', start: 0.36, span: 0.42 },
}

/**
 * Tokenize mixed Chinese + English text so Latin words (e.g. "Vibe", "Coding", "AI")
 * stay unbreakable while CJK characters wrap naturally without orphaning punctuation.
 */
function tokenizeText(text: string): string[] {
  return (
    text.match(
      /[A-Za-z0-9]+(?:['’.-][A-Za-z0-9]+)*|\s+|[^\sA-Za-z0-9][，。、！？：；」』》）】…—]*/g,
    ) ?? [text]
  )
}

function AnimatedText({ trackRef }: { trackRef: RefObject<HTMLElement> }) {
  const paragraphRef = useRef<HTMLParagraphElement>(null)
  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ['start start', 'end end'],
  })

  useEffect(() => {
    const nativeViewTimeline =
      CSS.supports('animation-timeline: view()') &&
      CSS.supports('animation-range: contain 0% contain 100%')

    if (nativeViewTimeline) return

    const update = (progress: number) => {
      paragraphRef.current?.style.setProperty(
        '--reveal',
        String(Math.min(progress / READING_END, 1)),
      )
    }

    update(scrollYProgress.get())
    return scrollYProgress.on('change', update)
  }, [scrollYProgress])

  const tokens = tokenizeText(ABOUT_TEXT)
  const allChars = [...ABOUT_TEXT]
  const totalChars = allChars.length
  let cursor = 0

  return (
    <p
      ref={paragraphRef}
      className="about-text"
      style={{ '--letters-count': totalChars } as CSSProperties}
    >
      <span className="sr-only">{ABOUT_TEXT}</span>
      <span aria-hidden="true">
        {tokens.map((token, tokenIndex) => {
          if (/^\s+$/.test(token)) {
            cursor += [...token].length
            return <Fragment key={tokenIndex}>{token}</Fragment>
          }

          const chars = [...token]
          const startPos = cursor
          cursor += chars.length

          return (
            <span key={tokenIndex} className="about-word">
              {chars.map((char, charIndex) => {
                const charPosition = startPos + charIndex
                const clauseIndex = getMobileClauseIndex(allChars, charPosition)
                const mobileRange = MOBILE_CLAUSE_RANGES[clauseIndex]
                return (
                  <span
                    key={charIndex}
                    className="about-letter"
                    data-clause={clauseIndex}
                    style={
                      {
                        '--i': charPosition,
                        '--from': `${(100 * READING_END * charPosition) / totalChars}%`,
                        '--to': `${(100 * READING_END * (charPosition + 1)) / totalChars}%`,
                        '--m-from': mobileRange.from,
                        '--m-to': mobileRange.to,
                        '--m-start': mobileRange.start,
                        '--m-span': mobileRange.span,
                      } as CSSProperties
                    }
                  >
                    {char}
                  </span>
                )
              })}
            </span>
          )
        })}
      </span>
    </p>
  )
}

interface AboutSectionProps {
  onContact: () => void
  onOpenResume: () => void
}

export function AboutSection({ onContact, onOpenResume }: AboutSectionProps) {
  const trackRef = useRef<HTMLElement>(null)
  const scrollLayerRefs = useRef<(HTMLDivElement | null)[]>([])
  const pointerLayerRefs = useRef<(HTMLDivElement | null)[]>([])
  const surfaceRefs = useRef<(HTMLDivElement | null)[]>([])
  const titleDepthRef = useRef<HTMLDivElement>(null)
  const bodyDepthRef = useRef<HTMLDivElement>(null)
  const actionsDepthRef = useRef<HTMLDivElement>(null)

  // Unified interactive motion + dynamic specular reflection driven by BOTH mouse and scroll
  useEffect(() => {
    const track = trackRef.current
    if (!track) return

    const pointerQuery = window.matchMedia(
      '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)',
    )
    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const supportsNativeScrollParallax =
      CSS.supports('animation-timeline: view()') && CSS.supports('animation-range: entry')

    let targetMx = 0
    let targetMy = 0
    let targetScroll = 0
    let currScroll = 0
    let rafId = 0
    let lastTs = 0
    let isAboutInView = false
    let activeListenersAttached = false

    // Per-icon depth-weighted springs (near planes respond faster than distant planes)
    const planeSpringConfigs: Record<
      (typeof ABOUT_DECORATIONS)[number]['depthPlane'],
      { stiffness: number; damping: number }
    > = {
      far: { stiffness: 0.066, damping: 0.8 },
      mid: { stiffness: 0.082, damping: 0.77 },
      near: { stiffness: 0.098, damping: 0.75 },
      front: { stiffness: 0.112, damping: 0.73 },
    }
    const iconSprings = ABOUT_DECORATIONS.map((item) => ({
      x: { value: 0, velocity: 0 },
      y: { value: 0, velocity: 0 },
      stiffness: planeSpringConfigs[item.depthPlane].stiffness,
      damping: planeSpringConfigs[item.depthPlane].damping,
    }))
    const contentSpring = {
      x: { value: 0, velocity: 0 },
      y: { value: 0, velocity: 0 },
      stiffness: 0.084,
      damping: 0.78,
    }

    const readScrollProgress = (): number => {
      const rect = track.getBoundingClientRect()
      const total = rect.height + window.innerHeight
      if (total <= 0) return 0
      const raw = Math.max(0, Math.min(1, (window.innerHeight - rect.top) / total))
      return raw * 2 - 1 // -1 on entry -> +1 on exit
    }

    const resetDynamicStyles = () => {
      iconSprings.forEach((spring) => {
        spring.x.value = 0
        spring.x.velocity = 0
        spring.y.value = 0
        spring.y.velocity = 0
      })
      contentSpring.x.value = 0
      contentSpring.x.velocity = 0
      contentSpring.y.value = 0
      contentSpring.y.velocity = 0
      if (titleDepthRef.current) titleDepthRef.current.style.transform = ''
      if (bodyDepthRef.current) bodyDepthRef.current.style.transform = ''
      if (actionsDepthRef.current) actionsDepthRef.current.style.transform = ''
      pointerLayerRefs.current.forEach((el) => {
        if (el) el.style.transform = ''
      })
      if (!supportsNativeScrollParallax) {
        scrollLayerRefs.current.forEach((el) => {
          if (el) el.style.transform = ''
        })
      }
      surfaceRefs.current.forEach((el) => {
        if (!el) return
        el.style.transform = ''
        el.style.removeProperty('--glint-x')
        el.style.removeProperty('--glint-y')
        el.style.removeProperty('--spot-x')
        el.style.removeProperty('--spot-y')
        el.style.removeProperty('--glint-angle')
        el.style.removeProperty('--glint-opacity')
        el.style.removeProperty('--glint-bright')
        el.style.removeProperty('--rim-x')
        el.style.removeProperty('--rim-y')
        el.style.removeProperty('--rim-opacity')
        el.style.removeProperty('--sh-x')
        el.style.removeProperty('--sh-y')
      })
    }

    const applyFrame = () => {
      if (reducedMotionQuery.matches) {
        resetDynamicStyles()
        return
      }

      const canPointer = pointerQuery.matches
      const sp = currScroll
      const tScroll = sp * 0.5 + 0.5 // 0 -> 1 across About scroll range

      // Subtle central focal-plane typographic depth separation (keeps body reading copy locked & sharp)
      const cmx = canPointer ? contentSpring.x.value : 0
      const cmy = canPointer ? contentSpring.y.value : 0
      if (titleDepthRef.current) {
        titleDepthRef.current.style.transform = `translate3d(${(-cmx * 7.5).toFixed(2)}px, ${(-cmy * 4.5).toFixed(2)}px, 0)`
      }
      if (bodyDepthRef.current) {
        bodyDepthRef.current.style.transform = `translate3d(${(cmx * 2.2).toFixed(2)}px, ${(cmy * 1.4).toFixed(2)}px, 0)`
      }
      if (actionsDepthRef.current) {
        actionsDepthRef.current.style.transform = `translate3d(${(cmx * 4.5).toFixed(2)}px, ${(cmy * 2.8).toFixed(2)}px, 0)`
      }

      ABOUT_DECORATIONS.forEach((item, index) => {
        const spring = iconSprings[index]
        const mx = canPointer ? spring.x.value : 0
        const my = canPointer ? spring.y.value : 0

        // 1. Pointer spring parallax layer
        const pointerEl = pointerLayerRefs.current[index]
        if (pointerEl) {
          const tx = mx * item.mouseX
          const ty = my * item.mouseY
          const rot = mx * item.mouseRotate
          pointerEl.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg)`
        }

        // 2. Scroll parallax fallback layer (when native CSS view-timeline is unavailable)
        if (!supportsNativeScrollParallax && document.documentElement.dataset.jumpTarget !== 'about') {
          const scrollEl = scrollLayerRefs.current[index]
          if (scrollEl) {
            const sx = sp * item.scrollX
            const sy = sp * item.scrollY
            const srot = sp * item.scrollRotate
            const sScale = item.scrollScaleFrom + (item.scrollScaleTo - item.scrollScaleFrom) * tScroll
            scrollEl.style.transform = `translate3d(${sx.toFixed(2)}px, ${sy.toFixed(2)}px, 0) rotate(${srot.toFixed(2)}deg) scale(${sScale.toFixed(3)})`
          }
        }

        // 3. Volumetric crystal extrusion + opposite-side cast shadow + restrained 3D tilt (zero flat sticker wobble)
        const surfaceEl = surfaceRefs.current[index]
        if (surfaceEl) {
          const dir = index % 2 === 0 ? 1 : -1
          // Combine mouse vector + scroll vector into unified studio light angle
          const lightX = Math.max(-1.2, Math.min(1.2, mx * 0.92 + sp * 0.64 * dir))
          const lightY = Math.max(-1.2, Math.min(1.2, my * 0.92 - sp * 0.76))

          const tiltY = lightX * 6.5
          const tiltX = -lightY * 5.4
          surfaceEl.style.transform = `perspective(820px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg)`

          const rimX = -lightX * item.extrudePx
          const rimY = -lightY * item.extrudePx
          const shX = -lightX * item.shadowPx
          const shY = 12 - lightY * (item.shadowPx * 0.72)

          const glintX = 50 + lightX * 42
          const glintY = 50 + lightY * 42
          const spotX = 50 + lightX * 34
          const spotY = 50 + lightY * 34
          const angle = item.sheenAngle + lightX * 24 + sp * 16 * dir
          const energy = Math.min(1, Math.hypot(lightX, lightY) * 0.62)
          const opacity = 0.24 + energy * 0.56
          const rimOpacity = 0.2 + energy * 0.44
          const bright = 1 + energy * 0.12

          surfaceEl.style.setProperty('--glint-x', `${glintX.toFixed(1)}%`)
          surfaceEl.style.setProperty('--glint-y', `${glintY.toFixed(1)}%`)
          surfaceEl.style.setProperty('--spot-x', `${spotX.toFixed(1)}%`)
          surfaceEl.style.setProperty('--spot-y', `${spotY.toFixed(1)}%`)
          surfaceEl.style.setProperty('--glint-angle', `${angle.toFixed(1)}deg`)
          surfaceEl.style.setProperty('--glint-opacity', opacity.toFixed(3))
          surfaceEl.style.setProperty('--glint-bright', bright.toFixed(3))
          surfaceEl.style.setProperty('--rim-x', `${rimX.toFixed(2)}px`)
          surfaceEl.style.setProperty('--rim-y', `${rimY.toFixed(2)}px`)
          surfaceEl.style.setProperty('--rim-opacity', rimOpacity.toFixed(3))
          surfaceEl.style.setProperty('--sh-x', `${shX.toFixed(2)}px`)
          surfaceEl.style.setProperty('--sh-y', `${shY.toFixed(2)}px`)
        }
      })
    }

    const tick = (now: number) => {
      if (!isAboutInView || document.hidden || reducedMotionQuery.matches) {
        rafId = 0
        lastTs = 0
        return
      }

      const dtSec = lastTs > 0 ? (now - lastTs) / 1000 : 1 / 60
      lastTs = now

      let anySpringMoving = false
      for (const spring of iconSprings) {
        const movingX = stepSpring(spring.x, targetMx, spring.stiffness, spring.damping, dtSec)
        const movingY = stepSpring(spring.y, targetMy, spring.stiffness, spring.damping, dtSec)
        if (movingX || movingY) anySpringMoving = true
      }
      if (
        stepSpring(contentSpring.x, targetMx, contentSpring.stiffness, contentSpring.damping, dtSec) ||
        stepSpring(contentSpring.y, targetMy, contentSpring.stiffness, contentSpring.damping, dtSec)
      ) {
        anySpringMoving = true
      }

      currScroll = expDecay(currScroll, targetScroll, 9.5, dtSec)
      if (Math.abs(targetScroll - currScroll) <= 0.0008) {
        currScroll = targetScroll
      }
      applyFrame()

      const stillMoving = anySpringMoving || Math.abs(targetScroll - currScroll) > 0.0008

      if (stillMoving) {
        rafId = window.requestAnimationFrame(tick)
      } else {
        rafId = 0
        lastTs = 0
      }
    }

    const ensureLoop = () => {
      if (!isAboutInView || document.hidden || reducedMotionQuery.matches) return
      if (!rafId) {
        lastTs = 0
        rafId = window.requestAnimationFrame(tick)
      }
    }

    const handlePointerMove = (event: PointerEvent) => {
      if (!isAboutInView || !pointerQuery.matches || reducedMotionQuery.matches) return
      targetMx = Math.max(-1, Math.min(1, (event.clientX / window.innerWidth) * 2 - 1))
      targetMy = Math.max(-1, Math.min(1, (event.clientY / window.innerHeight) * 2 - 1))
      ensureLoop()
    }

    const handlePointerLeave = () => {
      if (!isAboutInView) return
      targetMx = 0
      targetMy = 0
      ensureLoop()
    }

    const handleScroll = () => {
      if (!isAboutInView || reducedMotionQuery.matches) return
      targetScroll = readScrollProgress()
      ensureLoop()
    }

    const attachActiveListeners = () => {
      if (activeListenersAttached) return
      activeListenersAttached = true
      window.addEventListener('scroll', handleScroll, { passive: true })
      window.addEventListener('pointermove', handlePointerMove, { passive: true })
      window.addEventListener('blur', handlePointerLeave)
      document.documentElement.addEventListener('pointerleave', handlePointerLeave)
    }

    const detachActiveListeners = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId)
        rafId = 0
      }
      lastTs = 0
      if (!activeListenersAttached) return
      activeListenersAttached = false
      window.removeEventListener('scroll', handleScroll)
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('blur', handlePointerLeave)
      document.documentElement.removeEventListener('pointerleave', handlePointerLeave)
    }

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (rafId) {
          window.cancelAnimationFrame(rafId)
          rafId = 0
        }
        lastTs = 0
        targetMx = 0
        targetMy = 0
      } else if (isAboutInView && !reducedMotionQuery.matches) {
        targetScroll = readScrollProgress()
        ensureLoop()
      }
    }

    const handlePreferenceChange = () => {
      if (reducedMotionQuery.matches) {
        detachActiveListeners()
        resetDynamicStyles()
      } else if (isAboutInView) {
        attachActiveListeners()
        targetScroll = readScrollProgress()
        currScroll = targetScroll
        applyFrame()
      }
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          isAboutInView = entry.isIntersecting
          if (isAboutInView && !reducedMotionQuery.matches) {
            attachActiveListeners()
            targetScroll = readScrollProgress()
            currScroll = targetScroll
            applyFrame()
          } else {
            detachActiveListeners()
            targetMx = 0
            targetMy = 0
          }
        }
      },
      { threshold: 0 },
    )

    observer.observe(track)
    pointerQuery.addEventListener('change', handlePreferenceChange)
    reducedMotionQuery.addEventListener('change', handlePreferenceChange)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      observer.disconnect()
      detachActiveListeners()
      pointerQuery.removeEventListener('change', handlePreferenceChange)
      reducedMotionQuery.removeEventListener('change', handlePreferenceChange)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [])

  return (
    <section id="about" className="about-track" ref={trackRef} aria-labelledby="about-title">
      <div className="about flex items-center justify-center">
        {ABOUT_DECORATIONS.map((item, index) => (
          <FadeIn
            key={item.name}
            className={`decoration deco-${item.name} deco-plane-${item.depthPlane}`}
            x={item.x}
            y={0}
            delay={item.delay}
            duration={0.9}
          >
            <div
              ref={(node) => {
                scrollLayerRefs.current[index] = node
              }}
              className="decoration-scroll"
              style={
                {
                  '--scroll-x': `${item.scrollX}px`,
                  '--scroll-y': `${item.scrollY}px`,
                  '--scroll-rot': `${item.scrollRotate}deg`,
                  '--scroll-s0': item.scrollScaleFrom,
                  '--scroll-s1': item.scrollScaleTo,
                } as CSSProperties
              }
            >
              <div
                ref={(node) => {
                  pointerLayerRefs.current[index] = node
                }}
                className="decoration-pointer"
              >
                <div
                  className="decoration-float"
                  style={
                    {
                      '--float-duration': `${item.floatDuration}s`,
                      '--float-delay': `${item.floatDelay}s`,
                    } as CSSProperties
                  }
                >
                  <div
                    ref={(node) => {
                      surfaceRefs.current[index] = node
                    }}
                    className="decoration-surface"
                    style={
                      {
                        '--glint-angle': `${item.sheenAngle}deg`,
                        '--sheen-tint': item.sheenTint,
                        '--rim-tint': item.rimTint,
                      } as CSSProperties
                    }
                  >
                    <span
                      className="decoration-shadow"
                      aria-hidden="true"
                      style={{
                        WebkitMaskImage: `url("${item.src}")`,
                        maskImage: `url("${item.src}")`,
                      }}
                    />
                    <span
                      className="decoration-thickness"
                      aria-hidden="true"
                      style={{
                        WebkitMaskImage: `url("${item.src}")`,
                        maskImage: `url("${item.src}")`,
                      }}
                    />
                    <img src={item.src} alt="" loading="lazy" draggable={false} />
                    <span
                      className="decoration-glint"
                      aria-hidden="true"
                      style={{
                        WebkitMaskImage: `url("${item.src}")`,
                        maskImage: `url("${item.src}")`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </FadeIn>
        ))}

        <div className="about-content">
          <div ref={titleDepthRef} className="about-depth-layer">
            <FadeIn y={40}>
              <h2 id="about-title" className="hero-heading section-title">
                About Me
              </h2>
            </FadeIn>
          </div>
          <div ref={bodyDepthRef} className="about-depth-layer">
            <AnimatedText trackRef={trackRef} />
          </div>
          <div ref={actionsDepthRef} className="about-depth-layer">
            <FadeIn delay={0.1} y={20} className="about-actions">
            <ContactButton onClick={onContact} />
            <button
              type="button"
              className="resume-button"
              aria-haspopup="dialog"
              onPointerMove={(event: ReactPointerEvent<HTMLButtonElement>) =>
                updateMagneticSurface(event, 6, 4)
              }
              onPointerLeave={(event: ReactPointerEvent<HTMLButtonElement>) =>
                resetMagneticSurface(event.currentTarget)
              }
              onBlur={(event) => resetMagneticSurface(event.currentTarget)}
              onClick={onOpenResume}
            >
              <span className="resume-button-label">
                <FileText size={16} aria-hidden="true" />
                <span>View Resume</span>
              </span>
            </button>
            </FadeIn>
          </div>
        </div>
      </div>
    </section>
  )
}
