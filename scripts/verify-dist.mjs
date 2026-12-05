import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const projectRoot = path.resolve(__dirname, '..')
const distDir = path.join(projectRoot, 'dist')

const errors = []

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
assertFile('images/quota-v2-cover.png')
assertFile('projects/quota-board/Quota-Board.pdf')

// 2. Preserved /quota/ sub-site
checkHtmlReferences('quota/index.html', 'Quota Board')

// 3. Shared Three.js & all 7 interactive labs
assertFile('lab/shared/three-r128.min.js')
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

// 4. All 14 marquee posters + 8 WebGL video loops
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

if (errors.length > 0) {
  console.error('[verify-dist] FAILED with', errors.length, 'issue(s):')
  for (const err of errors) console.error('  -', err)
  process.exit(1)
}

console.log('[verify-dist] PASS — Verified main site, CNAME, /quota/, shared Three.js, 7/7 labs, and 22 marquee assets.')
