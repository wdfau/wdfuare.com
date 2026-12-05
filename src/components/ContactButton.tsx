import type { ButtonHTMLAttributes } from 'react'

interface ContactButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label?: string
}

export function ContactButton({
  label = 'Contact Me',
  className = '',
  type = 'button',
  ...rest
}: ContactButtonProps) {
  return (
    <button
      type={type}
      className={`contact-button ${className}`.trim()}
      {...rest}
    >
      {label}
    </button>
  )
}
