import { useEffect, useId, useRef, useState } from 'react'
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from 'framer-motion'
import { AlertCircle, ArrowUpRight, ChevronLeft, ChevronRight, Download, ExternalLink, RefreshCw, Sparkles, X } from 'lucide-react'
import { PROJECTS, type ProjectCoverTile, type ProjectItem } from '../data/portfolio'
import {
  bindModalDialogFallbacks,
  closeTopLayerDialog,
  openTopLayerDialog,
} from '../utils/topLayerDialog'
import { FadeIn } from './FadeIn'

interface ProjectCardProps {
  project: ProjectItem
  index: number
  total: number
  progress: MotionValue<number>
  onContact: () => void
}

function ProjectCard({ project, index, total, progress, onContact }: ProjectCardProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const viewerImgRef = useRef<HTMLImageElement>(null)
  const headingId = useId()
  const [selected, setSelected] = useState(0)
  const [isViewerOpen, setIsViewerOpen] = useState(false)
  const [imgStatus, setImgStatus] = useState<'loading' | 'loaded' | 'error'>('loading')
  const [imgRetryKey, setImgRetryKey] = useState(0)
  const prefersReducedMotion = useReducedMotion()

  const targetScale = 1 - (total - index - 1) * 0.03
  const scale = useTransform(progress, [index / total, 1], [1, targetScale])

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
    setSelected((current) => (current + direction + galleryImages.length) % galleryImages.length)
  }

  const openPreview = (startIndex = 0) => {
    if (galleryImages.length === 0) return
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
        style={{ scale: prefersReducedMotion ? 1 : scale }}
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
          <div className="work-coming-soon">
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

          <div className={`work-viewer-stage ${imgStatus === 'loading' ? 'is-loading' : ''}`}>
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
                src={activeImage.src}
                alt={activeImage.alt}
                width={activeImage.width}
                height={activeImage.height}
                decoding="async"
                onLoad={() => setImgStatus('loaded')}
                onError={() => setImgStatus('error')}
              />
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
                    aria-label={`Show image ${dotIndex + 1} of ${galleryImages.length}`}
                    aria-pressed={dotIndex === selected}
                    onClick={() => setSelected(dotIndex)}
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
  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ['start start', 'end end'],
  })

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
            onContact={onContact}
          />
        ))}
      </div>
    </section>
  )
}
