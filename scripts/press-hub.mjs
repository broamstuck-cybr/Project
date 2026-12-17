import { resolve } from 'node:path'
import { mkdirSync, existsSync } from 'node:fs'
import sharp from 'sharp'
if (existsSync('.cache/ms-playwright'))
  process.env.PLAYWRIGHT_BROWSERS_PATH ??= resolve('.cache/ms-playwright')
const { chromium } = await import('playwright')
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] })
try {
  const path = 'media/sanctuary-hub'
  mkdirSync(path, { recursive: true })
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('response', (res) => {
    if (!res.ok()) errors.push(res.status() + ' ' + res.url())
  })
  await page.goto((process.argv[2] || 'http://localhost:5173/hub.html') + '?manual')
  await page.waitForFunction(() => window.frame, null, { timeout: 110000 })
  for (const [name, t] of [
    ['Twilight', 18.27],
    ['Lanterns', 10.92],
    ['Crossing', 5.42],
  ]) {
    const { data, proof } = await page.evaluate((t) => {
      window.__SET_CAMERA_PROBE__('intro')
      window.frame(t)
      return {
        data: document.querySelector('canvas').toDataURL('image/png').split(',')[1],
        proof: window.__GAME_AUDIT__(),
      }
    }, t)
    console.log(name, proof.drawCalls, proof.triangles, proof.gl)
    if (proof.gl || !proof.noVideoTextures || !proof.noRefsLoadedAsTextures || errors.length)
      throw Error(JSON.stringify(errors))
    await sharp(Buffer.from(data, 'base64'))
      .jpeg({ quality: 96, chromaSubsampling: '4:4:4' })
      .toFile(path + '/' + name + '.jpg')
  }
} finally {
  await browser.close()
}
