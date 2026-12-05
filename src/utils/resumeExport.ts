import { CAPABILITIES, CONTACT_EMAIL, CONTACT_PHONE, CONTACT_PHONE_NOTE, RESUME_PROFILE } from '../data/portfolio'

const NO_LINE_START_RE = /^[，。、！？：；」』》）】…—,.!?:;)]$/

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const lines: string[] = []
  let current = ''
  for (const char of [...text]) {
    const test = current + char
    if (ctx.measureText(test).width > maxWidth && current) {
      if (NO_LINE_START_RE.test(char)) {
        lines.push(test)
        current = ''
      } else {
        lines.push(current)
        current = char
      }
    } else {
      current = test
    }
  }
  if (current) lines.push(current)
  return lines
}

async function imageUrlToPngBlob(url: string): Promise<Blob> {
  const img = new Image()
  img.crossOrigin = 'anonymous'
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve()
    img.onerror = () => reject(new Error('Failed to load resume image'))
    img.src = url
  })

  const canvas = document.createElement('canvas')
  canvas.width = img.naturalWidth || 1240
  canvas.height = img.naturalHeight || 1754
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D unavailable')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(img, 0, 0)

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((value) => resolve(value), 'image/png'),
  )
  if (!blob) throw new Error('Failed to encode resume image')
  return blob
}

/**
 * Generates a crisp high-DPI A4 paper resume PNG (1240x1754) directly on canvas
 * when no custom image file has been dropped into 作品集/传统简历 yet.
 */
