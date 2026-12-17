// Extra, strictly real-time route. No manual camera probes, camera overrides or resolution changes.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { preview } from 'vite'
import { launchHubBrowser, requireBackend } from './hub-browser.mjs'
import { measureHub, checkTiming } from './hub-timing.mjs'
import { hubManifest, isOnDemandAsset } from './hub-manifest.mjs'

const server = await preview({ configFile: 'vite.hub.config.ts', preview: { host: '127.0.0.1', port: 43621, strictPort: true } })
const origin = new URL(server.resolvedUrls.local[0])
const url = new URL('hub.html', origin).href
const allowed = hubManifest()
const errors = [], samples = {}, requests = new Set()
const qa = process.env.SANCTUARY_QA_DIR || 'qa'
mkdirSync(qa, {recursive:true})
let browser
try {
  browser = await launchHubBrowser()
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
  p.on('pageerror', e => errors.push(e.message))
  p.on('console', m => {
    if (m.type() === 'error' || /GL_INVALID|WebGL: INVALID|shader error/i.test(m.text()))
      errors.push(m.text().slice(0,220))
  })
  p.on('response', r => { if (!r.ok()) errors.push('HTTP ' + r.status()) })
  await p.route('**/*', r => {
    const u = new URL(r.request().url())
    const path = u.pathname.slice(1)
    if (u.origin !== origin.origin || !Object.hasOwn(allowed.files, path)) {
      errors.push('Blocked unlisted request')
      return r.abort()
    }
    requests.add(path)
    return r.continue()
  })
  await p.goto(url)
  await p.waitForFunction(() => window.frame, null, { timeout: 60000 })
  const measure = async (id, mode, ms = 2200, settle = 700) => {
    if (settle) await p.waitForTimeout(settle)
    const s = await measureHub(p, ms)
    samples[id] = s
    requireBackend(s.device)
    const [start, end = start] = mode.split('>')
    if (s.startMode !== start || s.endMode !== end) errors.push(id + ': wrong mode ' + s.startMode + '→' + s.endMode)
    errors.push(...checkTiming(s,ms).map(e => id + ': ' + e))
    console.log(id,s.frames,s.elapsed.toFixed(1),s.fps.toFixed(2),s.frameMs.p95,s.peak,s.triangles)
  }
  await measure('opening','intro>title',20000,0)
  await measure('title','title')
  await p.click('[data-action=play]')
  await measure('plaza','play',6000,2500)
  const start = await p.evaluate(()=>game.player.toArray())
  await p.keyboard.down('w')
  try {
    await measure('walking','play',6000,120)
  } finally {
    await p.keyboard.up('w')
  }
  const moved = await p.evaluate(([x,y,z])=>Math.hypot(game.player.x-x,game.player.y-y,game.player.z-z),start)
  if (moved < 10) errors.push('Walking did not traverse the plaza')
  samples.walking.metres = moved
  for (const [i,zone] of ['rift','spire','pavilion','garden','forge','cafe','pergola'].entries()){
    await p.keyboard.press('m')
    await p.click('[data-action=zone' + i + ']')
    await measure(zone,'play')
    if (!await p.evaluate(i => game.near === i, i)) errors.push('Wrong landmark: ' + zone)
  }
  await p.keyboard.press('f')
  await measure('bench','sit')
  await p.keyboard.press('Escape')
  await p.keyboard.press('c')
  await measure('showcase','heroes')
  await p.keyboard.press('Escape')
  await p.keyboard.press('Escape')
  await measure('menu','system')
  for (const f of Object.keys(allowed.files)) if (!requests.has(f) && !isOnDemandAsset(f,allowed.files))
    errors.push('Missing core asset: ' + f)
} catch(e) {
  errors.push(String(e).slice(0,300))
} finally {
  await browser?.close()
  server.httpServer.close()
  writeFileSync(join(qa,'hub-route.json'), JSON.stringify({build:allowed.digest,requests:[...requests].sort(),samples,errors},null,2)+'\n')
  if(errors.length) { console.error(errors.slice(0,5)); process.exitCode=1 }
}
