import { useEffect, useId, useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react'
import { Check, Copy, Mail, X } from 'lucide-react'
import { CONTACT_EMAIL, OWNER_NAME } from '../data/portfolio'
import { copyText } from '../utils/clipboard'
import { resetMagneticSurface, updateMagneticSurface } from '../utils/motion'
import { bindModalDialogFallbacks, closeTopLayerDialog } from '../utils/topLayerDialog'

interface ContactDialogProps {
  dialogRef: RefObject<HTMLDialogElement>
}

export function ContactDialog({ dialogRef }: ContactDialogProps) {
  const headingId = useId()
  const briefId = useId()
  const [brief, setBrief] = useState('')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    return bindModalDialogFallbacks(dialog)
  }, [dialogRef])

  const handleClose = () => {
    void closeTopLayerDialog(dialogRef.current)
  }

  const handleCopyEmail = async () => {
    const ok = await copyText(CONTACT_EMAIL)
    if (!ok) return
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
  }

  const mailtoHref = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
    `Reaching out to ${OWNER_NAME}`,
  )}&body=${encodeURIComponent(brief)}`

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog contact-dialog"
      aria-labelledby={headingId}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="contact-inner">
        <div className="contact-header">
          <h2 id={headingId} className="hero-heading">
            Contact Me
          </h2>
          <button
            type="button"
            className="dialog-close"
            aria-label="Close contact dialog"
            onClick={handleClose}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="contact-email-bar">
          <span className="contact-email-text">
            <Mail size={16} aria-hidden="true" />
            {CONTACT_EMAIL}
          </span>
          <button
            type="button"
            className={`contact-copy-btn ${copied ? 'is-copied' : ''}`}
            onClick={() => void handleCopyEmail()}
          >
            {copied ? (
              <>
                <Check size={14} aria-hidden="true" />
                Copied!
              </>
            ) : (
              <>
                <Copy size={14} aria-hidden="true" />
                Copy
              </>
            )}
          </button>
        </div>

        <label htmlFor={briefId}>Your message</label>
        <textarea
          id={briefId}
          value={brief}
          onChange={(event) => setBrief(event.target.value)}
          placeholder="Tell me about your team, the role, or what we could build together…"
        />

        <p className="contact-hint">
          Opens a pre-filled draft in your email app, or copy the address above directly.
        </p>

        <div className="contact-actions">
          <a
            className="contact-button"
            href={mailtoHref}
            onPointerMove={(event: ReactPointerEvent<HTMLAnchorElement>) =>
              updateMagneticSurface(event, 6, 4)
            }
            onPointerLeave={(event: ReactPointerEvent<HTMLAnchorElement>) =>
              resetMagneticSurface(event.currentTarget)
            }
            onBlur={(event) => resetMagneticSurface(event.currentTarget)}
          >
            <span className="contact-button-label">Open Email Draft</span>
          </a>
        </div>
      </div>
    </dialog>
  )
}
