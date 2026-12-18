import { strict as assert } from 'node:assert'
import fs from 'node:fs'
import { readKit, plan } from '../src/hub/kit.ts'
import { ground, buildWorld } from '../src/hub/world.ts'

readKit(fs.readFileSync('src/hub/kit/coastal.glb').buffer)
buildWorld()

function simulateJump(label, sx, sy, sz, dx, dz, expectedMaxFinalY) {
  let y = ground(sx, sy, sz, 0.24, false)
  assert(y !== null, `${label}: start point blocked (${sx}, ${sy}, ${sz})`)
  let x = sx, z = sz, elevation = 0, vy = 5.14
  const dt = 1 / 60
  const speed = 5.2
  let maxElevation = 0
  let dropped = false
  for (let i = 0; i < 150; i++) {
    const absY = y + elevation
    const airborne = elevation > 0.03 || vy > 0
    const nx = x + dx * speed * dt
    const nz = z + dz * speed * dt
    const ny = ground(nx, absY, nz, 0.24, airborne)
    if (ny !== null) {
      if (airborne || absY - ny > 0.32) {
        elevation = Math.max(0, absY - ny)
      } else {
        elevation = 0
      }
      if (ny < y - 0.1) dropped = true
      x = nx
      z = nz
      y = ny
    }
    vy -= 12 * dt
    elevation = Math.max(0, elevation + vy * dt)
    if (!elevation && vy < 0) vy = 0
    maxElevation = Math.max(maxElevation, elevation)
    if (dropped && elevation === 0 && i > 15) break
  }
  assert(maxElevation > 0.4, `${label}: jump did not gain height`)
  assert(y <= expectedMaxFinalY, `${label}: failed to jump down to lower ground (landed y=${y.toFixed(2)})`)
  assert(Number.isFinite(y), `${label}: invalid landing y`)
  assert(elevation === 0, `${label}: never landed (elevation=${elevation.toFixed(2)})`)
  console.log(`PASS ${label} -> landed at (${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)})`)
}

// 1. Rift stairs & deck jump down
simulateJump('Rift top deck -> stairs/plaza', 0, 5.2, -21.2, 0, 1, 2.5)
simulateJump('Rift mid stairs -> plaza', 0, 2.6, -16.5, 0, 1, 0.2)

// 2. Spire causeway jump down & sideways off stairs
const s = plan.spire.approach
const mx = (s[0][0] + s[1][0]) / 2
const mz = (s[0][1] + s[1][1]) / 2
const l1 = Math.hypot(s[1][0] - s[0][0], s[1][1] - s[0][1])
simulateJump('Spire seg1 mid-stairs -> plaza', mx, 2.3, mz, (s[0][0] - s[1][0]) / l1, (s[0][1] - s[1][1]) / l1, 0.2)
simulateJump('Spire seg2 -> sideways lower plaza', 13.0, 6.6, -17.0, -0.7, 0.7, 0.5)

// 3. Cafe stairs jump downhill & sideways onto plaza (from stair midpoint toward open plaza -x)
const c = plan.cafe
simulateJump(
  'Cafe upper stairs -> sideways plaza',
  c.x + 4.4 * Math.cos(c.yaw) - 0.5 * Math.sin(c.yaw),
  2.39,
  c.z - 0.5 * Math.cos(c.yaw) - 4.4 * Math.sin(c.yaw),
  -1,
  0,
  0.2,
)
simulateJump(
  'Cafe stairs -> plaza downhill',
  c.x + 4.4 * Math.cos(c.yaw) + 0.63 * Math.sin(c.yaw),
  1.75,
  c.z + 0.63 * Math.cos(c.yaw) - 4.4 * Math.sin(c.yaw),
  Math.sin(c.yaw),
  Math.cos(c.yaw),
  0.2,
)

// 4. Pavilion side & front stairs jump down onto plaza
const pv = plan.pavilion
simulateJump(
  'Pavilion side stairs -> plaza downhill',
  pv.x + 9.34 * Math.cos(pv.yaw) + 1.125 * Math.sin(pv.yaw),
  3.1,
  pv.z + 1.125 * Math.cos(pv.yaw) - 9.34 * Math.sin(pv.yaw),
  Math.sin(pv.yaw),
  Math.cos(pv.yaw),
  0.2,
)
simulateJump(
  'Pavilion front stairs -> plaza',
  pv.x + 5.37 * Math.sin(pv.yaw),
  0.6,
  pv.z + 5.37 * Math.cos(pv.yaw),
  Math.sin(pv.yaw),
  Math.cos(pv.yaw),
  0.2,
)

// 5. Ocean void outside island still blocked even when airborne
assert.equal(ground(100, 3, 0, 0.24, true), null, 'Ocean void must remain blocked while airborne')
assert.equal(ground(0, 3, -40, 0.24, true), null, 'North chasm void must remain blocked while airborne')

console.log('Verified all stair jump-downs, sideways stair drops, and ocean void boundaries')
