import { useEffect, useRef } from 'react'
import { HERO_PORTRAIT, NAV_LINKS, OWNER_NAME } from '../data/portfolio'
import { ContactButton } from './ContactButton'
import { FadeIn } from './FadeIn'

interface HeroSectionProps {
  onContact: () => void
}

function HeroPortrait() {
  const anchorRef = useRef<HTMLDivElement>(null)
  const moverRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const pointerQuery = window.matchMedia(
      '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)',
    )
    const mover = moverRef.current
    if (!mover) return

    const reset = () => {
      mover.style.transitionDuration = '0.6s'
      mover.style.transform = 'translate3d(0, 0, 0)'
    }

    const handlePointerMove = (event: PointerEvent) => {
      if (!pointerQuery.matches) return
      const anchor = anchorRef.current
      if (!anchor) return
      const box = anchor.getBoundingClientRect()
      const dx = event.clientX - (box.left + box.width / 2)
      const dy = event.clientY - (box.top + box.height / 2)

      if (Math.abs(dx) >= box.width / 2 + 150 || Math.abs(dy) >= box.height / 2 + 150) {
        reset()
        return
      }

      mover.style.transitionDuration = '0.3s'
      mover.style.transform = `translate3d(${dx / 3}px, ${dy / 3}px, 0)`
    }

    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', reset)
    pointerQuery.addEventListener('change', reset)

    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      document.documentElement.removeEventListener('pointerleave', reset)
      pointerQuery.removeEventListener('change', reset)
    }
  }, [])

  return (
    <div ref={anchorRef} className="portrait-anchor">
      <FadeIn immediate delay={0.45} y={28}>
        <div ref={moverRef} className="portrait-mover">
          <img
            src={HERO_PORTRAIT.src}
            alt={HERO_PORTRAIT.alt}
            width={HERO_PORTRAIT.width}
            height={HERO_PORTRAIT.height}
            fetchPriority="high"
            draggable={false}
          />
        </div>
      </FadeIn>
    </div>
  )
}

export function HeroSection({ onContact }: HeroSectionProps) {
  return (
    <header id="top" className="hero">
      <FadeIn immediate className="hero-nav" y={-20}>
        <nav aria-label="Main navigation" className="hero-nav-grid uppercase">
          {NAV_LINKS.map((item) =>
            item.action === 'contact' ? (
              <button key={item.label} type="button" onClick={onContact}>
                {item.label}
              </button>
            ) : (
              <a key={item.label} href={item.href}>
                {item.label}
              </a>
            ),
          )}
        </nav>
      </FadeIn>

      <div className="headline-wrap">
        <FadeIn immediate delay={0.12} y={36}>
          <h1 className="hero-heading">Hi, I&apos;m {OWNER_NAME}</h1>
        </FadeIn>
      </div>

      <HeroPortrait />

      <div className="hero-bottom flex items-end justify-between">
        <FadeIn immediate delay={0.28} y={20}>
          <p>A UI/UX designer &amp; engineer crafting striking and unforgettable projects</p>
        </FadeIn>
        <FadeIn immediate delay={0.38} y={20}>
          <ContactButton onClick={onContact} />
        </FadeIn>
      </div>
    </header>
  )
}
