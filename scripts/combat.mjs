import assert from 'node:assert/strict'
import * as T from 'three'
import { Encounter,bindings,party,rules,HZ } from '../src/combat/encounter.ts'
import { hero } from '../src/character/hero.ts'
import { movement } from '../src/core/movement.ts'
import { buildPass } from '../src/world/pass.ts'

const spawn=()=>({x:0,y:0,z:0,yaw:Math.PI})
const hold=(b,n,p=spawn())=>{
  for(let i=0;i<n;i++)b.tick(p,()=>p)
}
const strikes=b=>b.cues.filter(c=>c.kind==='strike').map(c=>c.attack)
for(const [i,h] of party.entries()){
  const styles=new Set()
  for(const [s,skill] of h.skills.entries()){
    const b=new Encounter(i)
    b.input(bindings[s+1])
    hold(b,skill.impact)
    assert.equal(strikes(b).length,1)
    assert.equal(strikes(b)[0].move.style,skill.style)
    assert.equal(b.timers[i][s],Math.ceil(skill.cooldown*HZ)-skill.impact+1)
    assert(b.timers[1-i].every(cd=>!cd))
    styles.add(skill.style)
    b.input(bindings[s+1])
    hold(b,skill.total+6)
    assert.equal(strikes(b).length,1,'Cooling ability recast')
  }
  assert.equal(styles.size,4)
}
for(const order of [['KeyQ','Tab'],['Tab','KeyQ']]){
  const b=new Encounter(),first=Number(order[0]==='Tab')
  for(const code of order)b.input(code)
  const contact=party[first].skills[0].impact
  for(let i=0;i<contact;i++)b.tick(spawn(),intent=>{
    assert.equal(intent.swing?.owner,first,'No pose for outgoing cast')
    assert.equal(b.active,first)
    return spawn()
  })
  assert.equal(strikes(b)[0].owner,first)
  hold(b,1)
  assert.equal(b.active,1)
  assert(b.timers[first][0]>0&&!b.timers[1-first][0])
}
{
  const b=new Encounter()
  b.input('KeyJ');hold(b,10)
  b.input('KeyJ');hold(b,18)
  b.input('Tab');hold(b,1)
  b.input('KeyJ');hold(b,12)
  assert.deepEqual(strikes(b).map(x=>[x.owner,x.link]),[[0,0],[0,1],[1,2]])
  hold(b,rules.mechanics.chain)
  assert.equal(b.chain,0)
}
for(const fps of [30,60,120,144,239]){
  const b=new Encounter()
  b.stop=rules.mechanics.stopSeconds
  let ticks=0
  for(let i=0;i<fps;i++)b.advance(1/fps,()=>ticks++)
  assert.equal(ticks,Math.floor((1-.045)*HZ))
  b.advance(.045,()=>ticks++)
  assert.equal(ticks,HZ)
}
{
  function warning(){
    const b=new Encounter()
    for(let n=0;n<240;n++){
      hold(b,1)
      const f=b.foes.find(x=>x.mode==='Telegraph')
      if(f)return {b,f}
    }
    throw Error('No telegraph')
  }
  const {b,f}=warning()
  const mark={...f.mark}
  hold(b,f.left-1,{...spawn(),z:3.45})
  assert.deepEqual(f.mark,mark)
  assert.equal(f.mode,'Telegraph')
  hold(b,1,{...spawn(),z:3.45})
  assert.equal(f.mode,'Attack')
  assert.deepEqual(b.hp,party.map(h=>h.hp))
  const exposed=warning()
  hold(exposed.b,exposed.f.left)
  assert.equal(exposed.b.hp[0],party[0].hp-exposed.f.move.power)
  const dodge=warning()
  hold(dodge.b,dodge.f.left-4)
  dodge.b.input('ShiftRight');hold(dodge.b,4)
  assert.equal(dodge.b.dodges,1)
  assert(dodge.b.slow>0)
  assert.equal(dodge.b.hp[0],party[0].hp)
  const cancel=warning()
  hold(cancel.b,cancel.f.left-11)
  cancel.b.input('KeyQ')
  hold(cancel.b,11)
  assert.notEqual(cancel.f.mode,'Attack')
  assert.equal(cancel.b.hp[0],party[0].hp)
}
{
  const b=new Encounter()
  hold(b,6000)
  assert.equal(b.result,'defeat');assert.deepEqual(b.hp,[0,0])
  const last=b.step
  b.input('Tab');b.input('KeyQ');hold(b,50)
  assert.equal(b.step,last)
}

