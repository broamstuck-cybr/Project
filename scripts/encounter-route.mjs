import assert from 'node:assert/strict'
import { rules } from '../src/combat/encounter.ts'

// Use Playwright's real keyboard path, fixed simulation time and the production
// renderer. The review bridge accepts time only. No wave skip, HP setters,
// positioning presets or replacement art.
export async function playEncounter(page,take){
  const press=key=>page.keyboard.press(key)
  const advance=(n,paint=false)=>page.evaluate(([n,paint])=>window.__ADVANCE_BATTLE__(n,paint),[n,paint])
  const snapshots={}
  async function shot(name){
    const state=await advance(0,true)
    await page.evaluate(()=>Promise.all([...document.querySelectorAll('#trial img')].map(i=>i.decode())))
    assert(await page.locator('#trial').isVisible())
    assert.equal(await page.locator('#trial .endcard').isVisible(),state.paused||state.result!=='fight')
    assert.equal(await page.locator('#roster').isVisible(),false)
    await take(name,state)
    snapshots[name]=state
    return state
  }

  await press('Enter')
  await press('h')
  await advance(62)
  await press('q')
  await advance(11)
  const gus=await shot('battle_crescent')
  assert.equal(gus.cast,'crescents');assert.equal(gus.active,0)
  assert(gus.hits>=2&&gus.cooldowns[0][0]>0&&gus.effects.includes('arc'))
  assert.equal(gus.marks.length,0,'Stagger must cancel a pending warning')
  await advance(19)
  await press('r')
  await advance(15)
  const whorl=await shot('battle_whorl')
  assert.equal(whorl.cast,'vortex')
  assert(whorl.effects.includes('coil')&&whorl.effects.includes('ring'))
  await press('Tab')
  await advance(5)
  await press('r')
  await advance(22)
  const athy=await shot('battle_volley')
  assert.equal(athy.cast,'volley');assert.equal(athy.active,1)
  assert(athy.cooldowns.every(bank=>bank[2]>0)&&athy.effects.includes('ray'))
  await press('p')
  const stop=await advance(90)
  assert(stop.paused&&stop.step===athy.step)
  await press('b')
  await press('1')
  await press('Enter')
  const start=await advance(0)
  assert.equal(start.step,0);assert.equal(start.active,0)
  assert.equal(start.defeated,0);assert.equal(start.hits,0)
  assert(start.cooldowns.flat().every(n=>n===0))
  const loss=await advance(3600)
  assert.equal(loss.result,'defeat')
  assert.deepEqual(loss.hp,[0,0])
  await press('Enter')
  let b=await advance(0)
  assert.equal(b.result,'fight')
  const tags=['q','e','r','t']
  for(let i=0;i<600&&b.result==='fight';i++){
    const warning=b.foes.find(f=>f.boss&&f.mode==='Telegraph'&&f.left<=25)
    if(warning&&!snapshots.battle_warning){
      const picture=await shot('battle_warning')
      assert(picture.marks.some(([x,z,r])=>x===warning.mark.x&&z===warning.mark.z&&r===warning.radius))
      await page.setViewportSize({width:375,height:812})
      await shot('battle_portrait')
      await page.setViewportSize({width:1280,height:720})
      b=await advance(Math.max(0,warning.left-6))
      assert(b.foes.some(f=>f.boss&&f.mode==='Telegraph'&&f.left<=rules.mechanics.dodgeWindow))
      await page.keyboard.down('d')
      await press('Shift')
      b=await advance(29)
      await page.keyboard.up('d')
      const dodge=await shot('battle_evade')
      assert(dodge.dodges>=1&&dodge.echoes>=2,'A close escape must produce afterimages')
    }
    if(!b.wait){
      if(b.active===0&&i*9>43)await press('Tab')
      const slot=b.cooldowns[b.active].findIndex(n=>n===0)
      await press(tags[slot]??'j')
    }
    b=await advance(9)
  }
  assert(snapshots.battle_warning)
  assert.equal(b.result,'victory')
  assert.equal(b.defeated,rules.waveSizes.reduce((a,b)=>a+b))
  await shot('battle_victory')
  return snapshots
}
