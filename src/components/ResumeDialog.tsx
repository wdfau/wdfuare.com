import { useEffect, useId, useState, type RefObject } from 'react'
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  FileText,
  Image as ImageIcon,
  Mail,
  X,
} from 'lucide-react'
import { CAPABILITIES, CONTACT_EMAIL, RESUME_PROFILE } from '../data/portfolio'
import { TRADITIONAL_RESUME_ASSETS } from '../data/resumeAssets.generated'
import { copyText } from '../utils/clipboard'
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
  const [mode, setMode] = useState<ResumeViewMode>('summary')
  const [emailCopied, setEmailCopied] = useState(false)
  const [imageStatus, setImageStatus] = useState<'idle' | 'working' | 'copied' | 'downloaded'>(
    'idle',
  )
  const [downloadDone, setDownloadDone] = useState(false)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    const unbindFallbacks = bindModalDialogFallbacks(dialog)
    const handleDialogClose = () => {
      setMode('summary')
      setImageStatus('idle')
      setDownloadDone(false)
    }
    dialog.addEventListener('close', handleDialogClose)
    return () => {
      unbindFallbacks()
      dialog.removeEventListener('close', handleDialogClose)
    }
  }, [dialogRef])

  const handleClose = () => {
    void closeTopLayerDialog(dialogRef.current)
  }

  const handleCopyEmail = async () => {
    const ok = await copyText(CONTACT_EMAIL)
    if (!ok) return
    setEmailCopied(true)
    window.setTimeout(() => setEmailCopied(false), 2000)
  }

  const handleCopyAsImage = async () => {
    if (imageStatus === 'working') return
    setImageStatus('working')
    try {
      const outcome = await copyResumeAsImage(TRADITIONAL_RESUME_ASSETS.imageUrl)
      setImageStatus(outcome)
    } catch {
      setImageStatus('idle')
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
            <div className="resume-contact-chip">
              <Mail size={15} aria-hidden="true" />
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

            <div className="resume-actions">
              <button
                type="button"
                className="contact-button"
                onClick={() => setMode('paper')}
              >
                <FileText size={16} aria-hidden="true" />
                <span>纸质版简历 PDF</span>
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
              <button
                type="button"
                className={`resume-tool-btn ${imageStatus === 'copied' || imageStatus === 'downloaded' ? 'is-copied' : ''}`}
                onClick={() => void handleCopyAsImage()}
              >
                {imageStatus === 'copied' ? (
                  <>
                    <Check size={15} aria-hidden="true" />
                    <span>Copied!</span>
                  </>
                ) : imageStatus === 'downloaded' ? (
                  <>
                    <Check size={15} aria-hidden="true" />
                    <span>已保存图片</span>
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
            {hasPdf && TRADITIONAL_RESUME_ASSETS.pdfUrl ? (
              <iframe
                className="resume-pdf-frame"
                src={`${TRADITIONAL_RESUME_ASSETS.pdfUrl}#view=FitH`}
                title="June 纸质版简历 PDF"
              />
            ) : hasImage && TRADITIONAL_RESUME_ASSETS.imageUrl ? (
              <img
                className="resume-image-sheet"
                src={TRADITIONAL_RESUME_ASSETS.imageUrl}
                alt="June 纸质版简历"
              />
            ) : (
              <article className="resume-a4-sheet" aria-label="June A4 简历预览">
                <div className="resume-a4-accent" aria-hidden="true" />
                <header className="resume-a4-head">
                  <div>
                    <h3>{RESUME_PROFILE.name}</h3>
                    <p>{RESUME_PROFILE.role}</p>
                  </div>
                  <div className="resume-a4-meta">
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
