import fs from 'node:fs'
import { strict as assert } from 'node:assert'
import { T, scene, readKit, ticks, plan } from '../src/hub/kit.ts'
import { buildWorld } from '../src/hub/world.ts'
import { zones } from '../src/hub/landmarkLayout.ts'
readKit(fs.readFileSync('src/hub/kit/coastal.glb').buffer)
buildWorld()
const { x, z, deck } = plan.rift
const rings = scene.children.filter(g => g.name === 'kinetic' && g.position.distanceTo(new T.Vector3(x,11,z)) < .01)
assert.equal(rings.length, 2)
const player = new T.Vector3(...zones[0].pos)
const camera = new T.Vector3(0,Math.sin(-.032), Math.cos(-.032))
const eye = player.clone().add(new T.Vector3(0,1.31,0)).addScaledVector(camera, 4.5)
const rays = [1.31, 1.54, 1.70, 1.86, 2.05].flatMap(y => [-.18,0,.18].map(dx => {
  const dir = player.clone().add(new T.Vector3(dx, y, 0)).sub(eye)
  return new T.Raycaster(eye, dir.clone().normalize(), .055, dir.length())
}))
let bad = 0, lowest = Infinity
// One turn of both moving rings. Object-space geometry is measured at every angle,
// not just at the instant the player teleports, which depends on their play time.
for (let degree=0;degree<360;degree++) {
  const t = degree * Math.PI / 180 / .13
  for (const update of ticks) update(t)
  for (const g of rings) {
    g.updateMatrixWorld(true)
    lowest = Math.min(lowest, new T.Box3().setFromObject(g,true).min.y)
  }
  if (rays.some(ray => ray.intersectObjects(rings,true).length)) bad++
}
console.log('Rift: deck clearance', (lowest-deck).toFixed(3), 'm, blocked approach rays', bad, '/ 360')
assert.equal(bad, 0)
assert(lowest - deck > 3.2, 'Keep a 2 m figure + 1.1 m jump clear of the rings')
