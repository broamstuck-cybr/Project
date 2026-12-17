// Lock the lens, shader clock, pose and exposure; vary only the public time
// slider. The measurements sample the real WebGL drawing buffer, never the HUD.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import sharp from 'sharp'
import { openSession } from './hub-session.mjs'
import { hubManifest } from './hub-manifest.mjs'
import { skyClock } from '../src/hub/sky-clock.ts'

const qa = process.env.SANCTUARY_QA_DIR || 'qa'
mkdirSync(qa, { recursive: true })
const { page: p, inspect, errors, manifest, initial, close } = await openSession({ manual: true })
const report = { build: manifest.digest, backend: initial.backend, status:'failed',
  width:initial.width, height:initial.height, sample:'320×180, same lens, t=22s',
  samples: [], percentOver8: {}, errors }
const click = action => p.click('[data-action="' + action + '"]')
const frames = []
async function sample() {
  const response = await p.evaluate(() => {
    // Allow all passes to observe the new shadow atlas, environment and post FX.
    window.frame(22)
    window.frame(22)
    const canvas = document.querySelector('canvas')
    const small = document.createElement('canvas')
    small.width = 320
    small.height = 180
    const ctx = small.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(canvas, 0, 0, 320, 180)
    return { hour: game.hour, camera: [...camera.matrixWorld.elements, ...camera.projectionMatrix.elements],
      png: small.toDataURL().split(',')[1] }
  })
  const state = await inspect()
  assert.equal(state.width, 1280)
  assert.equal(state.height, 720)
  const png = Buffer.from(response.png, 'base64')
  const rgb = await sharp(png).removeAlpha().raw().toBuffer()
  let value = 0
  for (let i = 0; i < rgb.length; i += 3) value += .2126 * rgb[i] + .7152 * rgb[i + 1] + .0722 * rgb[i + 2]
  return { ...response, rgb, png, meanY: +(value * 3 / rgb.length).toFixed(3) }
}
function compare(a,b) {
  assert.deepEqual(a.camera, b.camera, 'The fixed camera moved')
  let n = 0
  for (let i = 0; i < a.rgb.length; i += 3) {
    if (Math.max(Math.abs(a.rgb[i] - b.rgb[i]), Math.abs(a.rgb[i+1] - b.rgb[i+1]),
      Math.abs(a.rgb[i+2] - b.rgb[i+2])) > 8) n++
  }
  return +(300 * n / a.rgb.length).toFixed(3)
}
try {
  await click('skip')
  await click('time')
  const input = p.locator('[data-hour]')
  await input.press('Home')
  for (let i = 0; i < 48; i++) {
    if (i) await input.press('ArrowRight')
    const frame = await sample()
    assert.equal(frame.hour, i / 2)
    const sky = skyClock(frame.hour)
    for (const x of Object.values(sky)) assert(Number.isFinite(x))
    const sha = createHash('sha256').update(frame.rgb).digest('hex')
    report.samples.push({ hour: frame.hour, meanY: frame.meanY, sha })
    frames.push(frame)
  }
  assert.equal(new Set(report.samples.map(s=>s.sha)).size,48,'Missing distinct slider steps')
  for (const [a,b,min] of [[0,12,50],[6,18,8],[9,15,8],[1,23,1],[16.5,18.5,15]]) {
    const percent = compare(frames[a*2],frames[b*2])
    report.percentOver8[a+' vs '+b] = percent
    console.log(a,b,percent)
    assert(percent > min,'Lighting response too small: ' + a + ' vs ' + b)
  }
  // Return to the same time from the other end; unrelated animation must not
  // masquerade as a lighting response.
  await input.press('Home')
  const repeat = await sample()
  report.repeat = compare(frames[0],repeat)
  assert(report.repeat < .1, 'Unstable fixed shot')
  await click('night')
  await p.keyboard.press('Escape')
  await click('settings')
  const exposure = p.locator('[data-key="Exposure"]')
  await exposure.press('Home')
  const low = await sample()
  await exposure.press('End')
  const high = await sample()
  report.exposure = { low:low.meanY, high:high.meanY, percent:compare(low,high) }
  assert(high.meanY > low.meanY + 15 && report.exposure.percent > 35, 'Exposure is not driving the real frame')
  await exposure.press('Home')
  for(let i=0;i<11;i++) await exposure.press('ArrowRight')
  const bounced = await sample()
  await p.locator('[data-key="Bounced light"]').uncheck()
  const direct = await sample()
  const bouncePercent=compare(direct,bounced)
  report.bounce={directY:direct.meanY,bouncedY:bounced.meanY,percent:bouncePercent}
  assert(bounced.meanY > direct.meanY && bouncePercent>.2,'Indirect bake is not affecting rendered pixels')
  assert.deepEqual(errors, [])
  assert.equal(hubManifest().digest,manifest.digest)
  report.status='passed'
} catch (e) {
  console.error(e)
  errors.push(String(e).slice(0,180))
  process.exitCode=1
} finally {
  await close()
  if (frames.length===48) {
    const shots = [0,3,5.5,6,8,10,12,15,16.5,18.5,20,22].map((h,i)=>({
      input:frames[2*h].png, left:(i%3)*320, top:Math.floor(i/3)*180,
    }))
    mkdirSync('.cache/qa-private',{recursive:true})
    await sharp({create:{width:960,height:720,channels:3,background:'black'}})
      .composite(shots).png().toFile('.cache/qa-private/sky-clock.png')
  }
  console.log(report.exposure, report.status)
  writeFileSync(join(qa,'hub-lighting.json'),JSON.stringify(report,null,2)+'\n')
}
