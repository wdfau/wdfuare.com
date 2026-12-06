import type { ButtonHTMLAttributes, PointerEvent } from 'react'
import { resetMagneticSurface, updateMagneticSurface } from '../utils/motion'

interface ContactButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label?: string
}

export function ContactButton({
  label = 'Contact Me',
  className = '',
  type = 'button',
  onPointerMove,
  onPointerLeave,
  onBlur,
  ...rest
}: ContactButtonProps) {
  const handlePointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    updateMagneticSurface(event, 7, 5)
    onPointerMove?.(event)
  }

  const handlePointerLeave = (event: PointerEvent<HTMLButtonElement>) => {
    resetMagneticSurface(event.currentTarget)
    onPointerLeave?.(event)
  }

  return (
    <button
      type={type}
      className={`contact-button ${className}`.trim()}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onBlur={(event) => {
        resetMagneticSurface(event.currentTarget)
        onBlur?.(event)
      }}
      {...rest}
    >
      <span className="contact-button-label">{label}</span>
    </button>
  )
}
