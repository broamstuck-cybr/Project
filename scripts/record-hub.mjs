import { addMusic } from './sanctuary-score.mjs'
import { resolve } from 'node:path'
import { existsSync } from 'node:fs'
if (existsSync('.cache/ms-playwright'))
  process.env.PLAYWRIGHT_BROWSERS_PATH ??= resolve('.cache/ms-playwright')
const { chromium } = await import('playwright')
import { preview } from 'vite'
import { mkdirSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
const server = await preview({
  configFile: 'vite.hub.config.ts',
  preview: { host: '127.0.0.1', port: 4188, strictPort: true },
})
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] })
const dir = 'media/sanctuary-hub'
mkdirSync(dir, { recursive: true })
const fps = 24
const proc = spawn(
  'ffmpeg',
  [
    '-loglevel',
    'error',
    '-y',
    '-f',
    'image2pipe',
    '-vcodec',
    'mjpeg',
    '-framerate',
    String(fps),
    '-i',
    '-',
    '-c:v',
    'libx264',
    '-preset',
    'fast',
    '-crf',
    '19',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    dir + '/Sanctuary-Intro-20s.mp4',
  ],
  { stdio: ['pipe', 'inherit', 'inherit'] },
)
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('GL_INVALID')) errors.push(m.text())
  })
  await page.goto(server.resolvedUrls.local[0] + 'hub.html?manual')
  await page.waitForFunction(() => window.frame, null, { timeout: 60000 })
  await page.evaluate(() => window.__SET_CAMERA_PROBE__('intro'))
  for (let i = 0; i < fps * 20; i++) {
    const data = await page.evaluate((t) => {
      window.frame(t)
      return document.querySelector('canvas').toDataURL('image/jpeg', 0.94).split(',')[1]
    }, i / fps)
    if (errors.length) throw Error(errors.join('\n'))
    if (!proc.stdin.write(Buffer.from(data, 'base64'))) await once(proc.stdin, 'drain')
    if (i % fps === 0) console.log('Recorded', i, 'frames', new Date().toISOString())
  }
} finally {
  proc.stdin.end()
  const [status] = await once(proc, 'exit')
  await browser.close()
  server.httpServer.close()
  if (status) process.exitCode = 1
}
if (!process.exitCode) addMusic(dir + '/Sanctuary-Intro-20s.mp4')
