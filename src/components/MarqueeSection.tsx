import { useEffect, useId, useRef, useState } from 'react'
import { ArrowUpRight, X } from 'lucide-react'
import { MARQUEE_LAB_ROWS, type MarqueeLabItem } from '../data/portfolio'
import {
  bindModalDialogFallbacks,
  closeTopLayerDialog,
  openTopLayerDialog,
} from '../utils/topLayerDialog'

export function MarqueeSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const headingId = useId()
  const [activeLab, setActiveLab] = useState<MarqueeLabItem | null>(null)
  const isLabOpenRef = useRef(false)
  const syncPlaybackRef = useRef<() => void>(() => {})

  useEffect(() => {
    isLabOpenRef.current = activeLab !== null
    syncPlaybackRef.current()
  }, [activeLab])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    const unbind = bindModalDialogFallbacks(dialog)
    const handleClose = () => {
      setActiveLab(null)
    }
    dialog.addEventListener('close', handleClose)
    return () => {
      unbind()
      dialog.removeEventListener('close', handleClose)
    }
  }, [])

  useEffect(() => {
    const section = sectionRef.current
    if (!section) return

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const videos = Array.from(section.querySelectorAll<HTMLVideoElement>('video'))
    const inView = new Set<HTMLVideoElement>()

    const syncPlayback = () => {
      for (const video of videos) {
        if (
          document.hidden ||
          reducedMotionQuery.matches ||
          isLabOpenRef.current ||
          !inView.has(video)
        ) {
          video.pause()
          continue
        }
        if (!video.hasAttribute('src') && video.dataset.src) {
          video.src = video.dataset.src
        }
        void video.play().catch(() => {})
      }
    }
    syncPlaybackRef.current = syncPlayback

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
      syncPlaybackRef.current = () => {}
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

  const openLab = (item: MarqueeLabItem) => {
    setActiveLab(item)
    openTopLayerDialog(dialogRef.current)
  }

  const closeLab = () => {
    void closeTopLayerDialog(dialogRef.current)
  }

  return (
    <section
      className="marquee"
      ref={sectionRef}
      aria-label="Style explorations and interactive experiments"
    >
      <div className="marquee-meta">
        <span className="marquee-eyebrow">STYLE EXPLORATIONS · 07 INTERACTIVE LABS</span>
        <span className="marquee-hint">点击任意卡片在线试玩</span>
      </div>

      {MARQUEE_LAB_ROWS.map((row, rowIndex) => (
        <div className={`marquee-row row-${rowIndex}`} key={rowIndex}>
          {[0, 1, 2].map((copy) => (
            <div
              className="marquee-group"
              key={copy}
              aria-hidden={copy !== 1 || undefined}
            >
              {row.map((item) => (
                <button
                  key={`${copy}-${item.id}`}
                  type="button"
                  className="marquee-tile-btn"
                  tabIndex={copy === 1 ? 0 : -1}
                  aria-label={`Try interactive lab ${item.labNumber}: ${item.title} (${item.variant})`}
                  onClick={() => openLab(item)}
                >
                  {item.video ? (
                    <video
                      className="marquee-tile"
                      width={420}
                      height={270}
                      muted
                      loop
                      playsInline
                      preload="none"
                      poster={item.poster}
                      data-src={item.video}
                      {...({ loading: 'lazy' } as Record<string, string>)}
                    />
                  ) : (
                    <img
                      className="marquee-tile"
                      src={item.poster}
                      alt={`${item.title} — ${item.variant}`}
                      width={420}
                      height={270}
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                    />
                  )}
                  <span className="marquee-tile-badge" aria-hidden="true">
                    <span className="marquee-tile-info">
                      <span className="marquee-tile-num">{item.labNumber}</span>
                      <span className="marquee-tile-title">{item.title}</span>
                      <span className="marquee-tile-tag">{item.styleTag}</span>
                    </span>
                    <span className="marquee-tile-cta">
                      <span>Play</span>
                      <ArrowUpRight size={13} />
                    </span>
                  </span>
                </button>
              ))}
            </div>
          ))}
        </div>
      ))}

      <dialog
        ref={dialogRef}
        className="modal-dialog lab-dialog"
        aria-labelledby={headingId}
        {...({ closedby: 'any' } as Record<string, string>)}
      >
        {activeLab && (
          <div className="lab-dialog-shell">
            <header className="lab-dialog-bar">
              <div className="lab-dialog-heading">
                <span className="lab-dialog-pill">
                  LAB {activeLab.labNumber} · {activeLab.styleTag}
                </span>
                <div className="lab-dialog-title-row">
                  <h2 id={headingId}>{activeLab.title}</h2>
                  <p className="lab-dialog-summary">{activeLab.summary}</p>
                </div>
              </div>

              <div className="lab-dialog-actions">
                <a
                  className="work-viewer-demo"
                  href={activeLab.labUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span>新窗口打开</span>
                  <ArrowUpRight size={16} aria-hidden="true" />
                </a>
                <button
                  type="button"
                  className="work-viewer-button"
                  aria-label={`Close ${activeLab.title} preview`}
                  onClick={closeLab}
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </div>
            </header>

            <div className="lab-dialog-stage">
              <iframe
                key={activeLab.labUrl}
                className="lab-dialog-frame"
                src={activeLab.labUrl}
                title={`${activeLab.title} — Interactive Lab ${activeLab.labNumber}`}
                allow="microphone; autoplay"
              />
            </div>
          </div>
        )}
      </dialog>
    </section>
  )
}
