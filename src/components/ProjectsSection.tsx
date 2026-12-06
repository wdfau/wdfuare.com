import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from 'framer-motion'
import { AlertCircle, ArrowUpRight, ChevronLeft, ChevronRight, Download, ExternalLink, RefreshCw, Sparkles, X } from 'lucide-react'
import { PROJECTS, type ProjectCoverTile, type ProjectItem } from '../data/portfolio'
import { canUseFinePointerMotion } from '../utils/motion'
import {
  bindModalDialogFallbacks,
  closeTopLayerDialog,
  openTopLayerDialog,
} from '../utils/topLayerDialog'
import { FadeIn } from './FadeIn'

const DESKTOP_DECK_QUERY = '(min-width: 640px) and (min-height: 521px)'

interface ProjectCardProps {
  project: ProjectItem
  index: number
  total: number
  progress: MotionValue<number>
  isDesktopDeck: boolean
  onContact: () => void
}

function getSlideDotTip(index: number, caption: string): string {
  const num = String(index + 1).padStart(2, '0')
  const parts = caption.split('·').map((part) => part.trim()).filter(Boolean)
  if (parts.length === 0) return num
  if (parts[0].startsWith('Challenge') && parts[1]) {
    const shortSub = parts[1].split('：')[0].trim()
    return `${num} · ${shortSub}`
  }
  return `${num} · ${parts[0]}`
}

