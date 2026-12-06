import { useState, type PointerEvent as ReactPointerEvent } from 'react'
import { ArrowUp, Check, Copy } from 'lucide-react'
import { CONTACT_EMAIL, OWNER_NAME } from '../data/portfolio'
import { copyText } from '../utils/clipboard'
import { REDUCED_MOTION_QUERY, resetMagneticSurface, updateMagneticSurface } from '../utils/motion'
import { ContactButton } from './ContactButton'
import { FadeIn } from './FadeIn'

interface FooterSectionProps {
  onContact: () => void
}

export function FooterSection({ onContact }: FooterSectionProps) {
  const [copied, setCopied] = useState(false)

  const scrollToTop = () => {
    const reduced = window.matchMedia(REDUCED_MOTION_QUERY).matches
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
  }

  const handleCopyEmail = async () => {
    const ok = await copyText(CONTACT_EMAIL)
    if (!ok) return
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
  }

  return (
    <footer className="site-footer" aria-label="Footer">
      <div className="site-footer-inner">
        <FadeIn y={28} className="footer-cta">
          <p className="footer-eyebrow">Have a project in mind?</p>
          <h2 className="hero-heading footer-title">Let&apos;s Create</h2>
          <div className="footer-cta-actions">
            <ContactButton onClick={onContact} />
            <div className="footer-email-group">
              <a className="footer-email-link" href={`mailto:${CONTACT_EMAIL}`}>
                {CONTACT_EMAIL}
              </a>
              <button
                type="button"
                className={`footer-copy-btn ${copied ? 'is-copied' : ''}`}
                aria-label={copied ? 'Email copied' : `Copy ${CONTACT_EMAIL}`}
                title="Copy email"
                onClick={() => void handleCopyEmail()}
              >
                {copied ? (
                  <>
                    <Check size={15} aria-hidden="true" />
                    <span className="footer-copied-label" aria-live="polite">
                      Copied!
                    </span>
                  </>
                ) : (
                  <Copy size={15} aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </FadeIn>

        <div className="footer-bottom">
          <p className="footer-copy">
            © {new Date().getFullYear()} {OWNER_NAME} — UI/UX Designer &amp; Engineer
          </p>

          <nav aria-label="Footer navigation" className="footer-nav">
            <a href="#about">About</a>
            <a href="#capabilities">Capabilities</a>
            <a href="#projects">Projects</a>
            <button type="button" className="footer-nav-btn" onClick={onContact}>
              Contact
            </button>
          </nav>

          <button
            type="button"
            className="footer-top-btn"
            onPointerMove={(event: ReactPointerEvent<HTMLButtonElement>) =>
              updateMagneticSurface(event, 5, 3)
            }
            onPointerLeave={(event: ReactPointerEvent<HTMLButtonElement>) =>
              resetMagneticSurface(event.currentTarget)
            }
            onBlur={(event) => resetMagneticSurface(event.currentTarget)}
            onClick={scrollToTop}
          >
            <span>Back to top</span>
            <ArrowUp size={15} aria-hidden="true" />
          </button>
        </div>
      </div>
    </footer>
  )
}
