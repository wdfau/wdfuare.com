import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const projectRoot = path.resolve(__dirname, '..')
// Points to e:\桌面\作品集\传统简历 (two levels up from wdfuare主站/Jack-3D-Portfolio-Final)
const externalResumeDir = path.resolve(projectRoot, '../../传统简历')
const publicResumeDir = path.join(projectRoot, 'public', 'resume')
const generatedFile = path.join(projectRoot, 'src', 'data', 'resumeAssets.generated.ts')

const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp'])

function pickLatestFile(dir, matcher) {
  if (!fs.existsSync(dir)) return null
  const entries = fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => !entry.name.startsWith('~$'))
    .filter((entry) => entry.isFile() && matcher(path.extname(entry.name).toLowerCase()))
    .map((entry) => {
      const fullPath = path.join(dir, entry.name)
      const stat = fs.statSync(fullPath)
      return { name: entry.name, fullPath, mtimeMs: stat.mtimeMs }
    })
    .sort((a, b) => b.mtimeMs - a.mtimeMs)

  return entries[0] ?? null
}

function cleanPublicResumeDir() {
  if (!fs.existsSync(publicResumeDir)) return
  for (const name of fs.readdirSync(publicResumeDir)) {
    fs.rmSync(path.join(publicResumeDir, name), { recursive: true, force: true })
  }
}

export function syncTraditionalResume() {
  const hasExternalDir = !process.env.CI && fs.existsSync(externalResumeDir)

  let pdfUrl = null
  let pdfFilename = null
  let imageUrl = null
  let imageFilename = null

  if (hasExternalDir) {
    const latestWord = pickLatestFile(externalResumeDir, (ext) => ext === '.docx')
    const latestPdf = pickLatestFile(externalResumeDir, (ext) => ext === '.pdf')
    const latestImage = pickLatestFile(externalResumeDir, (ext) => IMAGE_EXTS.has(ext))

    cleanPublicResumeDir()

    if (latestWord || latestPdf || latestImage) {
      fs.mkdirSync(publicResumeDir, { recursive: true })
    }

    if (latestWord) {
      fs.copyFileSync(latestWord.fullPath, path.join(publicResumeDir, 'June-Resume.docx'))
    }

    if (latestPdf) {
      const safeName = 'June-Resume.pdf'
      fs.copyFileSync(latestPdf.fullPath, path.join(publicResumeDir, safeName))
      pdfUrl = `./resume/${safeName}`
      pdfFilename = latestPdf.name
    }

    if (latestImage) {
      const ext = path.extname(latestImage.name).toLowerCase()
      const safeName = `June-Resume${ext}`
      fs.copyFileSync(latestImage.fullPath, path.join(publicResumeDir, safeName))
      imageUrl = `./resume/${safeName}`
      imageFilename = latestImage.name
    }
  } else if (fs.existsSync(publicResumeDir)) {
    // CI / standalone fallback: preserve and detect any resume assets committed in public/resume/
    const bundledPdf = pickLatestFile(publicResumeDir, (ext) => ext === '.pdf')
    const bundledImage = pickLatestFile(publicResumeDir, (ext) => IMAGE_EXTS.has(ext))
    if (bundledPdf) {
      pdfUrl = `./resume/${bundledPdf.name}`
      pdfFilename = bundledPdf.name
    }
    if (bundledImage) {
      imageUrl = `./resume/${bundledImage.name}`
      imageFilename = bundledImage.name
    }
  }

  const content = `// Auto-generated from 作品集/传统简历 by scripts/sync-resume.mjs — do not edit manually.
export interface TraditionalResumeAssets {
  pdfUrl: string | null
  pdfFilename: string | null
  imageUrl: string | null
  imageFilename: string | null
  sourceFolder: string
}

export const TRADITIONAL_RESUME_ASSETS: TraditionalResumeAssets = {
  pdfUrl: ${JSON.stringify(pdfUrl)},
  pdfFilename: ${JSON.stringify(pdfFilename)},
  imageUrl: ${JSON.stringify(imageUrl)},
  imageFilename: ${JSON.stringify(imageFilename)},
  sourceFolder: '作品集/传统简历',
}
`

  fs.mkdirSync(path.dirname(generatedFile), { recursive: true })
  const prev = fs.existsSync(generatedFile) ? fs.readFileSync(generatedFile, 'utf8') : ''
  if (prev !== content) {
    fs.writeFileSync(generatedFile, content, 'utf8')
  }

  return {
    pdfUrl,
    pdfFilename,
    imageUrl,
    imageFilename,
    externalResumeDir: hasExternalDir ? externalResumeDir : publicResumeDir,
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = syncTraditionalResume()
  console.log(
    `[sync-resume] Linked ${result.externalResumeDir} -> pdf=${result.pdfFilename ?? 'none'}, image=${result.imageFilename ?? 'none'}`,
  )
}
