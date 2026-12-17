// Compact, deterministic review against the published Tide cameras.
// Only encode the comparison sheets. The source PNGs stay in memory.
import { strict as assert } from 'node:assert'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { openSession } from './hub-session.mjs'
import { sourceAudit } from './anti-cheat-audit.mjs'

const output = process.env.SANCTUARY_QA_DIR || '.cache/coastal-light'
const before = JSON.parse(readFileSync('qa/tide/environment.json','utf8'))
const lenses = ['basin','gate','cascade','coast','sun','night']
const sky = JSON.parse(readFileSync('qa/sky/review.json','utf8'))
const terrain = process.argv.includes('--terrain')
const requested = process.argv.slice(2).filter(k => k !== '--terrain')
if (terrain) lenses.splice(0,lenses.length,'coast','sea','basin','night','sun','market')
const selected = requested.length ? requested : lenses
for (const id of selected) assert.ok(lenses.includes(id))
assert.deepEqual(sourceAudit(), [])
const quick = process.env.SANCTUARY_DRAFT === '1'
const width = quick ? 768 : before.width
const height = quick ? 432 : before.height
mkdirSync(output,{recursive:true})
const { page, initial, errors, close, inspect, manifest } = await openSession({ manual: true, width, height })
const report = { build:manifest.digest, baseline:before.build, width, height,
  backend:initial.backend, status:'failed', shots:{}, errors }
try {
  assert.ok(initial.heroes.every(hero => hero.source.startsWith('kit/')))
  for (const id of selected) {
    const pose = before.lenses[id]
    const time = before.shots[id].time
    const frame = Buffer.from(await page.evaluate(async ([[hour, eye, target, fov], clock]) => {
      window.__SET_CAMERA_PROBE__('rift')
      game.hour = hour
      camera.position.fromArray(eye)
      camera.lookAt(...target)
      camera.fov = fov
      camera.updateProjectionMatrix()
      await window.__PREPARE_DISTRICTS__()
      window.frame(clock)
      return document.querySelector('canvas').toDataURL().split(',')[1]
    }, [pose,time]), 'base64')
    const s = await inspect()
    assert.equal(s.width,width)
    assert.equal(s.height,height)
    assert.equal(s.preset,'High')
    assert.equal(s.districts.errors,0)
    assert.equal(s.gl,0)
    assert.equal(s.noVideoTextures,true)
    assert.equal(s.noRefsLoadedAsTextures,true)
    assert.ok(s.drawCalls<400)
    const fromSky = terrain && Object.hasOwn(sky.shots,id)
    const source = fromSky
      ? sharp('qa/sky/'+id+'.jpg').extract({left:sky.width+4,top:0,width:sky.width,height:sky.height})
      : sharp('qa/tide/'+id+'.jpg')
    const old = await source.resize(width,height).png().toBuffer()
    const {channels} = await sharp(frame).stats()
    assert.ok(channels.slice(0,3).every(c => c.stdev > 9), 'Flat frame')
    await sharp({create:{width:2*width+4,height,channels:3,background:'#091321'}})
      .composite([{input:old,left:0,top:0},{input:frame,left:width+4,top:0}])
      .jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile(join(output,id+'.jpg'))
    report.shots[id] = { baseline:fromSky?sky.build:before.build,pose,time,gl:s.gl,drawCalls:s.drawCalls,
      noRefsLoadedAsTextures:s.noRefsLoadedAsTextures,noVideoTextures:s.noVideoTextures }
    console.log(id, s.drawCalls, s.gl)
  }
  assert.deepEqual(errors,[])
  report.status='passed'
} finally {
  await close()
  writeFileSync(join(output,'review.json'),JSON.stringify(report,null,2)+'\n')
}
