import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import * as T from 'three'
import { grounding } from '../src/character/grounding.ts'
import { loadHero } from '../src/character/heroLoader.ts'
import { gaitCadence, states } from '../src/character/heroMotion.ts'

// WHY: A CPU pose check needs the actual skin, bind transforms and clips, but no decoded pixels.
globalThis.self = globalThis
globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} })
globalThis.ProgressEvent ??= class { constructor(type, init) { Object.assign(this, { type }, init) } }
const kits = readdirSync(new URL('../src/hub/kit/', import.meta.url)).filter(key => key.endsWith('.vrm'))
if (existsSync('public/models/characters/Roxie.glb')) kits.push('Roxie.glb')
if (existsSync('public/models/characters/Lyra.glb')) kits.push('Lyra.glb')
const assets = {
  modelCatalog: async () => new Set([...states.map(state => 'animations/' + state + '.glb'), ...kits.map(key => 'characters/' + key)]),
  readModelFile: async key => {
    const path = key.startsWith('characters/') && key.endsWith('.vrm') ? '../src/hub/kit/' + key.split('/')[1] : '../public/models/' + key
    return Uint8Array.from(readFileSync(new URL(path, import.meta.url))).buffer
  },
}
const near = (a, b, threshold = .0001) => assert.ok(Math.abs(a - b) < threshold, `${a} ≠ ${b}`)
assert.ok(kits.length)
for (const kit of kits) {
  const { model, rig, motion, sockets, face } = await loadHero(kit.slice(0, -4), '', () => {}, assets)
  assert.deepEqual(motion.clips, states)
  const root = new T.Group()
  root.add(model)
  const support = grounding(model, rig)
  const at = id => rig.get(id).bone.getWorldPosition(new T.Vector3())
  const sole = side => Math.min(...['Foot', 'Toes'].map(id => at(id + side).y - rig.get(id + side).origin.y))
  const step = (state, args = {}) => {
    const { dt = 1 / 60, stride = 0, skillPhase = -1 } = args
    motion.begin()
    motion.apply(state, dt, gaitCadence(stride), skillPhase)
    model.position.y = -.004
    support.update({ dt, stride, contact: 1, turnRate: 0, tracking: motion.lookWeight, ...args })
  }
  if (kit === 'Roxie.glb') {
    assert.equal(sockets.get('grip').parent, rig.get('HandR').bone)
    assert.ok(sockets.has('quiver') && rig.has('EyeL') && rig.has('EyeR'))
    const blinks = []
    model.traverse(o => {
      const key = o.morphTargetDictionary?.Blink
      if (key != null) blinks.push(() => o.morphTargetInfluences[key])
    })
    assert.ok(blinks.length)
    face(3.77, 1/60, true)
    assert.ok(blinks.every(read => read() === 1))
    face(4, 1/60, true)
    assert.ok(blinks.every(read => read() === 0))
    for (const [state, stride] of [['Walk', .51], ['Run', 1]]) {
      const previous = {}
      const samples = { L:0, R:0 }
      for (let i=0; i<180; i++) {
        root.position.z += 5.2 * stride / 60
        step(state,{ stride })
        if (i<40) continue
        for (const side of ['L','R']) {
          const foot = support.stats['lock'+side] ? at('Foot'+side).setY(0) : null
          if (foot && previous[side]) {
            near(foot.distanceTo(previous[side]), 0, .001)
            samples[side]++
          }
          previous[side] = foot
        }
      }
      assert.ok(samples.L >= 10 && samples.R >= 10, state+' missing planted frames')
    }
    root.position.z = 0
    support.reset()
  }
  root.position.y = 2
  const sample = (x, y) => x > 0 ? y + .165 : y
  for (let i = 0; i < 48; i++) step('Idle', { sample })
  near(sole('L'), 2.165)
  near(sole('R'), 2)
  assert.equal(support.stats.hits, 2)
  const planted = at('FootL')
  root.position.z += .02
  step('Idle', { sample })
  near(at('FootL').z, planted.z)
  step('Jump', { sample, contact: 0 })
  assert.equal(motion.fadeDuration, .1)
  assert.equal(support.stats.hits, 0)
  assert.equal(support.stats.lockL, false)
  step('Walk', { dt: .24, stride: .51 })
  let phase = motion.gait.phase
  const initialPhase = phase
  for (const state of ['Run', 'Idle', 'Walk', 'Run', 'Walk']) {
    const stride = state === 'Run' || state === 'Idle' ? 1 : .51
    step(state, { dt: .04, stride })
    if (phase === initialPhase) assert.equal(motion.fadeDuration, .15)
    phase = (phase + .04 * gaitCadence(stride)) % 1
    near(motion.gait.phase, phase)
  }
  assert.ok(motion.fadeDuration >= .09 && motion.fadeDuration < .15, 'interrupted stride shortens the fade')
  for (let i = 0; i < 60; i++) step('Run', { stride: 1, turnRate: 2.5 })
  near(support.stats.lean, -8)
  const steps = { L: 0, R: 0 }
  for (let i = 0; i < 80; i++) {
    root.rotation.y += 2.5 / 60
    step('Idle', { turnRate: 2.5 })
    if (i < 20) continue
    near(Math.min(sole('L'), sole('R')), root.position.y)
    for (const side of ['L', 'R']) steps[side] = Math.max(steps[side], sole(side) - root.position.y)
  }
  assert.ok(steps.L > .05 && steps.R > .05)
  root.rotation.y = .95
  for (const sign of [-1, 1]) {
    const target = new T.Vector3(3 * sign, 4 * sign, 0).applyQuaternion(root.quaternion).add(at('Head'))
    for (let i = 0; i < 90; i++) step('Idle', { target })
    const head = rig.get('Head')
    const q = head.bone.getWorldQuaternion(new T.Quaternion()).multiply(head.basis.clone().invert()).premultiply(root.quaternion.clone().invert())
    const facing = new T.Euler().setFromQuaternion(q, 'YXZ')
    near(facing.y, T.MathUtils.degToRad(60 * sign))
    near(-facing.x, T.MathUtils.degToRad(sign > 0 ? 35 : -40))
  }
  for (const state of states.filter(name => name.startsWith('Skill'))) {
    step(state, { dt: .1, skillPhase: .4 })
    assert.equal(motion.fadeDuration, .1)
    near(motion.lookWeight, 0)
    const wrist = at('HandR')
    step(state, { dt: .04, skillPhase: .4 })
    near(wrist.distanceTo(at('HandR')), 0)
  }
}
console.log('Grounding, gait, tracking and combat timing checked on ' + kits.join(', '))
