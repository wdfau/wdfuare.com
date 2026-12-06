import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  Download,
  FileText,
  Image as ImageIcon,
  Loader2,
  Mail,
  Phone,
  X,
} from 'lucide-react'
import { CAPABILITIES, CONTACT_EMAIL, CONTACT_PHONE, CONTACT_PHONE_NOTE, RESUME_PROFILE } from '../data/portfolio'
import { TRADITIONAL_RESUME_ASSETS } from '../data/resumeAssets.generated'
import { copyText } from '../utils/clipboard'
import { resetMagneticSurface, updateMagneticSurface } from '../utils/motion'
import {
  copyResumeAsImage,
  getResumePngBlob,
  triggerBlobDownload,
  triggerUrlDownload,
} from '../utils/resumeExport'
import { bindModalDialogFallbacks, closeTopLayerDialog } from '../utils/topLayerDialog'

interface ResumeDialogProps {
  dialogRef: RefObject<HTMLDialogElement>
}

type ResumeViewMode = 'summary' | 'paper'

export function ResumeDialog({ dialogRef }: ResumeDialogProps) {
  const headingId = useId()
  const resumeImgRef = useRef<HTMLImageElement>(null)
  const [mode, setMode] = useState<ResumeViewMode>('summary')
  const [emailCopied, setEmailCopied] = useState(false)
  const [phoneCopied, setPhoneCopied] = useState(false)
  const [imageStatus, setImageStatus] = useState<
    'idle' | 'working' | 'copied' | 'downloaded' | 'error'
  >('idle')
  const [downloadDone, setDownloadDone] = useState(false)
  const [pdfLoaded, setPdfLoaded] = useState(false)
  const [resumeImgState, setResumeImgState] = useState<'loading' | 'loaded' | 'error'>('loading')

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    const unbindFallbacks = bindModalDialogFallbacks(dialog)
    const handleDialogClose = () => {
      setMode('summary')
      setEmailCopied(false)
      setPhoneCopied(false)
      setImageStatus('idle')
      setDownloadDone(false)
      setPdfLoaded(false)
      setResumeImgState('loading')
    }
    dialog.addEventListener('close', handleDialogClose)
    return () => {
      unbindFallbacks()
      dialog.removeEventListener('close', handleDialogClose)
    }
  }, [dialogRef])

  useEffect(() => {
    if (mode !== 'paper') return
    const imgEl = resumeImgRef.current
    if (imgEl && imgEl.complete && imgEl.naturalWidth > 0) {
      setResumeImgState('loaded')
    } else {
      setResumeImgState('loading')
    }
  }, [mode])

  const handleClose = () => {
    void closeTopLayerDialog(dialogRef.current)
  }

  const handleCopyEmail = async () => {
    const ok = await copyText(CONTACT_EMAIL)
    if (!ok) return
    setEmailCopied(true)
    window.setTimeout(() => setEmailCopied(false), 2000)
  }

  const handleCopyPhone = async () => {
    const ok = await copyText(CONTACT_PHONE)
    if (!ok) return
    setPhoneCopied(true)
    window.setTimeout(() => setPhoneCopied(false), 2000)
  }

  const handleCopyAsImage = async () => {
    if (imageStatus === 'working') return
    setImageStatus('working')
    try {
      const outcome = await copyResumeAsImage(TRADITIONAL_RESUME_ASSETS.imageUrl)
      setImageStatus(outcome)
    } catch {
      setImageStatus('error')
      window.setTimeout(() => setImageStatus('idle'), 2600)
      return
    }
    window.setTimeout(() => setImageStatus('idle'), 2200)
  }

  const handleDownloadLocal = async () => {
    if (TRADITIONAL_RESUME_ASSETS.pdfUrl) {
      triggerUrlDownload(
        TRADITIONAL_RESUME_ASSETS.pdfUrl,
        TRADITIONAL_RESUME_ASSETS.pdfFilename ?? 'June-Resume.pdf',
      )
    } else if (TRADITIONAL_RESUME_ASSETS.imageUrl) {
      triggerUrlDownload(
        TRADITIONAL_RESUME_ASSETS.imageUrl,
        TRADITIONAL_RESUME_ASSETS.imageFilename ?? 'June-Resume.png',
      )
    } else {
      const blob = await getResumePngBlob(null)
      triggerBlobDownload(blob, 'June-Resume.png')
    }
    setDownloadDone(true)
    window.setTimeout(() => setDownloadDone(false), 2200)
  }

  const hasPdf = Boolean(TRADITIONAL_RESUME_ASSETS.pdfUrl)
  const hasImage = Boolean(TRADITIONAL_RESUME_ASSETS.imageUrl)

  return (
    <dialog
      ref={dialogRef}
      className={`modal-dialog resume-dialog ${mode === 'paper' ? 'resume-dialog--paper' : ''}`}
      aria-labelledby={headingId}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      {mode === 'summary' ? (
        <div className="resume-inner">
          <div className="contact-header">
            <div>
              <p className="work-viewer-meta">RESUME · PROFILE</p>
              <h2 id={headingId} className="hero-heading">
                {RESUME_PROFILE.name}
              </h2>
              <p className="resume-role">{RESUME_PROFILE.role}</p>
            </div>
            <button
              type="button"
              className="dialog-close"
              aria-label="Close resume dialog"
              onClick={handleClose}
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>

          <p className="resume-summary">{RESUME_PROFILE.summary}</p>

          <dl className="resume-grid">
            {RESUME_PROFILE.highlights.map((item) => (
              <div
                key={item.label}
                className={`resume-item ${item.half ? 'resume-item--half' : ''}`}
              >
                <dt>{item.label}</dt>
                <dd>{item.value}</dd>
              </div>
            ))}
            <div className="resume-item">
              <dt>代表作品</dt>
              <dd className="resume-works-grid">
                {RESUME_PROFILE.selectedWorks.map((work) => (
                  <div
                    key={work.slotLabel}
                    className={`resume-work-slot ${work.title ? '' : 'is-empty'}`}
                  >
                    <span className="resume-work-label">{work.slotLabel}</span>
                    <span className="resume-work-title">
                      {work.title || '—'}
                    </span>
                  </div>
                ))}
              </dd>
            </div>
          </dl>

          <div className="resume-footer">
            <div className="resume-contact-stack">
              <div className="resume-contact-chip">
                <Phone size={14} aria-hidden="true" />
                <span>
                  {CONTACT_PHONE}（{CONTACT_PHONE_NOTE}）
                </span>
                <button
                  type="button"
                  className={`contact-copy-btn ${phoneCopied ? 'is-copied' : ''}`}
                  onClick={() => void handleCopyPhone()}
                >
                  {phoneCopied ? (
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
              <div className="resume-contact-chip">
                <Mail size={14} aria-hidden="true" />
                <span>{CONTACT_EMAIL}</span>
                <button
                  type="button"
                  className={`contact-copy-btn ${emailCopied ? 'is-copied' : ''}`}
                  onClick={() => void handleCopyEmail()}
                >
                  {emailCopied ? (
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
            </div>

            <div className="resume-actions">
              <button
                type="button"
                className="contact-button"
                onPointerMove={(event: ReactPointerEvent<HTMLButtonElement>) =>
                  updateMagneticSurface(event, 6, 4)
                }
                onPointerLeave={(event: ReactPointerEvent<HTMLButtonElement>) =>
                  resetMagneticSurface(event.currentTarget)
                }
                onBlur={(event) => resetMagneticSurface(event.currentTarget)}
                onClick={() => setMode('paper')}
              >
                <span className="contact-button-label">
                  <FileText size={16} aria-hidden="true" />
                  <span>纸质版简历 PDF</span>
                </span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="resume-paper-shell">
          <div className="resume-paper-toolbar">
            <div className="resume-paper-left">
              <button
                type="button"
                className="resume-tool-btn"
                onClick={() => setMode('summary')}
              >
                <ArrowLeft size={15} aria-hidden="true" />
                <span>返回简介</span>
              </button>
              <h2 id={headingId} className="resume-paper-heading">
                {TRADITIONAL_RESUME_ASSETS.pdfFilename ??
                  TRADITIONAL_RESUME_ASSETS.imageFilename ??
                  '纸质版简历 · A4 预览'}
              </h2>
            </div>

            <div className="resume-paper-controls">
              {hasPdf && TRADITIONAL_RESUME_ASSETS.pdfUrl && (
                <a
                  className="resume-tool-btn"
                  href={TRADITIONAL_RESUME_ASSETS.pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span>新窗口查看</span>
                  <ArrowUpRight size={15} aria-hidden="true" />
                </a>
              )}

              <button
                type="button"
                disabled={imageStatus === 'working'}
                className={`resume-tool-btn ${
                  imageStatus === 'copied' || imageStatus === 'downloaded' ? 'is-copied' : ''
                } ${imageStatus === 'error' ? 'is-error' : ''}`}
                onClick={() => void handleCopyAsImage()}
              >
                {imageStatus === 'working' ? (
                  <>
                    <Loader2 size={15} className="spin-icon" aria-hidden="true" />
                    <span>生成中…</span>
                  </>
                ) : imageStatus === 'copied' ? (
                  <>
                    <Check size={15} aria-hidden="true" />
                    <span>Copied!</span>
                  </>
                ) : imageStatus === 'downloaded' ? (
                  <>
                    <Check size={15} aria-hidden="true" />
                    <span>已保存图片</span>
                  </>
                ) : imageStatus === 'error' ? (
                  <>
                    <AlertCircle size={15} aria-hidden="true" />
                    <span>复制失败，请下载</span>
                  </>
                ) : (
                  <>
                    <ImageIcon size={15} aria-hidden="true" />
                    <span>复制为图片</span>
                  </>
                )}
              </button>

              <button
                type="button"
                className={`resume-tool-btn resume-tool-btn--primary ${downloadDone ? 'is-copied' : ''}`}
                onClick={() => void handleDownloadLocal()}
              >
                {downloadDone ? (
                  <>
                    <Check size={15} aria-hidden="true" />
                    <span>已下载</span>
                  </>
                ) : (
                  <>
                    <Download size={15} aria-hidden="true" />
                    <span>{hasPdf ? '下载 PDF' : '下载到本地'}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                className="dialog-close"
                aria-label="Close resume preview"
                onClick={handleClose}
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="resume-paper-stage">
            {hasImage && TRADITIONAL_RESUME_ASSETS.imageUrl && resumeImgState !== 'error' ? (
              <div className="resume-img-wrap">
                {resumeImgState === 'loading' && (
                  <div className="resume-pdf-loader" role="status" aria-live="polite">
                    <div className="orbital-loader orbital-loader--sm" aria-hidden="true">
                      <span className="orbital-loader-outer" />
                      <span className="orbital-loader-inner" />
                      <span className="orbital-loader-core" />
                    </div>
                    <span>正在加载高清简历预览…</span>
                  </div>
                )}
                <img
                  ref={resumeImgRef}
                  className={`resume-image-sheet ${resumeImgState === 'loaded' ? 'is-ready' : 'is-loading'}`}
                  src={TRADITIONAL_RESUME_ASSETS.imageUrl}
                  alt="王骋瑞 June 纸质版简历"
                  onLoad={() => setResumeImgState('loaded')}
                  onError={() => {
                    setPdfLoaded(false)
                    setResumeImgState('error')
                  }}
                />
              </div>
            ) : hasPdf && TRADITIONAL_RESUME_ASSETS.pdfUrl ? (
              <div className="resume-pdf-wrap">
                {!pdfLoaded && (
                  <div className="resume-pdf-loader" role="status" aria-live="polite">
                    <div className="orbital-loader orbital-loader--sm" aria-hidden="true">
                      <span className="orbital-loader-outer" />
                      <span className="orbital-loader-inner" />
                      <span className="orbital-loader-core" />
                    </div>
                    <span>正在加载 PDF 简历…</span>
                  </div>
                )}
                <iframe
                  className={`resume-pdf-frame ${pdfLoaded ? 'is-ready' : ''}`}
                  src={`${TRADITIONAL_RESUME_ASSETS.pdfUrl}#view=FitH`}
                  title="June 纸质版简历 PDF"
                  onLoad={() => setPdfLoaded(true)}
                />
                <div className="resume-pdf-mobile-hint">
                  <span>手机浏览器若仅显示首页，可</span>
                  <a
                    href={TRADITIONAL_RESUME_ASSETS.pdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    直接打开完整 PDF ↗
                  </a>
                </div>
              </div>
            ) : (
              <article className="resume-a4-sheet" aria-label="June A4 简历预览">
                <div className="resume-a4-accent" aria-hidden="true" />
                <header className="resume-a4-head">
                  <div>
                    <h3>{RESUME_PROFILE.name}</h3>
                    <p>{RESUME_PROFILE.role}</p>
                  </div>
                  <div className="resume-a4-meta">
                    <span>
                      {CONTACT_PHONE}（{CONTACT_PHONE_NOTE}）
                    </span>
                    <span>{CONTACT_EMAIL}</span>
                    <span>
                      {RESUME_PROFILE.website} · GitHub {RESUME_PROFILE.handle}
                    </span>
                  </div>
                </header>

                <section className="resume-a4-sec">
                  <h4>
                    个人简介 <span>PROFILE</span>
                  </h4>
                  <p>{RESUME_PROFILE.summary}</p>
                </section>

                <section className="resume-a4-sec">
                  <h4>
                    教育背景 <span>EDUCATION</span>
                  </h4>
                  <p className="resume-a4-strong">{RESUME_PROFILE.education}</p>
                </section>

                <section className="resume-a4-sec">
                  <h4>
                    工具与技术 <span>TOOLS &amp; TECH</span>
                  </h4>
                  <div className="resume-a4-skills">
                    <p>
                      <strong>核心工具：</strong>
                      {RESUME_PROFILE.tools}
                    </p>
                    <p>
                      <strong>核心技术：</strong>
                      {RESUME_PROFILE.techStack}
                    </p>
                  </div>
                </section>

                <section className="resume-a4-sec">
                  <h4>
                    代表作品 <span>SELECTED WORK</span>
                  </h4>
                  <div className="resume-a4-project-head resume-a4-project-empty">
                    <strong>项目一</strong>
                    <span>—</span>
                  </div>
                  <div className="resume-a4-project-head">
                    <strong>项目二 · Quota Board</strong>
                    <span>Desktop Tool · UI/UX · 2026</span>
                  </div>
                  <p>
                    为多平台 AI 订阅用户打造的轻量桌面额度入口（macOS 菜单栏 &amp; Windows
                    系统托盘），负责产品定义、界面交互与原型验证。
                  </p>
                </section>

                <section className="resume-a4-sec">
                  <h4>
                    核心能力 <span>CAPABILITIES</span>
                  </h4>
                  <ul className="resume-a4-caps">
                    {CAPABILITIES.map((cap) => (
                      <li key={cap.number}>
                        <span className="resume-a4-num">{cap.number}</span>
                        <div>
                          <strong>{cap.name}</strong>
                          <p>{cap.description}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              </article>
            )}
          </div>
        </div>
      )}
    </dialog>
  )
}
