import * as T from 'three'
import type { VRM } from '@pixiv/three-vrm'

export const states = [
  'Idle', 'Walk', 'Run', 'Jump', 'Sit', 'WeaponInspect', 'Skill1', 'Skill2', 'Skill3', 'Skill4',
] as const
export type State = (typeof states)[number]
// The plaza walk covers 2.652 m/s, so a 1.74 m cycle needs 1.52 Hz.
export function gaitCadence(stride: number) {
  return .93 + .59 * T.MathUtils.smoothstep(stride, 0, .51) + .09 * T.MathUtils.smoothstep(stride, .51, 1)
}

export function heroState(speed: number, sit: boolean, attack: number, slot: number, show: boolean, air: boolean) {
  // Slot zero is the existing basic swing. It must not silently trigger the first skill.
  if (attack > 0) return slot >= 1 && slot <= 4 ? states[slot + 5]! : 'Attack'
  if (air) return 'Jump'
  if (sit) return 'Sit'
  if (show) return 'WeaponInspect'
  return speed > 0.75 ? 'Run' : speed > 0 ? 'Walk' : 'Idle'
}

// Three sanitizes colons and periods in GLTF node names. Also accept Blender .L/.R,
// Mixamo's numbered namespaces, VRoid J_Bip_L_… and a joint's explicit extras.sanctuaryBone.
const aliases = new Map<string, string>([
  ['hips', 'Hips'], ['pelvis', 'Hips'], ['spine', 'Spine'], ['spine001', 'Spine'], ['spine1', 'Chest'],
  ['chest', 'Chest'], ['spine002', 'Chest'], ['spine2', 'UpperChest'], ['spine003', 'UpperChest'], ['upperchest', 'UpperChest'],
  ['neck', 'Neck'], ['head', 'Head'],
])
for (const [name, words] of Object.entries({
  Shoulder: ['shoulder', 'clavicle'], Arm: ['arm', 'upperarm'], Elbow: ['forearm', 'lowerarm', 'elbow'],
  Hand: ['hand', 'wrist'], Thigh: ['upleg', 'upperleg', 'thigh'], Calf: ['leg', 'lowerleg', 'calf', 'shin'],
  Eye: ['eye', 'faceeye'], Foot: ['foot', 'ankle'], Toes: ['toebase', 'toes', 'toe'],
})) {
  for (const word of words) for (const side of ['left', 'right']) {
    const s = side[0]!
    for (const key of [side + word, s + word, word + s, word + side]) aliases.set(key, name + s.toUpperCase())
  }
}
for (const side of ['left', 'right']) for (const finger of ['thumb', 'index', 'middle', 'ring', 'little']) {
  const joints = finger === 'thumb' ? ['metacarpal', 'proximal', 'distal'] : ['proximal', 'intermediate', 'distal']
  for (const [i, joint] of joints.entries()) {
    const id = side + finger + joint
    aliases.set(id, id)
    for (const f of finger === 'little' ? ['little', 'pinky'] : [finger]) {
      for (const key of [side + 'hand' + f, side + f, side[0]! + f]) aliases.set(key + (i + 1), id)
      aliases.set((finger === 'thumb' ? f : 'f' + f) + '0' + (i + 1) + side[0]!, id)
    }
  }
}
const humanoid = new Set(aliases.values())
function canonical(raw: string) {
  const key = raw.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/^(?:armature)?(?:mixamorig\d*|jbipc?|def)?/, '')
  return aliases.get(key) ?? raw
}

type Joint = {
  bone: T.Object3D
  q: T.Quaternion
  basis: T.Quaternion
  poseQ: T.Quaternion
  poseBasis: T.Quaternion
  parent: T.Quaternion
  scale: T.Vector3
  origin: T.Vector3
  position: T.Vector3
}
export type Rig = Map<string, Joint>
const worldQ = (o: T.Object3D) => o.getWorldQuaternion(new T.Quaternion())
export function indexRig(scene: T.Object3D, vrm?: VRM, clipOnly = false) {
  const ids = new Map<T.Object3D, string>()
  if (vrm) {
    for (const [name, joint] of Object.entries(vrm.humanoid.rawHumanBones))
      if (joint) ids.set(joint.node, canonical(name))
  }
  const rig: Rig = new Map()
  scene.updateMatrixWorld(true)
  scene.traverse((bone) => {
    if (!clipOnly && !(bone instanceof T.Bone) && !ids.has(bone)) return
    const extra = bone.userData.sanctuaryBone
    const id = ids.get(bone) ?? canonical(typeof extra === 'string' ? extra : bone.name || bone.uuid)
    if (rig.has(id) && !ids.has(bone)) return
    const base = bone.parent ?? scene
    rig.set(id, {
      bone, q: bone.quaternion.clone(), basis: worldQ(bone), poseQ: bone.quaternion.clone(),
      poseBasis: worldQ(bone), parent: worldQ(base),
      scale: base.getWorldScale(new T.Vector3()), origin: bone.getWorldPosition(new T.Vector3()),
      position: bone.position.clone(),
    })
  })
  return rig
}

