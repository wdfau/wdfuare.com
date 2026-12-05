import { useEffect, useRef } from 'react'
import { MARQUEE_ROWS } from '../data/portfolio'

export function MarqueeSection() {
  const sectionRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const section = sectionRef.current
    if (!section) return

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const videos = Array.from(section.querySelectorAll<HTMLVideoElement>('video'))
    const inView = new Set<HTMLVideoElement>()

    const syncPlayback = () => {
      for (const video of videos) {
        if (document.hidden || reducedMotionQuery.matches || !inView.has(video)) {
          video.pause()
          continue
        }
        if (!video.hasAttribute('src') && video.dataset.src) {
          video.src = video.dataset.src
        }
        void video.play().catch(() => {})
      }
    }

    const visibilityObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const video = entry.target as HTMLVideoElement
          if (entry.isIntersecting) {
            inView.add(video)
          } else {
            inView.delete(video)
            video.pause()
          }
        }
        syncPlayback()
      },
      { rootMargin: '120px 0px' },
    )

    videos.forEach((video) => visibilityObserver.observe(video))

    const nativeScrollTimeline =
      CSS.supports('animation-timeline: scroll()') && CSS.supports('animation-range: 0% 100%')

    let rafId = 0
    const updatePosition = () => {
      rafId = 0
      if (!nativeScrollTimeline && !reducedMotionQuery.matches) {
        const travelHeight = window.innerHeight + section.offsetHeight
        const offset = Math.max(
          0,
          Math.min(travelHeight, window.innerHeight - section.getBoundingClientRect().top),
        )
        section.style.setProperty('--shift', `${offset * 0.3 - 200}px`)
      }
    }

    const handleScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updatePosition)
    }

    const handleResize = () => {
      section.style.setProperty('--travel', `${(window.innerHeight + section.offsetHeight) * 0.3}px`)
      updatePosition()
    }

    const resizeObserver = new ResizeObserver(handleResize)
    resizeObserver.observe(section)

    window.addEventListener('resize', handleResize)
    if (!nativeScrollTimeline) {
      window.addEventListener('scroll', handleScroll, { passive: true })
    }
    reducedMotionQuery.addEventListener('change', syncPlayback)
    document.addEventListener('visibilitychange', syncPlayback)
    handleResize()

    return () => {
      visibilityObserver.disconnect()
      resizeObserver.disconnect()
      if (rafId) window.cancelAnimationFrame(rafId)
      videos.forEach((video) => video.pause())
      window.removeEventListener('resize', handleResize)
      window.removeEventListener('scroll', handleScroll)
      reducedMotionQuery.removeEventListener('change', syncPlayback)
      document.removeEventListener('visibilitychange', syncPlayback)
    }
  }, [])

  return (
    <section className="marquee" ref={sectionRef} aria-label="Motion design gallery">
      {MARQUEE_ROWS.map((row, rowIndex) => (
        <div className={`marquee-row row-${rowIndex}`} key={rowIndex}>
          {[0, 1, 2].map((copy) => (
            <div
              className="marquee-group"
              key={copy}
              aria-hidden={copy !== 1 || undefined}
            >
              {row.map((title, itemIndex) => {
                const index = itemIndex + (rowIndex === 0 ? 1 : 12)
                const file = `./marquee/${String(index).padStart(2, '0')}`
                return (
                  <video
                    key={title}
                    className="marquee-tile"
                    aria-label={title}
                    width={420}
                    height={270}
                    muted
                    loop
                    playsInline
                    preload="none"
                    poster={`${file}.webp`}
                    data-src={`${file}.mp4`}
                    {...({ loading: 'lazy' } as Record<string, string>)}
                  />
                )
              })}
            </div>
          ))}
        </div>
      ))}
    </section>
  )
}
