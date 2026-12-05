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

function isReadableNonEmptyFile(filePath) {
  try {
    fs.accessSync(filePath, fs.constants.R_OK)
    const stat = fs.statSync(filePath)
    return stat.isFile() && stat.size > 0
  } catch {
    return false
  }
}

function pickLatestFile(dir, matcher) {
  if (!fs.existsSync(dir)) return null
  const entries = fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => !entry.name.startsWith('~$') && !entry.name.endsWith('.tmp'))
    .filter((entry) => entry.isFile() && matcher(path.extname(entry.name).toLowerCase()))
    .map((entry) => {
      const fullPath = path.join(dir, entry.name)
      if (!isReadableNonEmptyFile(fullPath)) return null
      const stat = fs.statSync(fullPath)
      return { name: entry.name, fullPath, mtimeMs: stat.mtimeMs }
    })
    .filter(Boolean)
    .sort((a, b) => b.mtimeMs - a.mtimeMs)

  return entries[0] ?? null
}

function atomicCopyFile(srcPath, destPath) {
  const tmpPath = `${destPath}.tmp`
  fs.copyFileSync(srcPath, tmpPath)
  if (!isReadableNonEmptyFile(tmpPath)) {
    fs.rmSync(tmpPath, { force: true })
    throw new Error(`Copied resume file is unreadable or empty: ${destPath}`)
  }
  fs.renameSync(tmpPath, destPath)
}

function removeDisallowedPublicFiles(keepNames) {
  if (!fs.existsSync(publicResumeDir)) return
  for (const name of fs.readdirSync(publicResumeDir)) {
    if (!keepNames.has(name)) {
      fs.rmSync(path.join(publicResumeDir, name), { recursive: true, force: true })
    }
  }
}

export function syncTraditionalResume() {
  const hasExternalDir = !process.env.CI && fs.existsSync(externalResumeDir)

  let pdfUrl = null
  let pdfFilename = null
  let imageUrl = null
  let imageFilename = null
  let sourceDirUsed = publicResumeDir

  if (hasExternalDir) {
    const latestPdf = pickLatestFile(externalResumeDir, (ext) => ext === '.pdf')
    const latestImage = pickLatestFile(externalResumeDir, (ext) => IMAGE_EXTS.has(ext))

    // Validate new files BEFORE replacing any existing files in public/resume/
    if (latestPdf && latestImage) {
      fs.mkdirSync(publicResumeDir, { recursive: true })
      const pdfSafeName = 'June-Resume.pdf'
      const imgExt = path.extname(latestImage.name).toLowerCase()
      const imgSafeName = `June-Resume${imgExt}`

      atomicCopyFile(latestPdf.fullPath, path.join(publicResumeDir, pdfSafeName))
      atomicCopyFile(latestImage.fullPath, path.join(publicResumeDir, imgSafeName))

      // Remove stale/unwanted files (e.g. .docx source or old image extension) only AFTER new files succeeded
      removeDisallowedPublicFiles(new Set([pdfSafeName, imgSafeName]))

      pdfUrl = `./resume/${pdfSafeName}`
      pdfFilename = latestPdf.name
      imageUrl = `./resume/${imgSafeName}`
      imageFilename = latestImage.name
      sourceDirUsed = externalResumeDir
    } else {
      console.warn(
        `[sync-resume] External folder ${externalResumeDir} is missing required PDF or PNG ` +
          `(pdf=${latestPdf?.name ?? 'none'}, image=${latestImage?.name ?? 'none'}). ` +
          `Preserving existing public/resume/ assets instead of wiping.`,
      )
    }
  }

  // CI fallback or fallback when external folder was incomplete: detect bundled PDF + PNG without wiping
  if (!pdfUrl || !imageUrl) {
    if (fs.existsSync(publicResumeDir)) {
      // Never ship editable .docx source files in public/resume/
      for (const name of fs.readdirSync(publicResumeDir)) {
        if (name.toLowerCase().endsWith('.docx')) {
          fs.rmSync(path.join(publicResumeDir, name), { force: true })
        }
      }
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
    externalResumeDir: hasExternalDir ? externalResumeDir : sourceDirUsed,
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = syncTraditionalResume()
  console.log(
    `[sync-resume] Linked ${result.externalResumeDir} -> pdf=${result.pdfFilename ?? 'none'}, image=${result.imageFilename ?? 'none'}`,
  )
}
