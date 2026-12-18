import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {T,readKit} from '../src/hub/kit.ts'
import {timetable,visitAt} from '../src/hub/calendar.ts'
import {forecast,clock24,squall} from '../src/hub/weather.ts'
import {wetFoot,footsteps,hydrology} from '../src/hub/tide.ts'
import {skyClock} from '../src/hub/sky-clock.ts'
import {shelter} from '../src/hub/soundscape.ts'
import {buildWorld,ground} from '../src/hub/world.ts'
readKit(readFileSync('src/hub/kit/coastal.glb').buffer)
buildWorld()
const events=new Set()
for(let i=0;i<1440;i++){
  const h=i/60
  const sky=skyClock(h)
  events.add(visitAt(h).id)
  const a=forecast('Coastal cycle',h),b=forecast('Coastal cycle',clock24(h+1/60))
  for(const key of Object.keys(a))assert(Math.abs(a[key]-b[key])<.03)
  for(const val of Object.values(sky))assert(Number.isFinite(val))
}
assert.equal(events.size,4)
assert.equal(squall(5.6,1,true),0)
assert.equal(squall(5.6,1,false),1)
for(let i=0;i<8;i++)for(let t=0;t<60;t+=.2){
  const p=timetable(i,12,0,t)
  assert(p.present)
  assert.equal(ground(p.x,0,p.z),0,'walking route '+i)
  assert(!timetable(i,12,1,t).present)
}
const trigger=footsteps()
assert.equal(wetFoot(0,0,0),1)
assert(wetFoot(16.9,.8,1)>0)
assert.equal(wetFoot(16.9,.8,0),0)
assert.equal(wetFoot(21.9,.7,1),0)
assert.equal(wetFoot(2.645,2.645,1),0)
assert.equal(trigger(new T.Vector3(0,0,0),true,0,1,0),0)
assert.equal(trigger(new T.Vector3(0,0,1),true,0,1,.25),2)
assert.equal(hydrology.impacts.value[0].z,.25)
assert.equal(trigger(new T.Vector3(5,0,0),true,0,1,.5),0)
assert(shelter(new T.Vector3(21.9,1,.7)))
assert(!shelter(new T.Vector3(0,1,0)))
const rooms=readFileSync('public/lighting/hub/rooms.bin')
const stride=96*96*4*6
assert.equal(rooms.length,8*stride)
for(let i=0;i<8;i++){
  const page=rooms.subarray(i*stride,(i+1)*stride)
  assert(page.some((v,j)=>v>0&&j%4!==3))
  if(i)assert(!page.equals(rooms.subarray((i-1)*stride,i*stride)))
}
console.log('Harbor clock, weather, four events, eight routes, step impulses, shelters and 48 reflection layers passed')