async function renderA4ResumeToPngBlob(): Promise<Blob> {
  const width = 1240
  const height = 1754
  const padX = 96
  const contentW = width - padX * 2
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D unavailable')

  const sans = '"PingFang SC", "Hiragino Sans GB", "HarmonyOS Sans SC", "MiSans", "Noto Sans SC", "Microsoft YaHei", sans-serif'
  const display = `Kanit, ${sans}`

  // Paper background
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, width, height)

  // Top accent strip
  const grad = ctx.createLinearGradient(0, 0, width, 0)
  grad.addColorStop(0, '#165dff')
  grad.addColorStop(0.55, '#7621b0')
  grad.addColorStop(1, '#be4c00')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, width, 14)

  // Header block
  let y = 112
  ctx.fillStyle = '#0c0c0c'
  ctx.font = `700 58px ${sans}`
  ctx.fillText(RESUME_PROFILE.fullName, padX, y)
  const cnW = ctx.measureText(RESUME_PROFILE.fullName).width
  ctx.fillStyle = '#165dff'
  ctx.font = `900 48px ${display}`
  ctx.fillText(RESUME_PROFILE.name.toUpperCase(), padX + cnW + 20, y)

  ctx.fillStyle = '#475569'
  ctx.font = `500 24px ${display}`
  ctx.fillText(`UI/UX 设计实习生  ·  ${RESUME_PROFILE.role}`, padX, y + 42)

  // Contact block (right-aligned)
  ctx.textAlign = 'right'
  ctx.fillStyle = '#0f172a'
  ctx.font = `600 21px ${sans}`
  ctx.fillText(`${CONTACT_PHONE}（${CONTACT_PHONE_NOTE}）`, width - padX, y - 34)
  ctx.fillStyle = '#1e293b'
  ctx.font = `400 20px ${sans}`
  ctx.fillText(CONTACT_EMAIL, width - padX, y)
  ctx.fillStyle = '#64748b'
  ctx.fillText(`${RESUME_PROFILE.website}  ·  GitHub ${RESUME_PROFILE.handle}`, width - padX, y + 34)
  ctx.textAlign = 'left'

  y += 78
  ctx.strokeStyle = '#e2e8f0'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(padX, y)
  ctx.lineTo(width - padX, y)
  ctx.stroke()

  const drawSectionTitle = (title: string, en: string) => {
    y += 46
    ctx.fillStyle = '#0c0c0c'
    ctx.font = `700 24px ${sans}`
    ctx.fillText(title, padX, y)
    const w = ctx.measureText(title).width
    ctx.fillStyle = '#94a3b8'
    ctx.font = `500 16px ${display}`
    ctx.fillText(en.toUpperCase(), padX + w + 16, y - 2)
    y += 18
  }

  // Summary
  drawSectionTitle('个人简介', 'Profile')
  ctx.fillStyle = '#334155'
  ctx.font = `400 21px ${sans}`
  for (const line of wrapText(ctx, RESUME_PROFILE.summary, contentW)) {
    y += 32
    ctx.fillText(line, padX, y)
  }

  // Education
  drawSectionTitle('教育背景', 'Education')
  y += 34
  ctx.fillStyle = '#0f172a'
  ctx.font = `600 23px ${sans}`
  ctx.fillText(RESUME_PROFILE.education, padX, y)

  // Tools & Tech
  drawSectionTitle('工具与技术', 'Tools & Tech')
  y += 32
  ctx.fillStyle = '#0f172a'
  ctx.font = `600 20px ${sans}`
  ctx.fillText('核心工具：', padX, y)
  ctx.fillStyle = '#334155'
  ctx.font = `400 20px ${sans}`
  ctx.fillText(RESUME_PROFILE.tools, padX + 104, y)

  y += 32
  ctx.fillStyle = '#0f172a'
  ctx.font = `600 20px ${sans}`
  ctx.fillText('核心技术：', padX, y)
  ctx.fillStyle = '#334155'
  ctx.font = `400 20px ${sans}`
  ctx.fillText(RESUME_PROFILE.techStack, padX + 104, y)

  // Featured Work
  drawSectionTitle('代表作品', 'Selected Work')
  y += 32
  ctx.fillStyle = '#64748b'
  ctx.font = `600 20px ${sans}`
  ctx.fillText('项目一', padX, y)
  ctx.font = `400 19px ${sans}`
  ctx.fillText('—', padX + 80, y)

  y += 36
  ctx.fillStyle = '#0f172a'
  ctx.font = `700 22px ${display}`
  ctx.fillText('项目二 · Quota Board', padX, y)
  ctx.fillStyle = '#64748b'
  ctx.font = `400 19px ${sans}`
  ctx.fillText('Desktop Tool · UI/UX · 2026', padX + 244, y)
  y += 8
  ctx.fillStyle = '#475569'
  ctx.font = `400 20px ${sans}`
  const qbDesc =
    '为多平台 AI 订阅用户打造的轻量桌面额度入口（macOS 菜单栏 & Windows 系统托盘），负责产品定义、界面交互与原型验证。'
  for (const line of wrapText(ctx, qbDesc, contentW)) {
    y += 29
    ctx.fillText(line, padX, y)
  }

  // Capabilities
  drawSectionTitle('核心能力', 'Capabilities')
  for (const cap of CAPABILITIES) {
    y += 32
    ctx.fillStyle = '#165dff'
    ctx.font = `700 18px ${display}`
    ctx.fillText(cap.number, padX, y)
    ctx.fillStyle = '#0f172a'
    ctx.font = `600 20px ${sans}`
    ctx.fillText(cap.name, padX + 38, y)
    y += 4
    ctx.fillStyle = '#475569'
    ctx.font = `400 18px ${sans}`
    for (const line of wrapText(ctx, cap.description, contentW - 38)) {
      y += 26
      ctx.fillText(line, padX + 38, y)
    }
  }

  // Footer note
  ctx.fillStyle = '#94a3b8'
  ctx.font = `400 16px ${sans}`
  ctx.fillText(
    `${RESUME_PROFILE.fullName} · ${RESUME_PROFILE.name} · ${CONTACT_PHONE}（${CONTACT_PHONE_NOTE}） · ${CONTACT_EMAIL} · ${RESUME_PROFILE.website}`,
    padX,
    height - 56,
  )

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((value) => resolve(value), 'image/png'),
  )
  if (!blob) throw new Error('Failed to encode A4 resume PNG')
  return blob
}

export async function getResumePngBlob(imageUrl: string | null): Promise<Blob> {
  if (imageUrl) {
    return imageUrlToPngBlob(imageUrl)
  }
  return renderA4ResumeToPngBlob()
}

export async function copyResumeAsImage(
  imageUrl: string | null,
): Promise<'copied' | 'downloaded'> {
  const blob = await getResumePngBlob(imageUrl)

  if (
    typeof ClipboardItem !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.write === 'function'
  ) {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
      return 'copied'
    } catch {
      // Fallback to direct PNG download if browser/origin restricts ClipboardItem writes
    }
  }

  triggerBlobDownload(blob, 'June-Resume.png')
  return 'downloaded'
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500)
}

export function triggerUrlDownload(url: string, filename: string): void {
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
}
