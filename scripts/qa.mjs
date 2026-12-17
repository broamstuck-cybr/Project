import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdir, readFile, readdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { preview } from 'vite'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { VRMLoaderPlugin } from '@pixiv/three-vrm'
import RAPIER from '@dimforge/rapier3d-compat'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
process.env.PLAYWRIGHT_BROWSERS_PATH ??= resolve('.cache/ms-playwright')
process.env.TMPDIR = resolve('.cache/tmp')
await mkdir(process.env.TMPDIR, { recursive: true })
const { chromium } = await import('playwright')
const manifest = JSON.parse(await readFile('assets/manifest.json', 'utf8'))
const expected = manifest.props.length + manifest.art.length + manifest.hdri.length + manifest.pbr.reduce((n, m) => n + Object.keys(m.maps).length, 0)

// The local workflow document is private. Public checkouts still require the full guide set.
const guides=await readdir('skills')
const local=existsSync('AGENTS.md') ? await readFile('AGENTS.md', 'utf8') : null
for (let i=1;i<=7;i++){
  const matches=guides.filter(name=>name.startsWith('0'+i+'-')&&name.endsWith('.md'))
  assert.equal(matches.length,1,'Expected a unique guide 0'+i)
  const path='skills/'+matches[0]
  assert((await readFile(path,'utf8')).trim().length>100,'Empty '+path)
  if(local!==null)assert(local.includes('('+path+')'),'Missing local link for '+path)
}
console.log(local===null?'All 7 public guides present':'7 local guide links resolved')

let vrm
const loader = new GLTFLoader().register(parser => vrm = new VRMLoaderPlugin(parser))
await loader.parseAsync(JSON.stringify({ asset: { version: '2.0' }, scenes: [{}], scene: 0 }), '')
assert(vrm instanceof VRMLoaderPlugin)
await RAPIER.init()
const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic())
world.createCollider(RAPIER.ColliderDesc.ball(1), body)
world.step()
assert(body.translation().y < 0)
world.free()
console.log('VRM plugin initialized and Rapier physics step passed')

const server = await preview({ preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' })
let browser
try {
  browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
  const page = await browser.newPage({ viewport: { width: 1200, height: 840 } })
  const errors = []
  const loaded = new Set()
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text())
    if (['error', 'warning'].includes(msg.type())) console.log(msg.type(), msg.text())
  })
  page.on('requestfailed', req => errors.push(req.url()))
  page.on('response', r => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
    if (r.ok() && /\.(webp|png|hdr)$/.test(r.url())) loaded.add(r.url())
  })
  await page.goto('http://127.0.0.1:' + server.httpServer.address().port + '/materials.html')
  await page.waitForSelector('output[data-unused-manifest-assets], output[data-failure]', { timeout: 90000 })
  const result = await page.locator('output').innerText()
  assert.deepEqual(errors, [])
  assert.equal(await page.locator('output').getAttribute('data-unused-manifest-assets'), '0', result)
  assert.equal(loaded.size, expected)
  // Read the middle of each swatch to exclude gutters. Reject blanks and identical lighting.
  const measurements = await page.locator('canvas').evaluateAll((rows, count) => rows.map(row => {
    const step = row.width / count
    return Array.from({ length: count }, (_, i) => {
      const data = row.getContext('2d').getImageData(i * step + step / 4, step / 4, step / 2, step / 2).data
      let sum = 0, min = 255, max = 0
      for (let j = 0; j < data.length; j += 4) {
        const value = (data[j] + data[j + 1] + data[j + 2]) / 3
        min = Math.min(min, value)
        max = Math.max(max, value)
        sum += value
      }
      return { mean: Math.round(4 * sum / data.length), range: Math.round(max - min) }
    })
  }), manifest.pbr.length)
  await page.screenshot({ path: '.cache/proofs.png', fullPage: true })
  assert.equal(measurements.length, manifest.hdri.length)
  for (const tile of measurements.flat()) assert(tile.range > 5 && tile.mean > 2 && tile.mean < 253, JSON.stringify(tile))
  assert.equal(new Set(measurements.map(row => JSON.stringify(row))).size, manifest.hdri.length)
  console.log('Chromium', browser.version(), result, '· unusedManifestAssets === 0')
} finally {
  await browser?.close()
  await server.close()
}