// GLB/VRM artists normally author in a T or A pose; the hub's existing gait is
// relative to relaxed arms. Change its reference frames, not the bind matrices.
export function relaxArms(rig: Rig) {
  for (const s of ['L', 'R']) {
    const arm = rig.get('Arm' + s)!, elbow = rig.get('Elbow' + s)!
    const direction = elbow.origin.clone().sub(arm.origin).normalize()
    if (direction.y < -0.91) continue
    const down = new T.Vector3(s === 'L' ? 0.24 : -0.24, -1, 0).normalize()
    const offset = new T.Quaternion().setFromUnitVectors(direction, down)
    for (const prefix of ['Arm', 'Elbow', 'Hand']) rig.get(prefix + s)?.poseBasis.premultiply(offset)
    arm.poseQ.copy(arm.parent).invert().multiply(arm.poseBasis)
  }
}

export type Take = { clip: T.AnimationClip; rig: Rig }
type Channel = { joint: Joint; node: T.Object3D; arc: T.Quaternion | null }
function alignment(src: Rig, dst: Rig, from: string, to: string) {
  const dir = (r: Rig) => r.get(to)!.origin.clone().sub(r.get(from)!.origin).normalize()
  return new T.Quaternion().setFromUnitVectors(dir(dst), dir(src))
}

// Traverse bind space once, before the first mixer sample. A rotation key maps as
// inverse(dstParent) * inverse(parentCorrection) * srcParent * q *
// inverse(srcRest) * childCorrection * dstRest. This also works for a rotated
// FBX root and different joint roll. Rapier owns travel. Only the neutral rig carries local hip sway.
function bindTake(state: State, { clip, rig: src }: Take, dst: Rig, mixer: T.AnimationMixer) {
  const neutralTake = src.has('Anchor') && src.get('Hips')?.position.y === 1
  const source = new Map([...src].map(([id, j]) => [j.bone.name || j.bone.uuid, id]))
  const trackIds = new Set(clip.tracks.map(track => T.PropertyBinding.parseTrackName(track.name))
    .filter(binding => binding.propertyName === 'quaternion').map(binding => source.get(binding.nodeName)))
  const correction = new Map<string, T.Quaternion>()
  if (src !== dst) for (const side of ['L', 'R']) {
    const arm = 'Arm' + side, elbow = 'Elbow' + side, hand = 'Hand' + side
    if (!src.has(arm) || !src.has(elbow) || !dst.has(arm) || !dst.has(elbow)) continue
    const upper = alignment(src, dst, arm, elbow)
    const lower = src.has(hand) && dst.has(hand) ? alignment(src, dst, elbow, hand) : upper
    correction.set(arm, upper).set(elbow, lower).set(hand, lower)
  }
  const tracks: T.KeyframeTrack[] = [], channels: Channel[] = []
  const proxy = new T.Group()
  const q = new T.Quaternion(), p = new T.Vector3()
  const rise = (r: Rig) => r.get('Head') && r.get('Hips')
    ? Math.max(0.001, r.get('Head')!.origin.distanceTo(r.get('Hips')!.origin)) : 1
  for (const original of clip.tracks) {
    const { nodeName, propertyName } = T.PropertyBinding.parseTrackName(original.name)
    const id = source.get(nodeName)
    if (!id) continue
    const a = src.get(id)!, b = dst.get(id)
    if (!b || (src !== dst && !humanoid.has(id))) continue
    const rotation = propertyName === 'quaternion'
    if (!rotation && !(propertyName === 'position' && id === 'Hips' && state !== 'Jump')) continue
    const track = original.clone(), v = track.values
    const width = rotation ? 4 : 3, cubic = track.getValueSize() === width * 3
    if ((!cubic && track.getValueSize() !== width) || !track.times.length || !track.times.every(Number.isFinite) || !track.validate()) throw Error('Invalid hero track: ' + state)
    const left = b.parent.clone().invert()
    const parent = source.get(a.bone.parent?.name ?? '')
    if (parent && correction.has(parent) && trackIds.has(parent) && a.bone.parent === src.get(parent)?.bone && b.bone.parent === dst.get(parent)?.bone) left.multiply(correction.get(parent)!.clone().invert())
    left.multiply(a.parent)
    const right = a.basis.clone().invert()
    if (correction.has(id)) right.multiply(correction.get(id)!)
    right.multiply(b.basis)
    const inv = b.parent.clone().invert()
    const heightRatio = rise(dst) / rise(src)
    for (let i = 0; i < v.length; i += width) {
      const tangent = cubic && (i / width) % 3 !== 1
      if (rotation) {
        q.fromArray(v, i).premultiply(left).multiply(right)
        if (!tangent) q.normalize()
        q.toArray(v, i)
      } else {
        p.fromArray(v, i)
        if (!tangent) p.sub(a.position)
        p.multiply(a.scale).applyQuaternion(a.parent)
        const sway = neutralTake && !cubic ? T.MathUtils.clamp(p.x, -.05, .05) : 0
        p.set(sway, p.y, 0).multiplyScalar(heightRatio).applyQuaternion(inv).divide(b.scale)
        if (!tangent) p.add(b.position)
        p.toArray(v, i)
      }
    }
    if (!v.every(Number.isFinite)) throw Error('Non-finite hero pose: ' + state)
    const node = new T.Object3D()
    proxy.add(node)
    track.name = node.uuid + '.' + propertyName
    channels.push({ joint: b, node, arc: rotation ? new T.Quaternion() : null })
    tracks.push(track)
  }
  if (!tracks.length || !(clip.duration > 0 && Number.isFinite(clip.duration))) throw Error('No compatible animation tracks: ' + state)
  const action = mixer.clipAction(new T.AnimationClip(state, clip.duration, tracks), proxy)
  if (state === 'Jump' || state.startsWith('Skill')) {
    action.setLoop(T.LoopOnce, 1)
    action.clampWhenFinished = true
    if (state.startsWith('Skill')) action.setDuration(0.5)
  }
  const cycle = state === 'Walk' || state === 'Run' ? clip.duration : 0
  const clavicles = neutralTake ? ['L', 'R'].flatMap(side => {
    const id = 'Shoulder' + side, joint = dst.get(id)
    if (!joint || trackIds.has(id)) return []
    return [{ joint, sign: side === 'L' ? 1 : -1, inverse: joint.poseBasis.clone().invert() }]
  }) : []
  return { state, action, channels, cycle, clavicles, from: 0, weight: 0 }
}

