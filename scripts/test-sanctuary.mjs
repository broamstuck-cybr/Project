import { strict as assert } from 'node:assert'
import fs from 'node:fs'
import { readKit, plan, regions } from '../src/hub/kit.ts'
import { ground, buildWorld } from '../src/hub/world.ts'
import stages from '../src/data/stages.json' with { type: 'json' }
import roster from '../src/data/roster.json' with { type: 'json' }
readKit(fs.readFileSync('src/hub/kit/coastal.glb').buffer)
buildWorld()
for (const zone of stages.zones) {
  assert(regions.includes(zone.id))
  const y = ground(...zone.pos)
  assert(y !== null && Math.abs(y - zone.pos[1]) < 1e-5, zone.id)
}
function walk(name, start, end) {
  let y = start[2]
  const count = Math.ceil(Math.hypot(start[0] - end[0], start[1] - end[1]) / 0.061)
  for (let i = 0; i <= count; i++) {
    const [x, z] = start.map((a, j) => a + ((end[j] - a) * i) / count)
    const floor = ground(x, y, z)
    assert(floor !== null, name + ' obstruction at ' + [x, y, z].join(', '))
    assert(Math.abs(y - floor) < 0.31, name + ' stair discontinuity')
    y = floor
  }
  assert(Math.abs(y - end[2]) < 0.13, name + ' exit elevation ' + y)
}
const stairs = (name, a, b) => {
  walk(name, a, b)
  walk(name, b, a)
}
const points = plan.spire.approach
for (let i = 1; i < points.length; i++) stairs('spire ' + i, points[i - 1], points[i])
stairs('rift', [0, -10, 0], [0, -23, 5.2])
for (const [name, x, z, top, h] of [
  ['cafe', 4.4, 4, -3.1, 3.5],
  ['pavilion', 9.34, 5.38, -4.09, 6.2],
  ['pavilion', 0, 7, 3.2, 1.2],
]) {
  const { x: u, z: v, yaw: a } = plan[name]
  const p = (d, y) => [u + x * Math.cos(a) + d * Math.sin(a), v + d * Math.cos(a) - x * Math.sin(a), y]
  stairs(name, p(z, 0), p(top, h))
}
assert.equal(ground(100, 0, 0), null)
assert.deepEqual(
  roster.heroes.map((v) => v.displayName),
  ['Gus', 'Roxie'],
)
assert.equal(roster.mission.waves.at(-1).monsters.at(-1), roster.mission.boss)
if (fs.existsSync('src/data/verticalSlice.json')) {
  const source = JSON.parse(fs.readFileSync('src/data/verticalSlice.json'))
  for (const [i, hero] of roster.heroes.entries()) {
    const actor = source.heroes.find((a) => a.role.id === hero.id)
    assert.equal(actor.skills.length, 4)
    for (const [j, s] of hero.skills.entries())
      for (const key of ['cd', 'baseATK', 'distance', 'unlock'])
        assert.equal(+actor.skills[j][key], s[key], i + ' ' + key)
  }
  assert.equal(source.mission.id, roster.mission.id)
  assert.equal(source.boss.monster.id, roster.mission.boss)
}
console.log('Verified seven landing elevations, seven stair runs up and down, roster and mission')
