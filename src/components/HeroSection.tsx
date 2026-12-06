import { useRef } from 'react'
import { NAV_LINKS, OWNER_NAME } from '../data/portfolio'
import { ContactButton } from './ContactButton'
import { FadeIn } from './FadeIn'
import { HeroPortraitCanvas } from './HeroPortraitCanvas'

interface HeroSectionProps {
  onContact: () => void
}

export function HeroSection({ onContact }: HeroSectionProps) {
  const heroRef = useRef<HTMLElement>(null)
  const anchorRef = useRef<HTMLDivElement>(null)
  const moverRef = useRef<HTMLDivElement>(null)
  const headlineDepthRef = useRef<HTMLDivElement>(null)

  return (
    <header id="top" className="hero" ref={heroRef}>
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
        <div ref={headlineDepthRef} className="headline-depth">
          <FadeIn immediate delay={0.12} y={36}>
            <h1 className="hero-heading">Hi, I&apos;m {OWNER_NAME}</h1>
          </FadeIn>
        </div>
      </div>

      <div ref={anchorRef} className="portrait-anchor">
        <FadeIn immediate delay={0.45} y={28}>
          <div ref={moverRef} className="portrait-mover">
            <HeroPortraitCanvas
              heroRef={heroRef}
              anchorRef={anchorRef}
              moverRef={moverRef}
              headlineDepthRef={headlineDepthRef}
            />
          </div>
        </FadeIn>
      </div>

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
