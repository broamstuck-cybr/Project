import { resolve } from 'node:path'
if (existsSync('.cache/ms-playwright'))
  process.env.PLAYWRIGHT_BROWSERS_PATH ??= resolve('.cache/ms-playwright')
const { chromium } = await import('playwright')
import sharp from 'sharp'
import { preview } from 'vite'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { sourceAudit } from './anti-cheat-audit.mjs'
const errors = sourceAudit(),
  captures = {},
  metrics = {}
const W = 1280,
  H = 720
const check = (ok, reason) => {
  if (!ok) errors.push(reason)
}
const server = await preview({
  configFile: 'vite.hub.config.ts',
  preview: { host: '127.0.0.1', port: 4287, strictPort: true },
})
const browser = await chromium.launch({
  args: ['--enable-unsafe-swiftshader', '--disable-dev-shm-usage', '--ignore-gpu-blocklist'],
})
const url = server.resolvedUrls.local[0] + 'hub.html'
mkdirSync('qa', { recursive: true })
function monitor(page) {
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || /GL_INVALID|WebGL: INVALID|shader error/i.test(m.text()))
      errors.push(m.text().slice(0, 512))
  })
  page.on('request', (r) =>
    check(!decodeURIComponent(r.url()).includes('/refs/'), 'Private resource requested'),
  )
}
async function changed(a, b) {
  const [l, r] = await Promise.all([a, b].map((p) => sharp(p).removeAlpha().raw().toBuffer()))
  let n = 0
  for (let i = 0; i < l.length; i += 3)
    if (Math.max(...[0, 1, 2].map((j) => Math.abs(l[i + j] - r[i + j]))) > 8) n++
  return +((100 * n * 3) / l.length).toFixed(3)
}
async function diff(name, ref, id) {
  if (!existsSync(ref)) {
    errors.push('Missing ' + ref)
    return
  }
  const input = await sharp(ref).resize(W, H, { fit: 'contain' }).png().toBuffer()
  await sharp({ create: { width: W * 2, height: H, channels: 3, background: '#111827' } })
    .composite([
      { input, left: 0, top: 0 },
      { input: 'qa/' + id + '.png', left: W, top: 0 },
    ])
    .png()
    .toFile('qa/' + name + '.png')
}
try {
  const p = await browser.newPage({ viewport: { width: W, height: H }, reducedMotion: 'reduce' })
  monitor(p)
  await p.goto(url + '?manual')
  await p.waitForFunction(() => window.frame, null, { timeout: 60000 })
  const draw = async (t) =>
    p.evaluate((t) => {
      window.frame(t)
      return window.__GAME_AUDIT__()
    }, t)
  const mode = (m) => p.evaluate((m) => window.game.go(m), m)
  const shot = async (id, t = 22) => {
    const a = await draw(t)
    captures[id] = a
    console.log(id, a.drawCalls, a.gl)
    check(
      a.gl === 0 && a.noRefsLoadedAsTextures && a.noVideoTextures && a.skinnedBones >= 15,
      'WebGL or rig ' + id,
    )
    check(a.drawCalls < (id.startsWith('s1_') ? 350 : 400), 'Draw calls ' + id)
    check(
      ['rift', 'spire', 'garden', 'pavilion', 'forge', 'cafe', 'pergola', 'plaza'].every((n) =>
        a.regions.includes(n),
      ),
      'Landmark set',
    )
    const ok = await p.evaluate(() =>
      [...document.querySelectorAll('#SystemMenu *,#CharacterShowcase *')].every((e) => {
        const s = getComputedStyle(e),
          r = e.getBoundingClientRect()
        return (
          !(
            e instanceof HTMLImageElement ||
            e instanceof HTMLVideoElement ||
            s.backgroundImage.includes('url(')
          ) || Math.max(r.width, r.height) <= 160
        )
      }),
    )
    check(ok, 'DOM cutout ' + id)
    return p.screenshot({ path: 'qa/' + id + '.png', animations: 'disabled' })
  }
  const pixels = () =>
    p
      .evaluate(() => document.querySelector('canvas').toDataURL().split(',')[1])
      .then((s) => Buffer.from(s, 'base64'))
  for (const [id, label] of Object.entries({
    master: '01_master_overview',
    rift: '02_rift_gate',
    pergola: '03_pergola_cafe',
    pavilion: '04_pavilion_forge_ruins',
  })) {
    await p.evaluate((id) => window.__SET_CAMERA_PROBE__(id), id)
    await shot('s1_' + label, 2)
    if (id === 'master') {
      const a = await pixels()
      await p.evaluate(() => (window.camera.position.x += 3))
      await draw(2)
      metrics.parallaxPercent = await changed(a, await pixels())
      check(metrics.parallaxPercent > 10, '3 m parallax')
    }
  }
  await diff('s1_diff_master', 'refs/hub/concepts/01_master_day.png', 's1_01_master_overview')
  await p.evaluate(() => window.__SET_CAMERA_PROBE__('intro'))
  await shot('s2_05_twilight_comet', 6.8)
  await shot('s2_06_street_liyue', 11.8)
  await shot('s2_00_gold_target', 20)
  await diff('s2_diff_gold', 'refs/hub/00_GOLD_STANDARD_TARGET.png', 's2_00_gold_target')
  await diff('s2_diff_street', 'refs/hub/concepts/06_street_liyue_dusk.png', 's2_06_street_liyue')
  await p.evaluate(() => window.__SET_CAMERA_PROBE__('cast'))
  await shot('s2_heroes_closeup')
  await mode('title')
  await shot('s3_title_menu')
  await p.click('[data-action="settings"]')
  await shot('s3_settings_modal')
  for (let i = 0; i < 6; i++) {
    await p.click('[data-action="page' + i + '"]')
    check((await p.locator('.options input,.options select').count()) > 0, 'Settings tab ' + i)
  }
  await p.keyboard.press('Escape')
  await p.click('[data-action="play"]')
  await shot('final_hub')
  await p.keyboard.press('Escape')
  await shot('final_system')
  await p.keyboard.press('Escape')
  await p.keyboard.press('c')
  await shot('final_roxie')
  const front = await pixels()
  await p.mouse.move(778, 418)
  await p.mouse.down()
  await p.mouse.move(1028, 418, { steps: 9 })
  await p.mouse.up()
  await draw(22.2)
  const side = await pixels()
  metrics.dragPercent = await changed(front, side)
  check(metrics.dragPercent > 5, 'Hero drag')
  await draw(23.2)
  metrics.idlePercent = await changed(side, await pixels())
  check(metrics.idlePercent > 0.5, 'Idle animation')
  await p.mouse.move(1028, 418)
  await p.mouse.down()
  await p.mouse.move(778, 418, { steps: 6 })
  await p.mouse.up()
  await p.keyboard.press('2')
  await shot('final_gus', 23.5)
  await p.keyboard.press('1')
  await p.keyboard.press('Escape')
  for (let i = 0; i < 7; i++) {
    await p.keyboard.press('m')
    await p.click('[data-action="zone' + i + '"]')
    await draw(24 + i)
    if (!i) await shot('s3_interact_portal', 24)
    await p.keyboard.press('f')
    check(
      (await p.evaluate(() => window.game.mode)) ===
        ['campaign', 'events', 'armory', 'map', 'forge', 'cafe', 'sit'][i],
      'Interaction ' + i,
    )
    if (i === 6) await shot('s3_pergola_sit_mode', 31)
    await p.keyboard.press('Escape')
  }
  await p.keyboard.press('j')
  await p.click('[data-action="launch"]')
  check((await p.evaluate(() => game.wave)) === 0, 'Mission entry')
  await draw(32)
  await p.click('[data-action="leave"]')
  check(await p.evaluate(() => game.wave === -1 && game.mode === 'play'), 'Mission return')
  // Exercise real UI actions, including the settings that affect native drawing-buffer size.
  await p.keyboard.press('F1')
  await p.selectOption('select[data-key="Preset"]', 'Low')
  check(await p.evaluate(() => document.querySelector('canvas').width === 704), 'Low draw buffer')
  await p.selectOption('select[data-key="Preset"]', 'High')
  check(await p.evaluate(() => document.querySelector('canvas').width === 1280), 'High draw buffer')
  await p.click('[data-action="page4"]')
  await p.selectOption('select[data-key="Language"]', 'Tiếng Việt')
  check(
    await p.evaluate(
      () =>
        document.documentElement.lang === 'vi' &&
        JSON.parse(localStorage.getItem('sanctuary.options')).Language === 'Tiếng Việt',
    ),
    'Saved language',
  )
  await p.keyboard.press('Escape')
  await p.keyboard.press('p')
  await p.click('[data-action="pose"]')
  await p.keyboard.press('h')
  await draw(33)
  check(await p.evaluate(() => game.mode === 'photo' && game.hidden && game.pose), 'Photo mode')
  const [download] = await Promise.all([p.waitForEvent('download'), p.keyboard.press('Enter')])
  const png = await sharp(await download.path()).metadata()
  check(png.format === 'png' && png.width === W && png.height === H, 'Photo export')
  await p.keyboard.press('p')
  await p.keyboard.press('m')
  await p.click('[data-action="zone4"]')
  await p.keyboard.press('f')
  await p.click('[data-action="upgrade"]')
  check(
    await p.evaluate(() => JSON.parse(localStorage.getItem('sanctuary.state')).upgrades[1] === 1),
    'Forge upgrade',
  )
  await p.keyboard.press('Escape')
  await p.keyboard.press('Escape')
  await p.click('[data-action="time"]')
  await p.click('[data-action="day"]')
  check(await p.evaluate(() => game.hour === 16.5), 'Golden hour')
  await p.click('[data-action="night"]')
  check(await p.evaluate(() => game.hour === 18.5), 'Twilight')
  await p.close()
  for (const [n, ref, id] of [
    ['gold', 'hub/00_GOLD_STANDARD_TARGET', 'final_hub'],
    ['system', 'ui/ui_modern_system_menu', 'final_system'],
    ['settings', 'ui/ui_modern_settings', 's3_settings_modal'],
    ['roxie', 'characters/athy_turnaround', 'final_roxie'],
  ])
    await diff('final_diff_' + n, 'refs/' + ref + '.png', id)
  // Unpaused wall-clock test. Force the device to finish the last render before sampling elapsed time.
  const live = await browser.newPage({ viewport: { width: W, height: H } })
  monitor(live)
  await live.goto(url)
  await live.waitForFunction(() => window.frame, null, { timeout: 60000 })
  await live.evaluate(() => game.go('play'))
  await live.waitForTimeout(2500)
  Object.assign(
    metrics,
    await live.evaluate(async () => {
      const canvas = document.querySelector('canvas'),
        gl = canvas.getContext('webgl2')
      const flush = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
      flush()
      const start = performance.now()
      let count = 0,
        peak = 0
      do {
        await new Promise((resolve) => requestAnimationFrame(resolve))
        count++
        peak = Math.max(peak, window.__GAME_AUDIT__().drawCalls)
      } while (count < 9 || performance.now() - start < 6000)
      flush()
      const elapsed = performance.now() - start
      return {
        device: window.__GAME_AUDIT__().device,
        width: canvas.width,
        height: canvas.height,
        frames: count,
        elapsed,
        peak,
        fps: +((count * 1000) / elapsed).toFixed(2),
      }
    }),
  )
  check(metrics.fps >= 45, 'Sustained FPS below 45')
  check(metrics.peak < 400, 'Live draw calls')
} catch (e) {
  errors.push(String(e))
  console.error(e)
} finally {
  await browser.close()
  server.httpServer.close()
  const report = { metrics, captures, errors: [...new Set(errors)] }
  writeFileSync('qa/hub-audit.json', JSON.stringify(report, null, 2) + '\n')
  console.log(metrics, report.errors.slice(0, 12))
  if (errors.length) process.exitCode = 1
}
