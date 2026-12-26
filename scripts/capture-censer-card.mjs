/**
 * Renders static/images/lessons/censer-card.webp from the live 3D scene.
 * Usage: pnpm run capture:censer-card  (starts preview, screenshots, writes webp)
 */
import { execSync, spawn } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import sharp from 'sharp'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT = path.join(root, 'static', 'images', 'lessons', 'censer-card.webp')
const PORT = 4177
const URL = `http://127.0.0.1:${PORT}/dev/censer-card.html`

async function waitForServer(timeoutMs = 45000) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(URL)
      if (res.ok) return
    } catch {
      // preview still starting
    }
    await new Promise((r) => setTimeout(r, 400))
  }
  throw new Error(`Preview did not start at ${URL}`)
}

if (process.env.SKIP_BUILD !== '1') {
  console.log('Building site (includes /dev/censer-card.html)…')
  execSync('pnpm run build', { cwd: root, stdio: 'inherit' })
}

const publicDir = path.join(root, 'public')
const preview = spawn(
  'npx',
  ['serve', publicDir, '-l', String(PORT), '--no-clipboard', '--no-request-logging'],
  { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] },
)

let previewLog = ''
preview.stdout?.on('data', (c) => {
  previewLog += c
})
preview.stderr?.on('data', (c) => {
  previewLog += c
})

try {
  await waitForServer()
  const browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage({
    viewport: { width: 720, height: 720 },
    deviceScaleFactor: 1,
  })
  await page.goto(URL, { waitUntil: 'networkidle' })
  await page.waitForSelector('#card-shot canvas', { timeout: 20000 })
  await page.waitForSelector('#card-shot[data-ready="true"]', { timeout: 15000 })
  await page.waitForTimeout(400)
  const png = await page.locator('#card-shot').screenshot({ type: 'png' })
  await browser.close()

  await mkdir(path.dirname(OUT), { recursive: true })
  await sharp(png).resize(720, 720, { fit: 'cover' }).webp({ quality: 90, effort: 6 }).toFile(OUT)
  console.log(`Wrote ${OUT} (${png.length} bytes PNG → webp)`)
} catch (err) {
  console.error(previewLog)
  throw err
} finally {
  preview.kill('SIGTERM')
}