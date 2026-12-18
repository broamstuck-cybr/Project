import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { chapters } from '../src/hub/campaign.ts'
import { openSession } from './hub-session.mjs'

const out = process.env.SANCTUARY_QA_DIR || '.cache/voyage'
mkdirSync(out,{recursive:true})
const { page:p, ready, close, inspect, initial, errors, manifest } = await openSession()
p.setDefaultTimeout(25000)
const report = { build:manifest.digest, device:initial.device, preset:initial.preset, stages:[], errors }
const key = k => p.keyboard.press(k)
const control = name => p.locator('[data-action="'+name+'"]')
const capture = id => p.screenshot({path:out+'/'+id+'.jpg',quality:94,animations:'disabled'})
const progress = () => p.evaluate(() => JSON.parse(localStorage.getItem('sanctuary.state')))
try {
  await control('skip').click()
  await control('settings').click()
  await control('page4').click()
  await p.locator('[data-key="Language"]').selectOption('Tiếng Việt')
  await control('page5').click()
  await p.locator('[data-key="Play intro"]').click()
  await key('Escape')
  await key('Enter')
  await key('j')
  assert.equal(await p.locator('.route button:disabled').count(),2)
  await capture('start')
  await control('zone0').click()
  for(const [i,stage] of chapters.entries()){
    const before = await progress()
    await key('f')
    assert.equal(await control('chapter'+i).getAttribute('aria-pressed'),'true')
    await control('launch').click()
    await p.waitForFunction(i=>game.chapter===i && game.wave===0,i)
    const {drawCalls,gl}=await inspect()
    const log = {area:stage.name,drawCalls,gl,waves:[],jumps:0}
    report.stages.push(log)
    await capture('area'+i)
    await p.keyboard.down('w')
    try { await p.waitForFunction(z=>game.player.z < z+1.12,stage.z) }
    finally { await p.keyboard.up('w') }
    let warning=false
    for(let j=0;j<420;j++){
      const action = await p.waitForFunction(()=>{
        if(game.wave<0) return {ended:true}
        const t = game.actionTime, left = game.strike-t
        const dodge = left < .51 && left>.18 && game.elevation===0 && game.vy===0
        if(!dodge && game.swing-t>=.29)return false
        return {dodge,left,wave:game.wave,slot:[4,2,1,3].find(s=>game.cd[game.active][s]<=t)??0}
      })
      const state=await action.jsonValue()
      await action.dispose()
      if(state.ended)break
      if(log.waves.at(-1)!==state.wave+1) {
        log.waves.push(state.wave+1)
        console.log(stage.name,log.waves)
        if(state.wave===stage.waves.length-1) await capture('boss'+i)
      }
      if(state.dodge){ await key('Space'); log.jumps++ }
      await key('kqxer'[state.slot])
      if(!warning && state.left>.61 && state.left<.9 && state.wave===stage.waves.length-1){
        await capture('warning'+i)
        warning=true
      }
    }
    const after = await progress()
    console.log('Return',after,errors)
    assert.equal(after.completed,i+1)
    assert.equal(after.clears,i+1)
    assert.equal(log.waves.length,stage.waves.length)
    for(const currency of ['coins','shards','xp']) assert.equal(after[currency]-before[currency],stage[currency])
    await inspect()
  }
  await capture('victory')
  const won=await progress()
  await p.reload()
  await ready()
  assert.deepEqual(await progress(),won)
  await key('Enter')
  await key('j')
  assert.equal(await p.locator('.route button:disabled').count(),0)
  await capture('complete')
  await inspect()
  report.afterReload=won
  assert.deepEqual(errors,[])
  writeFileSync(out+'/run.json',JSON.stringify(report,null,2)+'\n')
} finally { await close() }
