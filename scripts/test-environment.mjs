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
assert.deepEqual(options.Graphics.Weather,Object.keys(env.weather))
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
