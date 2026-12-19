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

const { sin, cos, PI } = Math
export const sides = [['L', 1], ['R', -1]]
export const rotation = (x, y = 0, z = 0) => new T.Quaternion().setFromEuler(new T.Euler(x, y, z, 'YXZ'))

// All clips share the same rest skeleton and include the exact endpoint.
export async function bake(name, duration, frames, sample, loop = false) {
  const times = [], positions = [], tracks = new Map()
  function pose(id, x, y, z) {
    if (!tracks.has(id)) tracks.set(id, [])
    const q = x instanceof T.Quaternion ? x : rotation(x, y, z)
    tracks.get(id).push(...q.toArray())
  }
  for (let i = 0; i <= frames; i++) {
    times.push(duration * i / frames)
    const frame = loop && i === frames ? 0 : i
    positions.push(...sample(pose, frame / frames, frame))
  }
  const clip = new T.AnimationClip(name, -1, [
    new T.VectorKeyframeTrack('Hips.position', times, positions),
    ...Array.from(tracks, ([id, q]) => new T.QuaternionKeyframeTrack(id + '.quaternion', times, q)),
  ])
  if (tracks.size !== 17 || !clip.validate() || clip.tracks.some(t =>
    t.values.length !== times.length * (t.name === 'Hips.position' ? 3 : 4) || !t.values.every(Number.isFinite)))
    throw Error('Incomplete pose in ' + name)
  const bytes = await exporter.parseAsync(root, { binary: true, animations: [clip] })
  if (bytes.byteLength > 100000) throw Error(name + ' exceeds animation budget')
  writeFileSync(new URL('../../public/models/animations/' + name + '.glb', import.meta.url), new Uint8Array(bytes))
  console.log(name, bytes.byteLength, 'bytes', duration, 's', frames, 'frames')
}

// Solve in the sagittal plane after removing the pelvis rotation and lateral tilt.
export function leg(pose, side, s, pelvis, base, target, pitch, turnout = 0) {
  const origin = new T.Vector3(s * .083, -.04, 0).applyQuaternion(pelvis).add(base)
  const d = target.clone().sub(origin)
  const knee = Math.acos(T.MathUtils.clamp((d.lengthSq() - .4**2 - .435**2) / (.8 * .435), -1, 1))
  const thigh = new T.Quaternion().setFromEuler(new T.Euler(
    Math.atan2(-d.z, Math.hypot(d.x, d.y)) - Math.atan2(.435 * sin(knee), .4 + .435 * cos(knee)),
    0, Math.atan2(d.x, -d.y), 'ZXY'))
  pose('Thigh' + side, pelvis.clone().invert().multiply(thigh))
  pose('Calf' + side, knee)
  pose('Foot' + side, thigh.multiply(rotation(knee)).invert().multiply(rotation(pitch, turnout)))
  return Math.max(0, d.length() - .835)
}

function standing(inspect) {
  return (pose, phase) => {
    const a = 2 * PI * phase
    const breath = sin(a - .42), drift = sin(a + .54)
    const display = inspect ? .5 - .5 * cos(a) : 0
    const turn = inspect ? .17 * sin(a) : .022 * drift
    const tilt = .028 + .006 * drift - .022 * display
    const pelvis = rotation(0, -.095 + turn, tilt)
    const base = new T.Vector3(.024 + .004 * drift - .018 * display, .948 + .003 * breath, 0)
    pose('Hips', pelvis)
    pose('Spine', .015 - .018 * breath, .054 - .34 * turn, -.72 * tilt)
    pose('Chest', -.043 - .022 * sin(a - .65), .096 - .56 * turn, -.69 * tilt)
    pose('Neck', .011 + .014 * breath, -.035 - .12 * display, .009 * drift)
    pose('Head', .016 + .021 * sin(a - .9) + .056 * display, -.032 * drift - .15 * display, -.035 + .018 * breath)
    for (const [side, s] of sides) {
      const right = s < 0
      const lag = sin(a - .93 + .22 * s)
      const lift = display * (right ? .49 : .35)
      pose('Arm' + side, (right ? .12 : -.04) - lift + .033 * lag,
        -s * (.09 + .06 * display), s * (.205 + .028 * s + .016 * breath + .21 * display))
      pose('Elbow' + side, -.32 - .061 * s - .038 * lag - (right ? .9 : .58) * display, -.05 * s, -.044 * s)
      pose('Hand' + side, .086 + .045 * sin(a - 1.42) - .16 * display,
        s * (.08 + .23 * display), -s * (.115 + .043 * lag))
      leg(pose, side, s, pelvis, base, new T.Vector3(.088 * s, .125, -.028 * s), 0, 0)
    }
    return base
  }
}

