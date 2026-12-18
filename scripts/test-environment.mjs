import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { sites } from '../src/hub/landmarkLayout.ts'
import { lanternSchedule,weather } from '../src/hub/climate.ts'
const json=file=>JSON.parse(readFileSync(file,'utf8'))
const env=json('src/data/sanctuary_environment.json')
const layout=json('src/data/hub_layout.json')
const options=json('src/data/settings_schema.json')
for(const [key,value] of Object.entries(env.coordinates))assert.equal(value,layout[key])
assert.deepEqual(env.cells.map(x=>x.site).sort(),['plaza',...sites].sort())
assert.deepEqual(options.Graphics.Weather,[...Object.keys(env.weather),"Coastal cycle"])
for(const cell of env.cells){
  assert(['spray','dust','ember','petal'].includes(cell.layer))
  assert(cell.radius>0 && cell.count>0 && Number.isInteger(cell.seed))
  assert(Number.isFinite(layout[cell.site].x+layout[cell.site].z+cell.height))
}
assert.deepEqual(weather('bad'),weather('After rain'))
assert.equal(weather('Clear').wet,0)
assert.equal(lanternSchedule(0),lanternSchedule(24))
assert(lanternSchedule(18.5)>lanternSchedule(12))
for(let i=0;i<1440;i++)assert(Math.abs(lanternSchedule(i/60)-lanternSchedule((i+1)/60))<.02)
console.log('Eight districts, weather presets and continuous midnight clock passed')

// Validate the very files delivered to the browser, including the lower deck.
// An all-black lobe can otherwise go unnoticed when the other five are valid.
const meta = json('public/lighting/hub/meta.json')
assert.equal(meta.version,3)
assert.equal(meta.sunHour,16.5)
assert.deepEqual(meta.grid,[31,11,33])
assert.equal(meta.lobes,6)
assert.equal(meta.width,512)
assert.equal(meta.height,1024)
const pageBytes=4*meta.grid.reduce((a,b)=>a*b)
const read=id=>readFileSync('public/lighting/hub/'+id+'.bin')
const volume=read('probes')
assert.equal(volume.length,pageBytes*meta.lobes*2)
function litCount(buf,channel) {
  let lit=0
  for(let i=channel;i<buf.length;i+=4)if(buf[i]>0)lit++
  return lit
}
for(let axis=0;axis<meta.lobes;axis++){
  const start=2*axis*pageBytes
  const bounce=volume.subarray(start,start+pageBytes)
  const sky=volume.subarray(start+pageBytes,start+2*pageBytes)
  for(const ch of [0,1,2])assert(litCount(bounce,ch)>0,'Empty indirect field '+axis)
  assert(litCount(sky,0)>0 && litCount(sky,1)>0,'Missing sky or lamp field '+axis)
  if(axis%2)assert(!bounce.equals(volume.subarray(start-2*pageBytes,start-pageBytes)))
}
for(const name of ['direct','indirect']){
  const atlas=read(name)
  assert.equal(atlas.length,4*meta.width*meta.height)
  const half=atlas.length/2
  for(const chart of [atlas.subarray(0,half),atlas.subarray(half)]){
    assert(litCount(chart,0)>0)
    assert(litCount(chart,1)>0)
  }
  if(name==='indirect'){
    assert(litCount(atlas,3)>0 && litCount(atlas,3)<meta.width*meta.height)
    assert(litCount(volume.subarray(0,pageBytes),3)>0)
  }
  if(name==='direct')console.log(litCount(atlas.subarray(half),1),'deck texels including edge dilation receive lanterns')
}
console.log('Lighting validated at',meta.spp,'spp and',meta.bounces,'bounces')
