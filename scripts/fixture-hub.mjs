// Run only against the scratch fixture build. No fixtures belong in production.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { openSession } from './hub-session.mjs'
const {page:p,inspect,close,manifest,errors,requests} = await openSession()
const report={status:'failed',build:manifest.digest,steps:[],errors}
const key=k=>p.keyboard.press(k)
const click=a=>p.click('[data-action="'+a+'"]')
const inspectState=async (state,action) => {
  const outcome=await p.waitForFunction(state => {
    const audit=window.__GAME_AUDIT__()
    const active=audit.heroes.find(h=>h.name===audit.hero)
    if(active.state===state)return {state,active:audit.hero,source:active.source,rig: audit.skinnedBones}
  },state)
  report.steps.push({action,...await outcome.jsonValue()})
  await inspect()
}
try {
  const first=await inspect()
  assert.equal(first.landmarks.length,7)
  assert(first.landmarks.every(site=>site.status==='loaded'))
  report.landmarks=first.landmarks.map(x=>[x.id,x.height])
  assert.deepEqual(first.heroes.map(h=>h.source),['characters/Traveler.glb','characters/Mira.vrm'])
  assert(first.heroes.every(h=>h.clips.length===10 && h.rejected.length===0))
  assert(requests.has('models/characters/Mira.vrm') && !requests.has('models/characters/Mira.glb'))
  assert([...requests].some(path=>path.startsWith('assets/three-vrm.module-')))
  await click('skip')
  await click('play')
  await inspectState('Idle','enter')
  await p.keyboard.down('w')
  try {
    await inspectState('Walk','hold W')
    await p.keyboard.down('Shift')
    try { await inspectState('Run','W + Shift') }
    finally { await p.keyboard.up('Shift') }
  } finally { await p.keyboard.up('w') }
  await key('Space')
  await inspectState('Jump','Space')
  await p.waitForFunction(()=>game.elevation===0)
  for(const [id,action] of ['q','x','e','r'].entries()) {
    if (id) await p.waitForFunction(()=>game.swing<=game.actionTime)
    await key(action)
    await inspectState('Skill'+(id+1),action)
  }
  await key('c')
  await click('pose')
  await inspectState('WeaponInspect','character preview')
  await key('Escape')
  await key('m')
  await click('zone6')
  await key('f')
  await inspectState('Sit','pergola bench')
  await key('Escape')
  await key('2')
  await inspectState('Idle','swap to GLB Traveler')
  assert.deepEqual(errors,[])
  report.status='passed'
} catch(error) {
  errors.push(String(error).slice(0,174));console.error(error);process.exitCode=1
} finally {
  await close()
  report.requests=[...requests].sort()
  console.log(report.status,report.steps.length,report.landmarks?.length)
  if(process.env.SANCTUARY_FIXTURE_REPORT)writeFileSync(process.env.SANCTUARY_FIXTURE_REPORT,JSON.stringify(report,null,2)+'\n')
}
