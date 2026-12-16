import assert from 'node:assert/strict'
import * as T from 'three'
import { hero } from '../src/character/hero.ts'
import { movement } from '../src/core/movement.ts'
import { buildPass } from '../src/world/pass.ts'

// Run the real capsule, staircase and camera sweep at a fixed physics time step.
const events=new EventTarget()
globalThis.addEventListener=events.addEventListener.bind(events)
globalThis.HTMLInputElement=class {}
const canvas=Object.assign(new EventTarget(),{setPointerCapture(){}})
const camera=new T.PerspectiveCamera(52,16/9,.045,270)
const {solids}=buildPass(new T.Scene(),Array.from({length:5},()=>new T.MeshStandardMaterial()),{selection:new Set()})
const actors=[0,1].map(i=>hero(i,new T.MeshStandardMaterial(),new T.MeshStandardMaterial(),{apply(){}},{selection:new Set()}))
for(const actor of actors){
  actor.pose(1/60,0,'Idle',0,true)
  const rest=new T.Box3().setFromObject(actor.root,true)
  let draws=0
  actor.root.traverse(o=>{if(o.isMesh)draws++})
  console.log(actor.record.displayName,'idle bounds',rest.min.y,rest.max.y,'draws',draws)
  assert(Math.abs(rest.min.y)<.004,'Foot or accessory penetrates floor at rest')
  assert(rest.max.y>1.8 && rest.max.y<2.1)
}
const driver=await movement(camera,canvas,solids,actors)
const key=(code,down=true)=>events.dispatchEvent(Object.assign(new Event(down?'keydown':'keyup'),{code}))
const mouse=(type,props)=>canvas.dispatchEvent(Object.assign(new Event(type),props))
const advance=n=>{
  for(let i=0;i<n;i++)driver.update(1/60)
  const s=driver.stats()
  assert.equal(actors.filter(h=>h.root.visible).length,1)
  assert(actors[s.active].root.visible)
  assert(camera.position.toArray().every(Number.isFinite))
  return s
}
assert.equal(advance(18).action,'Idle')
key('KeyS')
assert.equal(advance(16).action,'Run')
key('ShiftLeft')
assert.equal(advance(3).action,'Dash')
assert.equal(advance(25).action,'Sprint')
const top=advance(84)
console.log('Stair landing',top.position)
assert(top.grounded && top.position.z>11.6 && Math.abs(top.position.y-2.365)<.03)
key('KeyS',false);key('ShiftLeft',false);advance(24)
key('Tab');assert.equal(advance(1).active,1)
key('Digit1');assert.equal(advance(1).active,0)
key('Digit2');assert.equal(advance(1).active,1)
key('Space')
assert.equal(advance(12).action,'Jump')
assert.equal(advance(19).action,'Fall')
assert(advance(26).grounded)
key('KeyW')
const bottom=advance(196)
console.log('Stair descent',bottom.position)
assert(bottom.position.z<6 && Math.abs(bottom.position.y-.952)<.02)
key('KeyW',false);advance(26)
mouse('pointerdown',{pointerId:1})
mouse('pointermove',{movementX:-Math.PI*500,movementY:9999})
mouse('pointerup',{})
const orbit=advance(50)
assert(orbit.az>2*Math.PI&&orbit.el<=1.16)
mouse('wheel',{deltaY:-3000})
assert(advance(42).distance<.72)
mouse('wheel',{deltaY:5000})
mouse('pointerdown',{pointerId:1})
mouse('pointermove',{movementX:0,movementY:-290})
mouse('pointerup',{})
key('KeyS')
const edge=advance(153)
console.log('Orbit wall sweep',edge.position,camera.position)
assert(edge.position.x>4 && edge.position.x<5.3)
assert(camera.position.x<5.3 && camera.position.x>edge.position.x)
console.log('Camera, controls, jump, landing, sprint, dash and both tags passed')