// Play through real collision and animation. All commands go through the
// ordinary queue; no altered combat properties, hit injection or spawn skip.
const events=new EventTarget()
globalThis.addEventListener=events.addEventListener.bind(events)
const canvas=Object.assign(new EventTarget(),{setPointerCapture(){}})
const camera=new T.PerspectiveCamera(52,16/9,.045,270)
const maps=Array.from({length:5},()=>new T.MeshStandardMaterial())
const bloom={selection:new Set()}
const {solids}=buildPass(new T.Scene(),maps,bloom)
const actors=party.map((_,i)=>hero(i,maps[3],maps[4],{apply(){}},bloom))
const driver=await movement(camera,canvas,solids,actors)
const key=(code,down=true,repeat=false)=>events.dispatchEvent(Object.assign(new Event(down?'keydown':'keyup'),{code,repeat}))
key('KeyS');for(let i=0;i<210;i++)driver.update(1/HZ)
assert(driver.stats().position.z>11)
key('Space');driver.update(1/HZ)
driver.mode('combat');driver.reset(0)
assert.equal(driver.stats().action,'Idle')
assert.equal(driver.stats().position.z,0)
assert(driver.stats().grounded)
key('KeyS',true,true)
const combat=new Encounter()
const pose=()=>{
  const root=actors[driver.stats().active].root
  return {x:root.position.x,y:root.position.y,z:root.position.z,yaw:root.rotation.y}
}
const all=new Set()
const modes=new Set()
const bossModes=new Set()
let marks=0
for(let i=0;i<5200&&combat.result==='fight';i++){
  if(i%9===0&&!combat.wait){
    if(!combat.active&&i>43)combat.input('Tab')
    const slot=combat.timers[combat.active].findIndex(x=>!x)
    combat.input(bindings[slot+1])
  }
  combat.advance(1/HZ,()=>{
    combat.tick(pose(),intent=>{
      if(driver.stats().active!==combat.active)driver.select(combat.active)
      driver.update(1/HZ,intent)
      return pose()
    })
    if(driver.stats().active!==combat.active)driver.select(combat.active)
    for(const f of combat.foes){
      modes.add(f.mode)
      if(f.boss){bossModes.add(f.mode);if(f.mode==='Telegraph')marks++}
      assert(f.hp>=0&&Number.isFinite(f.x)&&Number.isFinite(f.z))
    }
    all.add(combat.wave)
    const p=pose()
    assert(Math.abs(p.x)<=rules.arena.halfWidth+.002&&p.z<=rules.arena.south+.002&&p.z>=rules.arena.north-.002)
    assert(Math.abs(p.y)<.01,'Unexpected float over the plaza')
    assert(camera.position.toArray().every(Number.isFinite))
    combat.cues.length=0
  })
}
assert.equal(combat.result,'victory')
assert.equal(combat.defeated,rules.waveSizes.reduce((a,b)=>a+b))
assert.equal(all.size,rules.waveSizes.length)
assert(marks>0)
for(const mode of ['Idle','Chase','Telegraph','Attack','Stagger','Recovery','Ash']){
  assert(modes.has(mode),mode)
  assert(bossModes.has(mode),'Boss: '+mode)
}
console.log('Trial: three links, eight skills, ordered tags, pause-time split, evade, interruption, loss, stair reset, full Rapier win')
console.log({ticks:combat.step,hp:combat.hp,defeated:combat.defeated,bossTelegraphTicks:marks})
