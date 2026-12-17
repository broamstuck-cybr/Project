// Isolated production preview. Never use a signed-in profile, external asset,
// dynamic dev server, replay or a different package from the audited build.
import { preview } from 'vite'
import { launchHubBrowser, requireBackend } from './hub-browser.mjs'
import { hubManifest, isOnDemandAsset } from './hub-manifest.mjs'

export async function openSession({ width = 1280, height = 720, manual = false, touch = false } = {}) {
  const manifest = hubManifest()
  const server = await preview({
    configFile: 'vite.hub.config.ts',
    preview: { host: '127.0.0.1', port: 43684, strictPort: true },
  })
  const origin = new URL(server.resolvedUrls.local[0])
  const errors = [], requests = new Set()
  let browser
  async function close() {
    try { await browser?.close() } finally { server.httpServer.close() }
  }
  try {
    browser = await launchHubBrowser()
    const page = await browser.newPage({
      viewport: { width, height }, deviceScaleFactor: 1, hasTouch: touch, serviceWorkers: 'block',
    })
    page.setDefaultTimeout(9000)
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', m => {
      if (m.type() === 'error' || /GL_INVALID|INVALID_OPERATION|CONTEXT_LOST|shader error/i.test(m.text()))
        errors.push(m.text().slice(0, 1400))
    })
    page.on('response', r => { if (!r.ok()) errors.push('HTTP ' + r.status()) })
    await page.route('**/*', r => {
      const u = new URL(r.request().url())
      const path = u.pathname.slice(1)
      if (u.origin !== origin.origin || !Object.hasOwn(manifest.files, path)) {
        errors.push('Blocked unlisted asset')
        return r.abort()
      }
      requests.add(path)
      return r.continue()
    })
    const ready = async () => {
      await page.waitForFunction(() => !!window.frame, null, { timeout: 60000 })
      for (const f of Object.keys(manifest.files)) if (!requests.has(f) && !isOnDemandAsset(f,manifest.files))
        throw Error('Missing core asset: ' + f)
    }
    await page.goto(new URL('hub.html' + (manual ? '?manual' : ''), origin).href)
    await ready()
    async function inspect() {
      const state = await page.evaluate(() => {
        const canvas = document.querySelector('canvas')
        return {
          ...window.__GAME_AUDIT__(), ...window.__HUB_FRAME__(),
          width: canvas.width, height: canvas.height, visible: !document.hidden,
          hardwareContext: !canvas.getContext('webgl2').isContextLost(),
        }
      })
      const backend = requireBackend(state.device)
      if (!state.visible || !state.hardwareContext || state.gl || state.manual !== manual ||
          !state.noVideoTextures || !state.noRefsLoadedAsTextures || errors.length)
        throw Error('Invalid WebGL2 frame: ' + errors.join('; '))
      if (state.drawCalls >= 400 || state.drawCalls <= 0) throw Error('Draw budget exceeded: ' + state.drawCalls)
      return { ...state, backend }
    }
    const initial = await inspect()
    return { page, ready, close, inspect, initial, errors, requests, manifest }
  } catch (error) {
    await close()
    throw error
  }
}
