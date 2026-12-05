import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const projectRoot = path.resolve(__dirname, '..')
const distDir = path.join(projectRoot, 'dist')

const errors = []
const warnings = []

function assertFile(relPath) {
  const full = path.join(distDir, relPath)
  if (!fs.existsSync(full)) {
    errors.push(`Missing file: dist/${relPath}`)
    return null
  }
  const stat = fs.statSync(full)
  if (!stat.isFile() || stat.size === 0) {
    errors.push(`Empty or non-file: dist/${relPath}`)
    return null
  }
  return full
}

function assertAbsent(relPath) {
  const full = path.join(distDir, relPath)
  if (fs.existsSync(full)) {
    errors.push(`Unexpected file must not be published: dist/${relPath}`)
  }
}

function checkHtmlReferences(relHtmlPath, expectedTitleHint) {
  const full = assertFile(relHtmlPath)
  if (!full) return
  const html = fs.readFileSync(full, 'utf8')
  const titleMatch = html.match(/<title>([^<]+)<\/title>/i)
  if (!titleMatch || !titleMatch[1].trim()) {
    errors.push(`Missing or empty <title> in dist/${relHtmlPath}`)
  } else if (expectedTitleHint && !titleMatch[1].toLowerCase().includes(expectedTitleHint.toLowerCase())) {
    errors.push(`Unexpected <title> in dist/${relHtmlPath}: "${titleMatch[1]}" (expected "${expectedTitleHint}")`)
  }

  // Verify every local relative script/link/img or CSS url(...) reference resolves inside dist/
  const baseDir = path.dirname(full)
  const checkRef = (rawRef) => {
    const trimmed = rawRef.trim().replace(/^['"]|['"]$/g, '')
    if (
      !trimmed ||
      trimmed.startsWith('http://') ||
      trimmed.startsWith('https://') ||
      trimmed.startsWith('data:') ||
      trimmed.startsWith('#') ||
      trimmed.startsWith('mailto:')
    ) {
      return
    }
    const cleanRef = trimmed.split(/[?#]/)[0]
    const resolved = cleanRef.startsWith('/')
      ? path.join(distDir, cleanRef.slice(1))
      : path.resolve(baseDir, cleanRef)

    if (!resolved.startsWith(distDir) || !fs.existsSync(resolved)) {
      errors.push(`Broken reference "${trimmed}" inside dist/${relHtmlPath}`)
    }
  }

  const attrRe = /<(?:script|link|img)\b[^>]*(?:src|href)="([^"]+)"/gi
  let match
  while ((match = attrRe.exec(html)) !== null) {
    checkRef(match[1])
  }

  const cssUrlRe = /url\(\s*(['"]?)([^)'"]+)\1\s*\)/gi
  while ((match = cssUrlRe.exec(html)) !== null) {
    checkRef(match[2])
  }
}

// 1. Core main-site & GitHub Pages deliverables
checkHtmlReferences('index.html', 'June')
checkHtmlReferences('404.html', '404')
const cnamePath = assertFile('CNAME')
if (cnamePath && fs.readFileSync(cnamePath, 'utf8').trim() !== 'wdfuare.com') {
  errors.push(`Unexpected dist/CNAME value: ${fs.readFileSync(cnamePath, 'utf8').trim()}`)
}
if (!fs.existsSync(path.join(distDir, '.nojekyll'))) {
  errors.push('Missing dist/.nojekyll')
}
assertFile('images/portrait.webp')
assertFile('images/favicon-64.png')
assertFile('images/og-cover.jpg')
assertFile('projects/quota-board/Quota-Board.pdf')
checkHtmlReferences('projects/quota-board/index.html', 'Quota Board')

// 2. Resume assets (PDF + PNG required; editable .docx must not be published)
const resumePdfPath = assertFile('resume/June-Resume.pdf')
assertFile('resume/June-Resume.png')
assertAbsent('resume/June-Resume.docx')
if (resumePdfPath) {
  const pdfRaw = fs.readFileSync(resumePdfPath, 'latin1')
  for (let i = 1; i <= 7; i++) {
    const id = String(i).padStart(2, '0')
    if (!pdfRaw.includes(`lab/${id}/index.html`) && !pdfRaw.includes(`lab\\057${id}`)) {
      errors.push(`dist/resume/June-Resume.pdf is missing clickable link to lab/${id}/index.html`)
    }
  }
}

// 3. Quota Board covers (desktop + mobile thumbnails) & all 16 case-study slides
for (const img of [
  'quota-v2-cover.png',
  'quota-v2-cover-960w.webp',
  'quota-v2-pain.png',
  'quota-v2-solution.png',
  'quota-v2-solution-960w.webp',
  'quota-after.webp',
  'quota-v2-challenges.webp',
  'quota-v2-entry.png',
  'quota-v2-architecture.png',
  'quota-v2-race.png',
  'quota-v2-cache.webp',
  'quota-v2-lifecycle.webp',
  'quota-v2-outcome.png',
  'quota-v2-vibe.webp',
  'quota-v2-changes.webp',
  'quota-v2-understanding.webp',
  'quota-v2-positioning.png',
  'quota-v2-action.webp',
  'quota-v2-closing.png',
]) {
  assertFile(`images/${img}`)
}

// 4. Preserved /quota/ sub-site
checkHtmlReferences('quota/index.html', 'Quota Board')

// 5. Shared Three.js & all 7 interactive labs
assertFile('lab/shared/three-r128.min.js')
assertFile('lab/02/assets/input-switch-polyfill.css')
const LABS = [
  ['lab/01/index.html', 'SOLAR SYSTEM'],
  ['lab/02/index.html', 'ENGINE'],
  ['lab/03/index.html', 'Agora'],
  ['lab/04/index.html', 'Noise Watch'],
  ['lab/05/index.html', 'PHOS'],
  ['lab/06/index.html', 'HEPHAESTUS'],
  ['lab/07/index.html', 'Pet Archive'],
]
for (const [entry, titleHint] of LABS) {
  checkHtmlReferences(entry, titleHint)
}

// 6. All 14 marquee posters + 8 WebGL video loops
for (const id of [
  'lab-01-a', 'lab-01-b', 'lab-02-a', 'lab-02-b',
  'lab-03-a', 'lab-03-b', 'lab-04-a', 'lab-04-b',
]) {
  assertFile(`marquee/${id}.webp`)
  assertFile(`marquee/${id}.mp4`)
}
for (const id of [
  'lab-05-a', 'lab-05-b', 'lab-06-a', 'lab-06-b', 'lab-07-a', 'lab-07-b',
]) {
  assertFile(`marquee/${id}.webp`)
}

// 7. Non-blocking large-asset advisory (> 15 MB)
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      walk(full)
    } else if (entry.isFile()) {
      const sizeMb = fs.statSync(full).size / (1024 * 1024)
      if (sizeMb > 15) {
        const rel = path.relative(distDir, full).replace(/\\/g, '/')
        warnings.push(`Large asset (>15 MB): dist/${rel} (${sizeMb.toFixed(1)} MB)`)
      }
    }
  }
}
walk(distDir)

if (warnings.length > 0) {
  for (const warn of warnings) console.warn(`[verify-dist] WARN — ${warn}`)
}

if (errors.length > 0) {
  console.error('[verify-dist] FAILED with', errors.length, 'issue(s):')
  for (const err of errors) console.error('  -', err)
  process.exit(1)
}

console.log(
  '[verify-dist] PASS — Verified main site, CNAME, OG/favicon, Resume PDF (7 lab links) + PNG (no .docx), 16 Quota Board slides + mobile thumbnails, /quota/, shared Three.js, 7/7 labs, and 22 marquee assets.',
)
