import { motion, useReducedMotion, type HTMLMotionProps } from 'framer-motion'
import type { ComponentType, CSSProperties, ReactNode } from 'react'

type HtmlTag = keyof HTMLElementTagNameMap
type CachedMotionTag = ComponentType<HTMLMotionProps<'div'>>

const motionTagCache = new Map<HtmlTag, CachedMotionTag>()

function getMotionTag(tag: HtmlTag): CachedMotionTag {
  let cached = motionTagCache.get(tag)
  if (!cached) {
    cached = motion.create(tag) as unknown as CachedMotionTag
    motionTagCache.set(tag, cached)
  }
  return cached
}

export interface FadeInProps {
  children: ReactNode
  as?: HtmlTag
  className?: string
  style?: CSSProperties
  delay?: number
  duration?: number
  x?: number
  y?: number
  /** Use immediate mount animation for above-the-fold hero elements so resize never leaves them hidden. */
  immediate?: boolean
}

export function FadeIn({
  children,
  as = 'div',
  className,
  style,
  delay = 0,
  duration = 0.7,
  x = 0,
  y = 30,
  immediate = false,
}: FadeInProps) {
  const prefersReducedMotion = useReducedMotion()
  const MotionTag = getMotionTag(as)

  if (prefersReducedMotion) {
    return (
      <MotionTag className={className} style={style}>
        {children}
      </MotionTag>
    )
  }

  const transition = {
    duration,
    delay,
    ease: [0.25, 0.1, 0.25, 1] as const,
  }

  if (immediate) {
    return (
      <MotionTag
        className={className}
        style={style}
        initial={{ opacity: 0, x, y }}
        animate={{ opacity: 1, x: 0, y: 0 }}
        transition={transition}
      >
        {children}
      </MotionTag>
    )
  }

  return (
    <MotionTag
      className={className}
      style={style}
      initial={{ opacity: 0, x, y }}
      whileInView={{ opacity: 1, x: 0, y: 0 }}
      viewport={{ once: true, margin: '50px', amount: 0 }}
      transition={transition}
    >
      {children}
    </MotionTag>
  )
}
