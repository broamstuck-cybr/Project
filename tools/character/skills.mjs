// Author the two long spear takes in a neutral Y-up, arms-down rig.
// The live mixer retargets these axes and scales vertical travel to each hero.
import { writeFileSync } from 'node:fs'
import * as T from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'

globalThis.FileReader ??= class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer()
    this.onloadend()
  }
}
const root = new T.Group()
function joint(parent, name, x, y, z = 0) {
  const bone = new T.Bone()
  bone.position.set(x, y, z)
  bone.name = name
  parent.add(bone)
  return bone
}
const hips = joint(root, 'Hips', 0, 1)
const spine = joint(hips, 'Spine', 0, 0.1)
const chest = joint(spine, 'Chest', 0, 0.18)
joint(joint(chest, 'Neck', 0, 0.17), 'Head', 0, 0.095)
for (const [side, s] of [
  ['L', 1],
  ['R', -1],
]) {
  const arm = joint(chest, 'Arm' + side, s * 0.155, 0.135)
  joint(joint(arm, 'Elbow' + side, 0, -0.255), 'Hand' + side, 0, -0.245)
  const thigh = joint(hips, 'Thigh' + side, s * 0.083, -0.04)
  joint(joint(thigh, 'Calf' + side, 0, -0.4), 'Foot' + side, 0, -0.435)
}
// WHY: Match the 1-triangle anchor convention of the other animation clips; heroLoader strips meshes at runtime.
const anchor = new T.BufferGeometry()
anchor.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 0.001, 0, 0, 0, 0.001, 0], 3))
const marker = new T.Mesh(anchor, new T.MeshStandardMaterial())
marker.name = 'Anchor'
root.add(marker)
const exporter = new GLTFExporter()
for (const slot of [3, 4]) {
  const count = slot === 3 ? 54 : 70
  const tracks = new Map(),
    times = []
  const rotate = (id, x, y = 0, z = 0) => {
    if (!tracks.has(id)) tracks.set(id, [])
    tracks.get(id).push(...new T.Quaternion().setFromEuler(new T.Euler(x, y, z, 'YXZ')).toArray())
  }
  const position = []
  for (let i = 0; i <= count; i++) {
    times.push(i / 60)
    const ease = (a, b) => T.MathUtils.smoothstep(i, a, b)
    if (slot === 3) {
      const rise = ease(0, 18) * (1 - ease(31, 49))
      const point = ease(13, 27) * (1 - ease(31, 51))
      const gather = ease(0, 12) * (1 - ease(12, 26))
      const settle = ease(36, 48) * (1 - ease(48, 54))
      position.push(0, 1 + 0.31 * rise - 0.05 * settle, 0)
      rotate('Hips', 0.07 * point, 0.53 * gather - 0.6 * point, -0.09 * rise)
      rotate('Spine', -0.16 * gather + 0.26 * point, 0.18 * gather - 0.19 * point)
      rotate('Chest', -0.08 * rise, 0.15 * gather - 0.2 * point)
      rotate('Neck', 0.1 * point, 0.36 * point - 0.4 * gather)
      rotate('Head', 0.08 * point, 0.27 * point - 0.25 * gather)
      rotate('ArmR', -0.15 - 0.82 * gather - 1.33 * point, 0, -0.32 - 0.94 * gather - 0.23 * point)
      rotate('ElbowR', -0.25 - 0.65 * gather)
      rotate('ArmL', -0.12 + 0.56 * point, 0, 0.37 + 1.04 * rise)
      rotate('ElbowL', -0.28 - 0.2 * rise)
      for (const [side, s] of [
        ['L', 1],
        ['R', -1],
      ]) {
        const bend = (0.62 + s * 0.38) * rise + 0.4 * settle
        rotate('Thigh' + side, -0.5 * bend - s * 0.34 * rise, s * 0.1, s * 0.12)
        rotate('Calf' + side, bend)
        rotate('Foot' + side, -0.5 * bend + 0.6 * rise + s * 0.23 * rise)
      }
    } else {
      const coil = ease(0, 18) * (1 - ease(18, 33))
      const sweep = ease(16, 39) * (1 - ease(41, 62))
      const land = ease(33, 48) * (1 - ease(52, 70))
      const twist = 0.85 * coil - 1.27 * sweep
      position.push(0, 1 - 0.115 * coil - 0.25 * land, 0)
      rotate('Hips', 0.06 * coil, twist, -0.12 * sweep)
      rotate('Spine', 0.15 * coil + 0.22 * land, 0.36 * twist)
      rotate('Chest', -0.09 * sweep, 0.22 * twist)
      rotate('Neck', -0.09 * land, -0.45 * twist)
      rotate('Head', -0.13 * land, -0.38 * twist)
      rotate('ArmR', -0.21 - 0.97 * sweep - 0.41 * land, 0, -0.38 - 0.94 * coil - 0.71 * sweep)
      rotate('ElbowR', -0.3 - 0.62 * coil)
      rotate('ArmL', -0.11 - 1.1 * coil + 0.6 * sweep, 0, 0.3 + 0.78 * sweep)
      rotate('ElbowL', -0.24 - 0.35 * coil)
      for (const [side, s] of [
        ['L', 1],
        ['R', -1],
      ]) {
        const bend = 0.85 * coil + 1.55 * land
        const reach = s * (0.23 * coil + 0.68 * land)
        rotate('Thigh' + side, -0.5 * bend - reach, s * 0.14, s * (0.16 + 0.24 * coil + 0.12 * land))
        rotate('Calf' + side, bend)
        rotate('Foot' + side, -0.5 * bend + reach, 0, -s * 0.12)
      }
    }
  }
  const name = 'Skill' + slot
  const clip = new T.AnimationClip(name, -1, [
    new T.VectorKeyframeTrack('Hips.position', times, position),
    ...Array.from(tracks, ([id, q]) => new T.QuaternionKeyframeTrack(id + '.quaternion', times, q)),
  ])
  const bytes = await exporter.parseAsync(root, { binary: true, animations: [clip] })
  writeFileSync(new URL('../../public/models/animations/' + name + '.glb', import.meta.url), new Uint8Array(bytes))
}