function seated(pose, phase) {
  const a = 2 * PI * phase, breath = sin(a), lag = sin(a - .52)
  pose('Hips', -.052, -.052, .012)
  pose('Spine', .105 + .026 * breath, .062, -.034)
  pose('Chest', -.032 - .029 * lag, .038, .011)
  pose('Neck', -.026, -.03, .018)
  pose('Head', .052 + .024 * lag, .053 * sin(a - .93), -.041 + .012 * breath)
  for (const [side, s] of sides) {
    pose('Thigh' + side, -1.49 + .026 * s, .052 - .092 * s, .02 * s)
    pose('Calf' + side, 1.69 + .12 * s)
    pose('Foot' + side, -.15 - .146 * s, s * .073)
    pose('Arm' + side, -.19 - .021 * breath, -.27 * s, .087 * s)
    pose('Elbow' + side, -1.016 + .042 * s + .023 * lag, -.088 * s, -.14 * s)
    pose('Hand' + side, .28 + .016 * sin(a - 1), -.18 * s, -.095 * s)
  }
  return [0, .79, 0]
}

function jump(pose, t) {
  const ease = (a, b) => T.MathUtils.smoothstep(t, a, b)
  const dip = ease(0, .087) * (1 - ease(.087, .19))
  const float = ease(.13, .41) * (1 - ease(.46, .74))
  const spread = ease(.085, .36) * (1 - ease(.53, .93))
  const land = ease(.71, .805) * (1 - ease(.805, 1))
  const bend = dip + .87 * land
  pose('Hips', .047 * bend, -.22 * float, -.068 * spread)
  pose('Spine', .2 * bend - .082 * spread, .14 * float, .04 * spread)
  pose('Chest', .085 * bend - .051 * spread, .19 * float, .078 * spread)
  pose('Neck', -.091 * bend + .068 * spread, -.064 * float)
  pose('Head', -.115 * bend + .09 * spread, -.048 * float, -.036 * spread)
  for (const [side, s] of sides) {
    const knee = .23 + .82 * bend + (.83 + .32 * s) * float
    pose('Thigh' + side, -.52 * knee - .83 * s * float, s * .09, s * (.072 + .107 * float))
    pose('Calf' + side, knee)
    pose('Foot' + side, -.48 * knee + .59 * float + .24 * s * float + .28 * spread)
    pose('Arm' + side, .49 * dip + .53 * s * float - .33 * land, -.16 * s * spread, s * (.22 + .99 * spread))
    pose('Elbow' + side, -.32 - .31 * dip - (.33 - .26 * s) * float - .22 * land)
    pose('Hand' + side, .094 + .21 * spread - .19 * land, s * .13, -s * (.105 + .14 * float))
  }
  return [0, .99 - .096 * bend + .025 * float, 0]
}

if (import.meta.main) {
  await bake('Idle', 3.8, 114, standing(false), true)
  await bake('Jump', 1.1, 66, jump)
  await bake('Sit', 3, 90, seated, true)
  await bake('WeaponInspect', 3.2, 96, standing(true), true)
}
