import assert from 'node:assert/strict'
import * as T from 'three'
import { indexRig } from '../src/character/heroMotion.ts'
import { secondaryMotion } from '../src/character/secondaryMotion.ts'

function trial(hz) {
  const root = new T.Group()
  function add(parent, name, x, y, z) {
    const bone = new T.Bone()
    bone.name = name
    bone.position.set(x, y, z)
    parent.add(bone)
    return bone
  }
  const hips = add(root, 'Hips', 0, .9, 0)
  const spine = add(hips, 'Spine', 0, .25, 0)
  const head = add(spine, 'Head', 0, .5, 0)
  for (const [side, x] of [['L',.1], ['R',-.1]]) {
    const leg = add(hips, 'Thigh' + side, x, 0, 0)
    add(leg, 'Calf' + side, 0, -.42, 0)
  }
  for (const [name, x] of [['LockL',.19], ['RibbonR',-.2], ['SleeveL',.3], ['SkirtSide',-.3]]) {
    add(add(head, name, x, .1, 0), name + '_end', 0, -.15, 0)
  }
  const hem = add(hips, 'SkirtFront', .1, 0, .084)
  const tip = add(hem, 'SkirtFront_end', 0, -.25, 0)
  const s = secondaryMotion(root, indexRig(root))
  assert.equal(s.joints.length, 5)
  assert.equal(s.capsules.length, 5)
  s.update(1 / hz)
  const thigh = s.capsules.find(p => p.name === 'thighL')
  const point = tip.getWorldPosition(new T.Vector3())
  const gap = thigh.line.closestPointToPoint(point, true, new T.Vector3()).distanceTo(point)
  assert.ok(gap >= thigh.radius + .0089)
  const delay = {}
  const gravity = new T.Vector3(0, -1, 0)
  head.rotation.x = .1
  for (let frame = 1; frame <= hz / 2; frame++) {
    s.update(1 / hz)
    for (const j of s.joints) {
      if (j.bone === hem) continue
      if (j.direction.angleTo(gravity) > .05) delay[j.kind] ??= frame * 60 / hz
    }
  }
  assert.equal(Object.keys(delay).length, 4)
  for (const lag of Object.values(delay)) assert.ok(lag >= 3 && lag <= 6)
  for (let frame = 0; frame < hz; frame++) {
    root.position.x += 4 / hz
    root.position.y = Math.sin(Math.PI * frame / hz)
    s.update(1 / hz)
  }
  root.rotation.y = Math.PI
  root.position.y = 0
  for (let i = 0; i < hz; i++) s.update(1 / hz)
  const settled = s.joints.map(j => j.bone.quaternion.clone())
  root.position.set(0, 9, 27)
  s.update(1 / hz)
  for (const [i, j] of s.joints.entries()) {
    assert.ok(settled[i].angleTo(j.bone.quaternion) < .001)
    assert.ok(j.bone.quaternion.angleTo(j.drive) < .05)
  }
  assert.equal(head.rotation.x, .1)
  s.reset()
  for (const j of s.joints) assert.ok(j.bone.quaternion.equals(j.drive))
  console.log(hz + ' Hz half-response (60 Hz frames)', delay)
}
for (const hz of [30, 60, 120]) trial(hz)