type Motion = State | 'Attack'
export function blendDuration(from: Motion, to: Motion) {
  if (to === 'Jump' || to === 'Attack' || to.startsWith('Skill')) return .1
  if (to === 'Sit' || from === 'Sit') return .22
  if (from.startsWith('Skill') && (to === 'Walk' || to === 'Run')) return to === 'Run' ? .085 : .115
  if (from === 'Jump' || from === 'Attack' || from.startsWith('Skill')) return .15
  if ((from === 'Walk' || from === 'Run') && (to === 'Walk' || to === 'Run')) return .15
  return .2
}

export function heroMotion(rig: Rig, takes: Map<State, Take>) {
  // Sample into independent poses. The hub continues to animate every unkeyed
  // bone (cloth, expression, grip) even during a partial or interrupted take.
  const mixer = new T.AnimationMixer(new T.Group())
  const layers: ReturnType<typeof bindTake>[] = []
  const rejected: State[] = []
  for (const [name, take] of takes) try {
    layers.push(bindTake(name, take, rig, mixer))
  } catch {
    rejected.push(name)
  }
  const weights = new Map<T.Quaternion | T.Vector3, number>()
  const gait = { phase: 0, lead: 0, transfer: 0 }
  let cadenceHz = 0, stopped = 0, lookWeight = 1
  const relative = new T.Quaternion()
  const shoulder = new T.Quaternion(), angles = new T.Euler()
  // The neutral take has no clavicles. Drive optional destination joints on
  // the same clock as the arms, including a paused impact or interrupted fade.
  function shoulders(layer: (typeof layers)[number]) {
    if (!layer.clavicles.length) return
    const t = layer.action.time / layer.action.getClip().duration
    const a = 2 * Math.PI * t
    const strike = layer.state.startsWith('Skill')
    const load = strike ? T.MathUtils.smoothstep(t, 0, .24) * (1 - T.MathUtils.smoothstep(t, .24, .49)) : 0
    const release = strike ? T.MathUtils.smoothstep(t, .22, .48) * (1 - T.MathUtils.smoothstep(t, .5, .94)) : 0
    const lift = layer.state === 'WeaponInspect' ? .046 * (1 - Math.cos(a))
      : layer.state === 'Jump' ? .09 * Math.sin(Math.PI * t) : 0
    for (const { joint, sign, inverse } of layer.clavicles) {
      const swing = layer.cycle ? sign * Math.cos(a + .12) * (layer.state === 'Run' ? .074 : .041) : 0
      const breath = strike || layer.cycle ? 0 : .018 * Math.sin(a - .54)
      const drop = layer.state === 'Sit' ? -.056 : -.02
      angles.set(0, (swing + release * .12 - load * .085) * layer.weight,
        sign * (drop + breath + lift + load * .047 + release * .082) * layer.weight, 'YXZ')
      shoulder.setFromEuler(angles).premultiply(inverse).multiply(joint.poseBasis)
      joint.bone.quaternion.multiply(shoulder)
    }
  }
  function blendRotation(base: T.Quaternion, target: T.Quaternion, arc: T.Quaternion, weight: number) {
    if (weight >= 1 - 1e-7) {
      arc.identity()
      base.copy(target)
      return
    }
    relative.copy(base).invert().multiply(target)
    const sign = relative.dot(arc) < 0 ? -1 : 1
    arc.set(sign * relative.x, sign * relative.y, sign * relative.z, sign * relative.w)
    if (arc.w >= 0) {
      base.slerp(target, weight)
      return
    }
    const midpoint = relative.set(arc.x, arc.y, arc.z, 1 + arc.w).normalize().premultiply(base)
    if (weight < .5) base.slerp(midpoint, 2 * weight)
    else base.copy(midpoint).slerp(target, 2 * weight - 1)
  }
  let state: Motion = 'Idle', fade = 0, duration = .2
  let active: (typeof layers)[number] | undefined
  return {
    get state() { return state },
    get fadeDuration() { return duration },
    get lookWeight() { return lookWeight },
    gait,
    clips: layers.map((l) => l.state),
    rejected,
    begin() {
      if (!layers.length) return
      for (const { bone, poseQ, position } of rig.values()) {
        bone.quaternion.copy(poseQ)
        bone.position.copy(position)
      }
    },
    apply(target: Motion, delta: number, cadence?: number, skillPhase = -1) {
      const next = layers.find((l) => l.state === target)
      if (target !== state || next !== active) {
        duration = blendDuration(state, target)
        // A reversal already contains some of the destination pose.
        if (next?.cycle && active?.cycle) duration *= 1 - .4 * next.weight
        state = target
        fade = 0
        for (const l of layers) l.from = l.weight
        if (next && (!next.weight || target.startsWith('Skill'))) next.action.reset().play()
        active = next
      }
      if (!layers.length) return 0
      if (active && target.startsWith('Skill') && skillPhase >= 0) {
        active.action.paused = true
        active.action.time = Math.min(1, skillPhase) * active.action.getClip().duration
      }
      // WHY: A single stride clock survives a reversal or an interrupted cross-fade.
      if (active?.cycle) {
        cadenceHz = cadence ?? 1 / active.cycle
        stopped = 0
      } else if (target === 'Idle' || target === 'Sit' || target === 'WeaponInspect') {
        stopped += delta
        if (stopped > .25) cadenceHz = gait.phase = 0
      }
      gait.phase = (gait.phase + delta * cadenceHz) % 1
      fade = Math.min(1, fade + delta / duration)
      const blend = T.MathUtils.smoothstep(fade, 0, 1)
      weights.clear()
      let lift = 0
      lookWeight = 1
      for (const l of layers) {
        l.weight = T.MathUtils.lerp(l.from, +(l === active), blend)
        if (!l.weight) {
          if (l !== active && l.action.isScheduled()) {
            l.action.stop()
            l.from = 0
            for (const channel of l.channels) channel.arc?.identity()
          }
          continue
        }
        if (l.state.startsWith('Skill') || l.state === 'Jump') lookWeight = Math.max(0, lookWeight - l.weight)
        if (l.cycle) {
          l.action.paused = true
          l.action.time = gait.phase * l.cycle
        }
        for (const { joint: { bone }, arc } of l.channels) {
          if (!arc) lift += l.weight
          const property = arc ? bone.quaternion : bone.position
          weights.set(property, (weights.get(property) ?? 1) - l.weight)
        }
      }
      mixer.update(delta)
      gait.lead = gait.transfer = 0
      for (const layer of layers) if (layer.weight && layer.cycle) {
        const phase = 2 * Math.PI * layer.action.time / layer.cycle
        gait.lead += layer.weight * Math.cos(phase)
        gait.transfer += layer.weight * Math.sin(phase)
      }
      for (const l of layers) if (l.weight) for (const { joint: { bone }, node, arc } of l.channels) {
        const property = arc ? bone.quaternion : bone.position
        const sum = weights.get(property)! + l.weight
        weights.set(property, sum)
        if (arc) blendRotation(bone.quaternion, node.quaternion, arc, l.weight / sum)
        else bone.position.lerp(node.position, l.weight / sum)
      }
      for (const layer of layers) if (layer.weight) shoulders(layer)
      return lift
    },
  }
}
