// Renders media/banner.html into media/banner.gif (and a still, banner.png).
// Each frame is drawn exactly with window.renderAt(t), so the GIF loops without a seam.
// Usage: npm run banner
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const LOOP = 12
const FPS = 20
const WIDTH = 1280
const HEIGHT = 420

const server = await createServer({ root: process.cwd(), logLevel: 'error', server: { port: 0 } })
await server.listen()
const url = `${server.resolvedUrls.local[0]}media/banner.html`

const frames = mkdtempSync(join(tmpdir(), 'orbis-banner-'))
const browser = await chromium.launch({ args: ['--use-gl=angle'] })
// Drawn at 2x and scaled down, so dot edges come out smooth.
const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 2 })
await page.goto(url)
await page.waitForFunction(() => typeof window.renderAt === 'function')
await page.evaluate(() => document.fonts.ready)
await page.waitForTimeout(500)

const banner = page.locator('.banner')
const count = LOOP * FPS
for (let i = 0; i < count; i++) {
  await page.evaluate((t) => window.renderAt(t), i / FPS)
  await banner.screenshot({ path: join(frames, `f${String(i).padStart(4, '0')}.png`), omitBackground: true })
}
await browser.close()
await server.close()

const input = ['-framerate', String(FPS), '-i', join(frames, 'f%04d.png')]
const scale = `scale=${WIDTH}:-1:flags=lanczos`
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...input, '-frames:v', '1', '-vf', scale, 'media/banner.png'])
execFileSync('ffmpeg', [
  '-loglevel', 'error', '-y', ...input,
  '-vf', `${scale},split[a][b];[a]palettegen=max_colors=96:stats_mode=full[p];[b][p]paletteuse=dither=none`,
  '-loop', '0', 'media/banner.gif',
])
rmSync(frames, { recursive: true, force: true })
console.log('wrote media/banner.gif and media/banner.png')
