import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { AlertCircle, ArrowUpRight, ChevronLeft, ChevronRight, RefreshCw, X } from 'lucide-react'
import { MARQUEE_LAB_ROWS, type MarqueeLabItem } from '../data/portfolio'
import { canUseFinePointerMotion } from '../utils/motion'
import {
  bindModalDialogFallbacks,
  closeTopLayerDialog,
  openTopLayerDialog,
} from '../utils/topLayerDialog'

const SHOWROOM_LABS: MarqueeLabItem[] = (() => {
  const byNumber = new Map<string, MarqueeLabItem>()
  for (const item of MARQUEE_LAB_ROWS.flat()) {
    const existing = byNumber.get(item.labNumber)
    if (!existing || (item.id.endsWith('-a') && !existing.id.endsWith('-a'))) {
      byNumber.set(item.labNumber, item)
    }
  }
  return Array.from(byNumber.values()).sort((a, b) => a.labNumber.localeCompare(b.labNumber))
})()

export function MarqueeSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const headingId = useId()
  const [activeLab, setActiveLab] = useState<MarqueeLabItem | null>(null)
  const [labLoadState, setLabLoadState] = useState<'loading' | 'ready' | 'slow' | 'error'>('loading')
  const [labRetryKey, setLabRetryKey] = useState(0)
  const [keyboardRow, setKeyboardRow] = useState<number | null>(null)
  const isLabOpenRef = useRef(false)
  const syncPlaybackRef = useRef<() => void>(() => {})

  useEffect(() => {
    isLabOpenRef.current = activeLab !== null
    syncPlaybackRef.current()

    if (!activeLab) return
    setLabLoadState('loading')
    const slowTimer = window.setTimeout(() => {
      setLabLoadState((current) => (current === 'loading' ? 'slow' : current))
    }, 7500)
    return () => window.clearTimeout(slowTimer)
  }, [activeLab, labRetryKey])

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
      CSS.supports('animation-timeline: view()') && CSS.supports('animation-range: entry')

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
    setLabRetryKey(0)
    setLabLoadState('loading')
    setActiveLab(item)
    openTopLayerDialog(dialogRef.current)
  }

  const switchLab = (item: MarqueeLabItem) => {
    if (activeLab && activeLab.labNumber === item.labNumber) return
    setLabRetryKey(0)
    setLabLoadState('loading')
    setActiveLab(item)
  }

  const stepLab = (delta: number) => {
    if (!activeLab || SHOWROOM_LABS.length === 0) return
    const currentIdx = Math.max(
      0,
      SHOWROOM_LABS.findIndex((lab) => lab.labNumber === activeLab.labNumber),
    )
    const nextIdx = (currentIdx + delta + SHOWROOM_LABS.length) % SHOWROOM_LABS.length
    switchLab(SHOWROOM_LABS[nextIdx])
  }

  const activeShowroomIndex = activeLab
    ? Math.max(
        0,
        SHOWROOM_LABS.findIndex((lab) => lab.labNumber === activeLab.labNumber),
      )
    : 0

  const retryLab = () => {
    setLabLoadState('loading')
    setLabRetryKey((count) => count + 1)
  }

  const closeLab = () => {
    void closeTopLayerDialog(dialogRef.current)
  }

  const handleLabIframeLoad = () => {
    const iframe = iframeRef.current
    if (!iframe) {
      setLabLoadState('ready')
      return
    }

    try {
      const doc = iframe.contentDocument
      if (doc) {
        const title = (doc.title || '').trim().toLowerCase()
        const isNotFound =
          title.includes('404') ||
          title.includes('page not found') ||
          Boolean(doc.querySelector('.error-code, [data-error-page]')) ||
          !doc.body ||
          doc.body.children.length === 0
        if (isNotFound) {
          setLabLoadState('error')
          return
        }
      }
    } catch {
      // Cross-origin or local file:// mode prevents reading contentDocument; allow normal display
    }

    setLabLoadState('ready')
  }

  const handleTilePointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!canUseFinePointerMotion()) return
    const btn = event.currentTarget
    const rect = btn.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    const px = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width))
    const py = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height))
    const nx = px * 2 - 1
    const ny = py * 2 - 1
    const rotY = nx * 2.6
    const rotX = -ny * 2.1
    btn.style.setProperty('--tile-rx', `${rotX.toFixed(2)}deg`)
    btn.style.setProperty('--tile-ry', `${rotY.toFixed(2)}deg`)
    btn.style.setProperty('--tile-px', nx.toFixed(3))
    btn.style.setProperty('--tile-py', ny.toFixed(3))
    btn.style.setProperty('--sheen-x', `${(px * 100).toFixed(1)}%`)
    btn.style.setProperty('--sheen-y', `${(py * 100).toFixed(1)}%`)
  }

  const handleTilePointerLeave = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const btn = event.currentTarget
    btn.style.setProperty('--tile-rx', '0deg')
    btn.style.setProperty('--tile-ry', '0deg')
    btn.style.setProperty('--tile-px', '0')
    btn.style.setProperty('--tile-py', '0')
    btn.style.removeProperty('--sheen-x')
    btn.style.removeProperty('--sheen-y')
  }

  return (
    <section
      className="marquee"
      ref={sectionRef}
      aria-label="Style explorations and interactive experiments"
    >
      <div className="marquee-meta">
        <span className="marquee-eyebrow">STYLE EXPLORATIONS · 07 INTERACTIVE LABS</span>
        <span className="marquee-hint">CLICK ANY CARD TO PLAY</span>
      </div>

      {MARQUEE_LAB_ROWS.map((row, rowIndex) => (
        <div
          key={rowIndex}
          className={`marquee-track ${keyboardRow === rowIndex ? 'is-keyboard-nav' : ''}`}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
              setKeyboardRow((current) => (current === rowIndex ? null : current))
            }
          }}
        >
          <div className={`marquee-row row-${rowIndex}`}>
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
                    onFocus={(event) => {
                      const button = event.currentTarget
                      if (button.matches(':focus-visible')) {
                        setKeyboardRow(rowIndex)
                        window.requestAnimationFrame(() => {
                          button.scrollIntoView({
                            behavior: 'auto',
                            inline: 'center',
                            block: 'nearest',
                          })
                        })
                      }
                    }}
                    onPointerMove={handleTilePointerMove}
                    onPointerLeave={handleTilePointerLeave}
                    onPointerCancel={handleTilePointerLeave}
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
                    <span className="marquee-tile-sheen" aria-hidden="true" />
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
        </div>
      ))}

      <dialog
        ref={dialogRef}
        className="modal-dialog lab-dialog"
        aria-labelledby={headingId}
        {...({ closedby: 'any' } as Record<string, string>)}
        onKeyDown={(event) => {
          if (event.altKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
            event.preventDefault()
            stepLab(event.key === 'ArrowLeft' ? -1 : 1)
          }
        }}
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

              <div className="lab-switcher" role="group" aria-label="切换交互实验">
                <button
                  type="button"
                  className="lab-switcher-arrow"
                  aria-label="上一个交互实验"
                  title="上一个实验 (Alt + ←)"
                  onClick={() => stepLab(-1)}
                >
                  <ChevronLeft size={15} aria-hidden="true" />
                </button>

                <div className="lab-switcher-pills">
                  {SHOWROOM_LABS.map((lab) => {
                    const isActive = lab.labNumber === activeLab.labNumber
                    return (
                      <button
                        key={lab.labNumber}
                        type="button"
                        className={`lab-switcher-pill ${isActive ? 'is-active' : ''}`}
                        aria-label={`切换到 LAB ${lab.labNumber}: ${lab.title}`}
                        aria-pressed={isActive}
                        title={`${lab.labNumber} · ${lab.title}`}
                        onClick={() => switchLab(lab)}
                      >
                        {lab.labNumber}
                      </button>
                    )
                  })}
                </div>

                <span className="lab-switcher-compact" aria-live="polite">
                  {SHOWROOM_LABS[activeShowroomIndex]?.labNumber ?? activeLab.labNumber} /{' '}
                  {String(SHOWROOM_LABS.length).padStart(2, '0')}
                </span>

                <button
                  type="button"
                  className="lab-switcher-arrow"
                  aria-label="下一个交互实验"
                  title="下一个实验 (Alt + →)"
                  onClick={() => stepLab(1)}
                >
                  <ChevronRight size={15} aria-hidden="true" />
                </button>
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
              <div
                className={`lab-loader ${labLoadState === 'ready' ? 'is-ready' : ''} ${labLoadState === 'error' ? 'is-error' : ''}`}
                aria-hidden={labLoadState === 'ready'}
              >
                <img
                  className="lab-loader-backdrop"
                  src={activeLab.poster}
                  alt=""
                  aria-hidden="true"
                />
                <div className="lab-loader-card" role="status" aria-live="polite">
                  {labLoadState === 'error' ? (
                    <div className="edge-error-icon" aria-hidden="true">
                      <AlertCircle size={26} />
                    </div>
                  ) : (
                    <div className="orbital-loader" aria-hidden="true">
                      <span className="orbital-loader-outer" />
                      <span className="orbital-loader-inner" />
                      <span className="orbital-loader-core" />
                    </div>
                  )}

                  <p className="lab-loader-kicker">
                    LAB {activeLab.labNumber} · {activeLab.styleTag}
                  </p>
                  <p className="lab-loader-title">
                    {labLoadState === 'error'
                      ? `${activeLab.title} 加载失败`
                      : labLoadState === 'slow'
                        ? `正在加载 ${activeLab.title}，当前网络稍慢…`
                        : `正在启动 ${activeLab.title}…`}
                  </p>

                  {labLoadState !== 'error' && (
                    <div className="lab-loader-bar" aria-hidden="true">
                      <span className="lab-loader-bar-fill" />
                    </div>
                  )}

                  {(labLoadState === 'slow' || labLoadState === 'error') && (
                    <div className="edge-actions">
                      <button type="button" className="edge-btn" onClick={retryLab}>
                        <RefreshCw size={14} aria-hidden="true" />
                        <span>重新加载</span>
                      </button>
                      <a
                        className="edge-btn edge-btn--accent"
                        href={activeLab.labUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <span>新窗口直接打开</span>
                        <ArrowUpRight size={14} aria-hidden="true" />
                      </a>
                    </div>
                  )}
                </div>
              </div>

              <iframe
                ref={iframeRef}
                key={`${activeLab.labUrl}-${labRetryKey}`}
                className={`lab-dialog-frame ${labLoadState === 'ready' ? 'is-ready' : ''}`}
                src={activeLab.labUrl}
                title={`${activeLab.title} — Interactive Lab ${activeLab.labNumber}`}
                allow="microphone; autoplay"
                onLoad={handleLabIframeLoad}
                onError={() => setLabLoadState('error')}
              />
            </div>
          </div>
        )}
      </dialog>
    </section>
  )
}
