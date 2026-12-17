// Use the actual animation rig and combat data. A hand, arrow or binding
// may look correct in one vanity pose yet float when the body twists.
import assert from 'node:assert/strict'
import * as T from 'three'
import { hero } from '../src/character/hero.ts'
import { party } from '../src/combat/encounter.ts'
import { effects } from '../src/combat/effects.ts'

const actor=hero(1,new T.MeshStandardMaterial(),new T.MeshStandardMaterial(),{apply(){}},{selection:new Set()})
const {root}=actor
function get(tag){
  const obj=root.getObjectByName('Athy / '+tag)
  assert(obj,tag)
  return obj
}
const carrier=get('quiver'),cloth=get('wind mantle'),knot=get('knot')
const bow=get('moon recurve'),shaft=get('nocked arrow'),string=get('bowstring'),rest=get('arrow rest')
const right=get('string glove'),left=get('bow glove')
const world=(o,x=0,y=0,z=0)=>new T.Vector3(x,y,z).applyMatrix4(o.matrixWorld)
const contact=(o)=>world(o,0,-.084,0)
const point=new T.Vector3()
let samples=0,gap=Infinity,floor=Infinity,waist=Infinity,worst=0,draws=0
const kit=party[1]
const at={x:.25,z:1.02,y:0,yaw:.3}
const pos=cloth.geometry.attributes.position
const lengths=[]
let prev=null
const worldPos=new T.Vector3()
function check(action,speed,reset,swing){
  actor.pose(1/60,samples++/60,action,speed,reset,swing?{swing}:undefined)
  root.updateMatrixWorld(true)
  const grip=world(bow),arrow=world(shaft)
  assert(grip.distanceTo(contact(left))<1e-6,'bow displaced from glove')
  if(shaft.visible){
    assert(arrow.distanceTo(contact(right))<1e-6,'arrow displaced from glove')
    const wrapped=world(string,...new T.Vector3().fromBufferAttribute(string.geometry.attributes.position,2)
      .lerp(new T.Vector3().fromBufferAttribute(string.geometry.attributes.position,3),.5).toArray())
    assert(wrapped.distanceTo(arrow)<1e-5,'nock no longer seated on string')
    const dir=new T.Vector3(0,1,0).transformDirection(shaft.matrixWorld)
    assert(dir.dot(world(rest).sub(arrow).normalize())>.99999,'arrow not seated on grip')
  }
  if(prev&&!reset)worst=Math.max(worst,prev.distanceTo(grip))
  prev=grip
  const inv=carrier.matrixWorld.clone().invert()
  for(let i=0;i<pos.count;i++){
    worldPos.fromBufferAttribute(pos,i).applyMatrix4(cloth.matrixWorld)
    floor=Math.min(floor,worldPos.y)
    point.copy(worldPos).applyMatrix4(inv)
    if(point.y>-.295&&point.y<.22)gap=Math.min(gap,Math.hypot(point.x,point.z))
  }
  for(const sign of [-1,1])floor=Math.min(floor,world(bow,-.18,sign*.766,0).y)
  const sash=knot.geometry.attributes.position
  waist=Math.min(waist,worldPos.fromBufferAttribute(sash,sash.count-1).applyMatrix4(knot.matrixWorld).y)
  if(action==='Idle'&&!swing){
    const bounds=new T.Box3().setFromObject(root,true)
    assert(Math.abs(bounds.min.y)<.004,'unplanted resting sole')
  }
  if(!swing&&action==='Idle')lengths.push(worldPos.toArray())
  root.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite),'nonfinite joint'))
}
for(const [action,speed] of [['Idle',0],['Run',3.48],['Sprint',6.6],['Dash',10],['Jump',4],['Fall',4]])
  for(let i=0;i<40;i++)check(action,speed,i===0)
assert(Math.hypot(...lengths[0].map((x,i)=>x-lengths.at(-1)[i]))>.01,'rigid cloak')
const stage=new T.Group()
const fx=effects(stage,new Set(),new T.Texture())
root.position.set(at.x,at.y,at.z)
let smallest=1
for(const [slot,move] of [...kit.basic,...kit.skills].entries()){
  const yaw=slot*.61-1.8
  root.rotation.y=yaw-.4
  check('Idle',0,true)
  for(let age=0;age<move.total;age++){
    root.rotation.y+=(yaw-root.rotation.y)*(1-Math.exp(-40/60))
    const swing={move,owner:1,link:slot%3,slot:Math.max(0,slot-2),yaw,age,aim:{x:at.x+3,z:at.z+5},origin:at}
    check('Idle',0,false,swing)
    if(age+1===move.impact){
      draws++
      assert(!shaft.visible,'bolt remains in hand at impact')
      const aim=new T.Vector3(Math.sin(yaw),move.style==='volley'?.295:0,Math.cos(yaw)).normalize()
      const nock=new T.Vector3(0,1,0).transformDirection(shaft.matrixWorld)
      smallest=Math.min(smallest,aim.dot(nock))
      fx.clear()
      fx.step({dash:0,cues:[{kind:'strike',attack:swing,at}],active:1},root)
      const rays=stage.children.filter(m=>m.isMesh&&m.visible&&m.position.distanceTo(world(rest))<1e-6)
      assert.equal(rays.length,move.style==='fan'?7:1,'effect does not originate at arrow rest')
    }
  }
}
console.log({samples,gap,floor,waist,worst,draws,smallest})
assert(gap>.079&&gap<.15,'cloak through leather quiver')
assert(worst<.27,'discontinuous grip target')
assert(floor>.025&&waist>.05,'hem or bow drags through ground')
assert(smallest>.997,'shot visibly mismatched with aim')
assert.equal(draws,7)
