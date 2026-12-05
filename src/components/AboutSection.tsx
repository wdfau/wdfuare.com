import { Fragment, useEffect, useRef, type CSSProperties, type RefObject } from 'react'
import { useScroll } from 'framer-motion'
import { FileText } from 'lucide-react'
import { ABOUT_DECORATIONS, ABOUT_TEXT } from '../data/portfolio'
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
    let currMx = 0
    let currMy = 0
    let targetScroll = 0
    let currScroll = 0
    let rafId = 0
    let isAboutInView = false
    let activeListenersAttached = false

    const readScrollProgress = (): number => {
      const rect = track.getBoundingClientRect()
      const total = rect.height + window.innerHeight
      if (total <= 0) return 0
      const raw = Math.max(0, Math.min(1, (window.innerHeight - rect.top) / total))
      return raw * 2 - 1 // -1 on entry -> +1 on exit
    }

    const resetDynamicStyles = () => {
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
      })
    }

    const applyFrame = () => {
      if (reducedMotionQuery.matches) {
        resetDynamicStyles()
        return
      }

      const canPointer = pointerQuery.matches
      const mx = canPointer ? currMx : 0
      const my = canPointer ? currMy : 0
      const sp = currScroll

      ABOUT_DECORATIONS.forEach((item, index) => {
        // 1. Pointer parallax layer
        const pointerEl = pointerLayerRefs.current[index]
        if (pointerEl) {
          const tx = mx * item.mouseX
          const ty = my * item.mouseY
          const rot = mx * item.mouseRotate
          pointerEl.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg)`
        }

        // 2. Scroll parallax fallback layer (when native CSS view-timeline is unavailable)
        if (!supportsNativeScrollParallax) {
          const scrollEl = scrollLayerRefs.current[index]
          if (scrollEl) {
            const sx = sp * item.scrollX
            const sy = sp * item.scrollY
            const srot = sp * item.scrollRotate
            scrollEl.style.transform = `translate3d(${sx.toFixed(2)}px, ${sy.toFixed(2)}px, 0) rotate(${srot.toFixed(2)}deg)`
          }
        }

        // 3. 3D glass tilt + live specular sheen & Fresnel hotspot synced to mouse + scroll
        const surfaceEl = surfaceRefs.current[index]
        if (surfaceEl) {
          const dir = index % 2 === 0 ? 1 : -1
          // Combine mouse vector + scroll vector into unified studio light angle
          const lightX = Math.max(-1.25, Math.min(1.25, mx * 0.95 + sp * 0.72 * dir))
          const lightY = Math.max(-1.25, Math.min(1.25, my * 0.95 - sp * 0.85))

          const tiltY = lightX * 14
          const tiltX = -lightY * 12
          surfaceEl.style.transform = `perspective(680px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg)`

          const glintX = 50 + lightX * 44
          const glintY = 50 + lightY * 44
          const spotX = 50 + lightX * 36
          const spotY = 50 + lightY * 36
          const angle = item.sheenAngle + lightX * 26 + sp * 18 * dir
          const energy = Math.min(1, Math.hypot(lightX, lightY) * 0.62)
          const opacity = 0.28 + energy * 0.62
          const bright = 1 + energy * 0.14

          surfaceEl.style.setProperty('--glint-x', `${glintX.toFixed(1)}%`)
          surfaceEl.style.setProperty('--glint-y', `${glintY.toFixed(1)}%`)
          surfaceEl.style.setProperty('--spot-x', `${spotX.toFixed(1)}%`)
          surfaceEl.style.setProperty('--spot-y', `${spotY.toFixed(1)}%`)
          surfaceEl.style.setProperty('--glint-angle', `${angle.toFixed(1)}deg`)
          surfaceEl.style.setProperty('--glint-opacity', opacity.toFixed(3))
          surfaceEl.style.setProperty('--glint-bright', bright.toFixed(3))
        }
      })
    }

    const tick = () => {
      currMx += (targetMx - currMx) * 0.09
      currMy += (targetMy - currMy) * 0.09
      currScroll += (targetScroll - currScroll) * 0.14
      applyFrame()

      const stillMoving =
        Math.abs(targetMx - currMx) > 0.001 ||
        Math.abs(targetMy - currMy) > 0.001 ||
        Math.abs(targetScroll - currScroll) > 0.001

      if (stillMoving && !reducedMotionQuery.matches) {
        rafId = window.requestAnimationFrame(tick)
      } else {
        currMx = targetMx
        currMy = targetMy
        currScroll = targetScroll
        applyFrame()
        rafId = 0
      }
    }

    const ensureLoop = () => {
      if (!isAboutInView || reducedMotionQuery.matches) return
      if (!rafId) {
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
      document.documentElement.addEventListener('pointerleave', handlePointerLeave)
    }

    const detachActiveListeners = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId)
        rafId = 0
      }
      if (!activeListenersAttached) return
      activeListenersAttached = false
      window.removeEventListener('scroll', handleScroll)
      window.removeEventListener('pointermove', handlePointerMove)
      document.documentElement.removeEventListener('pointerleave', handlePointerLeave)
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

    return () => {
      observer.disconnect()
      detachActiveListeners()
      pointerQuery.removeEventListener('change', handlePreferenceChange)
      reducedMotionQuery.removeEventListener('change', handlePreferenceChange)
    }
  }, [])

  return (
    <section id="about" className="about-track" ref={trackRef} aria-labelledby="about-title">
      <div className="about flex items-center justify-center">
        {ABOUT_DECORATIONS.map((item, index) => (
          <FadeIn
            key={item.name}
            className={`decoration deco-${item.name}`}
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
                      } as CSSProperties
                    }
                  >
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
          <FadeIn y={40}>
            <h2 id="about-title" className="hero-heading section-title">
              About Me
            </h2>
          </FadeIn>
          <AnimatedText trackRef={trackRef} />
          <FadeIn delay={0.1} y={20} className="about-actions">
            <ContactButton onClick={onContact} />
            <button
              type="button"
              className="resume-button"
              aria-haspopup="dialog"
              onClick={onOpenResume}
            >
              <FileText size={16} aria-hidden="true" />
              <span>View Resume</span>
            </button>
          </FadeIn>
        </div>
      </div>
    </section>
  )
}