function ProjectCard({
  project,
  index,
  total,
  progress,
  isDesktopDeck,
  onContact,
}: ProjectCardProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const viewerImgRef = useRef<HTMLImageElement>(null)
  const headingId = useId()
  const [selected, setSelected] = useState(0)
  const [slideDir, setSlideDir] = useState<-1 | 0 | 1>(0)
  const [isViewerOpen, setIsViewerOpen] = useState(false)
  const [imgStatus, setImgStatus] = useState<'loading' | 'loaded' | 'error'>('loading')
  const [imgRetryKey, setImgRetryKey] = useState(0)
  const touchStartRef = useRef<{ x: number; y: number } | null>(null)
  const prefersReducedMotion = useReducedMotion()

  const depthRank = total - index - 1
  const targetScale = 1 - depthRank * 0.04
  const scale = useTransform(progress, [index / total, 1], [1, targetScale])
  const rotateX = useTransform(progress, [index / total, 1], [0, -depthRank * 2.8])
  const recedeY = useTransform(progress, [index / total, 1], [0, -depthRank * 14])
  const targetDim = depthRank * 0.24
  const dimOpacity = useTransform(progress, [index / total, 1], [0, targetDim])
  const useDeck3D = !prefersReducedMotion && isDesktopDeck && depthRank > 0

  const handleCoverPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!canUseFinePointerMotion()) return
    const tile = event.currentTarget
    const rect = tile.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    const px = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width))
    const py = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height))
    tile.style.setProperty('--tile-px', (px * 2 - 1).toFixed(3))
    tile.style.setProperty('--tile-py', (py * 2 - 1).toFixed(3))
    tile.style.setProperty('--sheen-x', `${(px * 100).toFixed(1)}%`)
    tile.style.setProperty('--sheen-y', `${(py * 100).toFixed(1)}%`)
  }

  const handleCoverPointerLeave = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const tile = event.currentTarget
    tile.style.setProperty('--tile-px', '0')
    tile.style.setProperty('--tile-py', '0')
    tile.style.removeProperty('--sheen-x')
    tile.style.removeProperty('--sheen-y')
  }

  const handleDioramaPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!canUseFinePointerMotion()) return
    const stage = event.currentTarget
    const rect = stage.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    const nx = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1))
    const ny = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height) * 2 - 1))
    stage.style.setProperty('--cs-x', nx.toFixed(3))
    stage.style.setProperty('--cs-y', ny.toFixed(3))
  }

  const handleDioramaPointerLeave = (event: ReactPointerEvent<HTMLDivElement>) => {
    const stage = event.currentTarget
    stage.style.setProperty('--cs-x', '0')
    stage.style.setProperty('--cs-y', '0')
  }

  const galleryImages = project.images ?? []
  const cardCovers: ProjectCoverTile[] =
    project.covers ??
    galleryImages.slice(0, 3).map((image, i) => ({
      src: image.src,
      alt: image.alt,
      width: image.width,
      height: image.height,
      slideIndex: i,
    }))

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    const unbind = bindModalDialogFallbacks(dialog)
    const handleDialogClose = () => {
      setIsViewerOpen(false)
    }
    dialog.addEventListener('close', handleDialogClose)
    return () => {
      unbind()
      dialog.removeEventListener('close', handleDialogClose)
    }
  }, [])

  const changeImage = (direction: number) => {
    if (galleryImages.length === 0) return
    setSlideDir(direction > 0 ? 1 : -1)
    setSelected((current) => (current + direction + galleryImages.length) % galleryImages.length)
  }

  const openPreview = (startIndex = 0) => {
    if (galleryImages.length === 0) return
    setSlideDir(0)
    setSelected(startIndex)
    setIsViewerOpen(true)
    openTopLayerDialog(dialogRef.current)
  }

  const closePreview = () => {
    void closeTopLayerDialog(dialogRef.current)
  }

  const activeImage = galleryImages[selected]

  useEffect(() => {
    if (!isViewerOpen || !activeImage) return
    const imgEl = viewerImgRef.current
    if (imgEl && imgEl.complete && imgEl.naturalWidth > 0) {
      setImgStatus('loaded')
    } else {
      setImgStatus('loading')
    }
  }, [isViewerOpen, selected, imgRetryKey, activeImage])

  useEffect(() => {
    if (!isViewerOpen || galleryImages.length <= 1) return
    const totalSlides = galleryImages.length
    const neighbors = [
      galleryImages[(selected + 1) % totalSlides],
      galleryImages[(selected - 1 + totalSlides) % totalSlides],
    ]
    const preloaded = neighbors.map((slide) => {
      const img = new Image()
      img.decoding = 'async'
      img.src = slide.src
      return img
    })
    return () => {
      preloaded.length = 0
    }
  }, [isViewerOpen, selected, galleryImages])

  return (
    <article
      className="work-card-slot"
      style={{ top: `calc(var(--work-sticky-top) + ${index * 28}px)`, zIndex: index + 1 }}
    >
      <motion.div
        className={`work-card work-card--${project.status}`}
        style={
          useDeck3D
            ? { scale, rotateX, y: recedeY, transformPerspective: 1400 }
            : undefined
        }
      >
        <header className="work-card-header">
          <span className="work-number" aria-hidden="true">
            {project.number}
          </span>
          <div className="work-project-name">
            <p>
              {project.category} · {project.year}
            </p>
            <h3>{project.title}</h3>
          </div>

          {project.status === 'active' && (
            <button
              className="work-live"
              type="button"
              aria-haspopup="dialog"
              aria-label={`View details for ${project.title}`}
              onClick={() => openPreview(0)}
            >
              View Details
            </button>
          )}

          {project.status === 'empty' && (
            <span className="work-pill-muted" aria-label="Reserved project slot">
              Slot Open
            </span>
          )}

          {project.status === 'coming-soon' && (
            <button
              className="work-live work-live--subtle"
              type="button"
              onClick={onContact}
            >
              Stay Tuned
            </button>
          )}
        </header>

        {project.status === 'active' && (
          <div className="work-collage work-collage--covers">
            {cardCovers.map((cover, coverIndex) => (
              <button
                key={`${cover.src}-${coverIndex}`}
                type="button"
                className="work-collage-tile"
                aria-label={`Open ${project.title} slide ${cover.slideIndex + 1} of ${galleryImages.length}`}
                onPointerMove={handleCoverPointerMove}
                onPointerLeave={handleCoverPointerLeave}
                onPointerCancel={handleCoverPointerLeave}
                onClick={() => openPreview(cover.slideIndex)}
              >
                <picture>
                  {cover.mobileSrc && (
                    <source
                      media="(max-width: 767px)"
                      srcSet={cover.mobileSrc}
                      type="image/webp"
                    />
                  )}
                  <img
                    src={cover.src}
                    alt={cover.alt}
                    width={cover.width}
                    height={cover.height}
                    style={cover.objectPosition ? { objectPosition: cover.objectPosition } : undefined}
                    loading="lazy"
                    fetchPriority="low"
                    decoding="async"
                    draggable={false}
                  />
                </picture>
                <span className="work-collage-tile-chip" aria-hidden="true">
                  <span>
                    {String(cover.slideIndex + 1).padStart(2, '0')} /{' '}
                    {String(galleryImages.length).padStart(2, '0')}
                  </span>
                  <ArrowUpRight size={13} />
                </span>
              </button>
            ))}
          </div>
        )}

        {project.status === 'empty' && (
          <div className="work-collage work-collage--empty" aria-label="Project 01 reserved layout">
            <div className="work-empty-slot">
              <span className="work-empty-tag">01 / COVER</span>
              <span className="work-empty-hint">待填入封面图</span>
            </div>
            <div className="work-empty-slot">
              <span className="work-empty-tag">02 / FLOW</span>
              <span className="work-empty-hint">待填入交互流程</span>
            </div>
            <div className="work-empty-slot work-empty-slot--main">
              <span className="work-empty-tag">03 / CASE STUDY PREVIEW</span>
              <p className="work-empty-copy">
                项目 01 展示位已留空，可直接替换项目标题、简介与 3 张高分辨率界面展示图。
              </p>
            </div>
          </div>
        )}

        {project.status === 'coming-soon' && (
          <div
            className="work-coming-soon"
            onPointerMove={handleDioramaPointerMove}
            onPointerLeave={handleDioramaPointerLeave}
            onPointerCancel={handleDioramaPointerLeave}
          >
            <div className="work-coming-soon-glow" aria-hidden="true" />
            <div className="work-coming-soon-badge">
              <Sparkles size={15} aria-hidden="true" />
              <span>IN PROGRESS · {project.year}</span>
            </div>
            <p className="hero-heading work-coming-soon-word" aria-hidden="true">
              COMING SOON
            </p>
            <p className="work-coming-soon-desc">
              New interactive design case study currently being crafted — 敬请期待
            </p>
          </div>
        )}

        {!prefersReducedMotion && targetDim > 0 && (
          <motion.div
            className="work-card-scrim"
            aria-hidden="true"
            style={{ opacity: dimOpacity }}
          />
        )}
      </motion.div>

      {project.status === 'active' && activeImage && (
        <dialog
          className="modal-dialog work-viewer"
          ref={dialogRef}
          aria-labelledby={headingId}
          {...({ closedby: 'any' } as Record<string, string>)}
          onKeyDown={(event) => {
            if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
              event.preventDefault()
              changeImage(event.key === 'ArrowLeft' ? -1 : 1)
            }
          }}
        >
          <div className="work-viewer-bar">
            <div>
              <p className="work-viewer-meta">
                {project.category} · {project.year}
              </p>
              <h2 id={headingId}>{project.title}</h2>
            </div>

            <div className="work-viewer-actions">
              {project.demoUrl && (
                <a
                  className="work-viewer-demo"
                  href={project.demoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span>{project.demoLabel ?? 'Live Demo'}</span>
                  <ArrowUpRight size={16} aria-hidden="true" />
                </a>
              )}
              <button
                type="button"
                className="work-viewer-button"
                aria-label={`Close ${project.title} preview`}
                onClick={closePreview}
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>
          </div>

          <p className="work-viewer-summary">{project.summary}</p>

          <div
            className={`work-viewer-stage ${imgStatus === 'loading' ? 'is-loading' : ''}`}
            onTouchStart={(event) => {
              if (event.touches.length !== 1) return
              touchStartRef.current = {
                x: event.touches[0].clientX,
                y: event.touches[0].clientY,
              }
            }}
            onTouchEnd={(event) => {
              const start = touchStartRef.current
              touchStartRef.current = null
              if (!start || event.changedTouches.length !== 1) return
              const dx = event.changedTouches[0].clientX - start.x
              const dy = event.changedTouches[0].clientY - start.y
              if (Math.abs(dx) >= 44 && Math.abs(dx) > Math.abs(dy) * 1.25) {
                changeImage(dx < 0 ? 1 : -1)
              }
            }}
          >
            {isViewerOpen && imgStatus === 'loading' && (
              <div className="work-viewer-skeleton" role="status" aria-live="polite">
                <div className="orbital-loader orbital-loader--sm" aria-hidden="true">
                  <span className="orbital-loader-outer" />
                  <span className="orbital-loader-inner" />
                  <span className="orbital-loader-core" />
                </div>
                <span className="work-viewer-skeleton-label">
                  LOADING SLIDE {selected + 1} / {galleryImages.length}
                </span>
              </div>
            )}

            {isViewerOpen && imgStatus === 'error' && (
              <div className="work-viewer-error" role="alert">
                <div className="edge-error-icon" aria-hidden="true">
                  <AlertCircle size={24} />
                </div>
                <p className="work-viewer-error-title">图片加载失败</p>
                <p className="work-viewer-error-sub">请检查网络连接后重试当前页面</p>
                <button
                  type="button"
                  className="edge-btn"
                  onClick={() => {
                    setImgStatus('loading')
                    setImgRetryKey((k) => k + 1)
                  }}
                >
                  <RefreshCw size={14} aria-hidden="true" />
                  <span>重新加载</span>
                </button>
              </div>
            )}

            {isViewerOpen && (
              <img
                ref={viewerImgRef}
                key={`${activeImage.src}-${imgRetryKey}`}
                className={`work-viewer-image ${imgStatus === 'loaded' ? 'is-loaded' : 'is-hidden'}`}
                data-dir={slideDir}
                src={activeImage.src}
                alt={activeImage.alt}
                width={activeImage.width}
                height={activeImage.height}
                decoding="async"
                onLoad={() => setImgStatus('loaded')}
                onError={() => setImgStatus('error')}
              />
            )}

            {galleryImages.length > 1 && (
              <>
                <button
                  type="button"
                  className="work-viewer-edge work-viewer-edge--prev"
                  aria-label="上一页"
                  tabIndex={-1}
                  onClick={() => changeImage(-1)}
                >
                  <ChevronLeft size={22} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="work-viewer-edge work-viewer-edge--next"
                  aria-label="下一页"
                  tabIndex={-1}
                  onClick={() => changeImage(1)}
                >
                  <ChevronRight size={22} aria-hidden="true" />
                </button>
              </>
            )}
          </div>

          <p className="work-viewer-caption">{activeImage.caption}</p>

          <div className="work-viewer-controls">
            {project.pdfUrl && (
              <a
                className="work-viewer-file-link work-viewer-download"
                href={project.pdfUrl}
                aria-label={`下载为 PDF · ${project.title}`}
                download
              >
                <Download size={16} aria-hidden="true" />
                下载为 PDF
              </a>
            )}

            <div className="work-viewer-pagination">
              <button
                className="work-viewer-button"
                type="button"
                aria-label="Previous image"
                onClick={() => changeImage(-1)}
              >
                <ChevronLeft size={20} aria-hidden="true" />
              </button>

              <div className="work-viewer-dots" role="group" aria-label="Choose preview image">
                {galleryImages.map((image, dotIndex) => (
                  <button
                    key={image.src}
                    type="button"
                    className={`work-viewer-dot ${dotIndex === selected ? 'is-active' : ''}`}
                    data-tip={getSlideDotTip(dotIndex, image.caption)}
                    aria-label={`Show image ${dotIndex + 1} of ${galleryImages.length}: ${image.caption}`}
                    aria-pressed={dotIndex === selected}
                    onClick={() => {
                      setSlideDir(dotIndex === selected ? 0 : dotIndex > selected ? 1 : -1)
                      setSelected(dotIndex)
                    }}
                  />
                ))}
              </div>

              <span className="work-viewer-counter" aria-live="polite">
                {selected + 1} / {galleryImages.length}
              </span>

              <button
                className="work-viewer-button"
                type="button"
                aria-label="Next image"
                onClick={() => changeImage(1)}
              >
                <ChevronRight size={20} aria-hidden="true" />
              </button>
            </div>

            {(project.readerUrl || project.pdfUrl) && (
              <a
                className="work-viewer-file-link work-viewer-new-tab"
                href={
                  project.readerUrl
                    ? `${project.readerUrl}#slide-${selected + 1}`
                    : `${project.pdfUrl}#page=${selected + 1}`
                }
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`新窗口查看 ${project.title} 完整网页版第 ${selected + 1} 页`}
              >
                <ExternalLink size={16} aria-hidden="true" />
                新窗口查看
              </a>
            )}
          </div>
        </dialog>
      )}
    </article>
  )
}

interface ProjectsSectionProps {
  onContact: () => void
}

export function ProjectsSection({ onContact }: ProjectsSectionProps) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [isDesktopDeck, setIsDesktopDeck] = useState(false)
  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ['start start', 'end end'],
  })

  useEffect(() => {
    const mq = window.matchMedia(DESKTOP_DECK_QUERY)
    const sync = () => setIsDesktopDeck(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  return (
    <section className="work-projects" id="projects" aria-labelledby="projects-title">
      <FadeIn y={36}>
        <h2 className="work-section-title hero-heading" id="projects-title">
          Projects
        </h2>
      </FadeIn>

      <div className="work-track" ref={trackRef}>
        {PROJECTS.map((project, index) => (
          <ProjectCard
            key={project.number}
            project={project}
            index={index}
            total={PROJECTS.length}
            progress={scrollYProgress}
            isDesktopDeck={isDesktopDeck}
            onContact={onContact}
          />
        ))}
      </div>
    </section>
  )
}
