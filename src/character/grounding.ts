import * as T from 'three'
import type { Rig } from './heroMotion.ts'

export type GroundQuery = (x: number, y: number, z: number) => number | null
type Frame = {
  dt: number
  contact: number
  stride: number
  turnRate: number
  sample?: GroundQuery
  target?: T.Vector3 | null
  reduced?: boolean
  eyes?: boolean
  tracking?: number
}
const { clamp, damp, smoothstep } = T.MathUtils
const rad = Math.PI / 180
const v = () => new T.Vector3()
const q = () => new T.Quaternion()

function legs(rig: Rig) {
  return (['L', 'R'] as const).flatMap(side => {
    const upper = rig.get('Thigh' + side), lower = rig.get('Calf' + side), foot = rig.get('Foot' + side)
    if (!upper || !lower || !foot) return []
    return [{
      side, upper, lower, foot, toe: rig.get('Toes' + side), hip: v(), knee: v(), ankle: v(),
      rotation: q(), goal: v(), anchor: v(), sole: 0, locked: false, lastReach: 0, lift: 0, floor: 0,
      reach: upper.origin.distanceTo(lower.origin) + lower.origin.distanceTo(foot.origin),
    }]
  })
}
type Leg = ReturnType<typeof legs>[number]

export function grounding(model: T.Object3D, rig: Rig) {
  const limbs = legs(rig)
  const stats = { pelvis: 0, lockL: false, lockR: false, errorL: 0, errorR: 0, yaw: 0, pitch: 0, lean: 0, turn: 0, hits: 0 }
  const root = v(), forward = v(), point = v(), axis = v(), pole = v(), a = v(), b = v()
  const frame = q(), inverse = q(), parent = q(), rotation = q(), local = q(), swing = q()
  const angles = new T.Euler(0, 0, 0, 'YXZ')
  const head = rig.get('Head'), neck = rig.get('Neck')
  const eyeJoints = ['EyeL', 'EyeR'].flatMap(key => rig.get(key) ?? [])
  const gaze = q(), desired = q(), pupil = q(), neutral = q()
  const lastRoot = v()
  let focus = 0, bank = 0, pivot = 0, phase = 0, extension = 0

  let descent = 0, compression = 0, compressionRate = 0, airborne = false

  function reset() {
    descent = compression = compressionRate = 0
    airborne = false
    focus = bank = pivot = phase = extension = 0
    lastRoot.copy(model.parent?.getWorldPosition(point) ?? root)
    gaze.identity()
    pupil.identity()
    for (const leg of limbs) leg.locked = false
  }

  function rotateWorld(bone: T.Object3D, delta: T.Quaternion) {
    if (bone.parent) bone.parent.getWorldQuaternion(parent)
    else parent.identity()
    bone.quaternion.premultiply(local.copy(parent).invert().multiply(delta).multiply(parent))
  }

  function offset(key: string, yaw: number, roll: number) {
    const joint = rig.get(key)
    if (!joint) return
    rotation.setFromEuler(angles.set(0, yaw, roll))
    joint.bone.quaternion.multiply(local.copy(joint.poseBasis).invert().multiply(rotation).multiply(joint.poseBasis))
  }

  // WHY: Preserve the authored knee plane and heel roll, even when the rig has rolled bone axes.
  function solve({ upper, lower, foot, hip, knee, ankle, goal, rotation: shoe }: Leg, dy: number) {
    hip.y += dy
    knee.y += dy
    ankle.y += dy
    if (goal.distanceToSquared(ankle) < 1e-10) return 0
    const u = hip.distanceTo(knee), l = knee.distanceTo(ankle)
    if (Math.min(u, l) < 1e-5) return 0
    axis.subVectors(ankle, hip).normalize()
    pole.subVectors(knee, hip)
    pole.addScaledVector(axis, -pole.dot(axis))
    if (pole.lengthSq() < .0004 || pole.dot(forward) < 0) {
      rotation.copy(foot.basis).invert().premultiply(shoe)
      pole.set(0, 0, 1).applyQuaternion(rotation)
    }
    axis.subVectors(goal, hip)
    const distance = axis.length()
    if (distance < 1e-6) return distance
    const d = clamp(distance, Math.abs(u - l) + .000001, u + l - .000001)
    axis.divideScalar(distance)
    pole.addScaledVector(axis, -pole.dot(axis)).normalize()
    const along = (u * u - l * l + d * d) / (2 * d)
    point.copy(hip).addScaledVector(axis, along).addScaledVector(pole, Math.sqrt(Math.max(0, u * u - along * along)))
    swing.setFromUnitVectors(a.subVectors(knee, hip).normalize(), b.subVectors(point, hip).normalize())
    rotateWorld(upper.bone, swing)
    a.subVectors(ankle, knee).applyQuaternion(swing).normalize()
    b.copy(hip).addScaledVector(axis, d).sub(point).normalize()
    rotateWorld(lower.bone, swing.setFromUnitVectors(a, b))
    foot.bone.parent!.getWorldQuaternion(parent)
    foot.bone.quaternion.copy(parent.invert()).multiply(shoe)
    return Math.abs(distance - d)
  }

  function plant(contact: number, stride: number, sample?: GroundQuery) {
    stats.hits = stats.pelvis = stats.errorL = stats.errorR = 0
    stats.lockL = stats.lockR = false
    if (!limbs.length || contact <= .001) {
      for (const leg of limbs) leg.locked = false
      return
    }
    let bottom = Infinity
    for (const leg of limbs) {
      leg.upper.bone.getWorldPosition(leg.hip)
      leg.lower.bone.getWorldPosition(leg.knee)
      leg.foot.bone.getWorldPosition(leg.ankle)
      leg.foot.bone.getWorldQuaternion(leg.rotation)
      leg.sole = leg.ankle.y - leg.foot.origin.y
      if (leg.toe) leg.sole = Math.min(leg.sole, leg.toe.bone.getWorldPosition(point).y - leg.toe.origin.y)
      bottom = Math.min(bottom, leg.sole)
    }
    // WHY: During the flight of a run neither foot supports the pelvis.
    const rise = clamp(root.y - bottom, -.12 + .065 * smoothstep(stride, .55, .92), .14) * contact
    let ceiling = Infinity, terrain = 0
    const travel = smoothstep(stride, .2, .5)
    for (const leg of limbs) {
      const { ankle, hip, anchor, goal } = leg
      const step = Math.max(0, (leg.side === 'L' ? 1 : -1) * Math.sin(phase))
      leg.lift = .067 * step * step * Math.abs(pivot)
      const gap = leg.sole - bottom
      const height = Math.max(gap, leg.sole - root.y - .012 - .043 * smoothstep(stride, .62, .92)) + leg.lift
      const reach = point.subVectors(ankle, root).dot(forward)
      goal.copy(ankle).addScaledVector(forward, reach * extension * contact)
      const changingStance = stride < .1 && Math.abs(pivot) < .01 && Math.abs(reach - leg.lastReach) > .004
      leg.lastReach = reach
      if (changingStance || contact < .85 || height > .049 || anchor.distanceToSquared(ankle) > .25) leg.locked = false
      const capture = !leg.locked && contact > .95 && height < .006
      let release = 0
      if (leg.locked) {
        const radius = .115 + .155 * travel
        point.subVectors(anchor, goal).setY(0)
        const drift = point.length()
        // Fade the constraint before its reach limit instead of sliding a locked anchor.
        const driftRelease = smoothstep(drift, radius * .88, radius)
        if (drift >= radius) leg.locked = false
        const trail = point.subVectors(anchor,hip).dot(forward)
        release = Math.max(driftRelease, smoothstep(height,.015,.049), travel * smoothstep(-trail,.31,.49))
        point.subVectors(anchor,goal).setY(0)
        goal.addScaledVector(point, 1 - release)
      }
      if (capture || leg.locked || extension) {
        // WHY: Release the anchor before a long stride would drag the hips down.
        const flex = .012 + (leg.locked ? .065 * travel * (1 - release) : 0)
        const allowed = Math.sqrt(Math.max(0, leg.reach ** 2 - (hip.y - ankle.y - flex) ** 2))
        point.subVectors(goal, hip).setY(0)
        if (point.lengthSq() > allowed ** 2) {
          point.setLength(allowed)
          goal.set(hip.x + point.x, ankle.y, hip.z + point.z)
        }
      }
      if (capture) {
        anchor.copy(goal)
        leg.locked = true
      }
      stats[leg.side === 'L' ? 'lockL' : 'lockR'] = leg.locked && !release
      const hit = sample?.(goal.x, root.y, goal.z)
      leg.floor = 0
      if (hit != null && Math.abs(hit - root.y) <= .45) {
        leg.floor = hit - root.y
        stats.hits++
      }
      terrain += leg.floor
      const settle = gap * (1 - smoothstep(stride, .04, .38)) * (1 - smoothstep(gap, .04, .09))
      goal.y += rise + (leg.floor + leg.lift - settle) * contact
      const span = (goal.x - hip.x) ** 2 + (goal.z - hip.z) ** 2
      const length = Math.sqrt(Math.max(0, leg.reach ** 2 - span))
      ceiling = Math.min(ceiling, goal.y + length - hip.y)
    }
    // WHY: Lower the shared pelvis only as far as the lower support leg needs to reach.
    const dy = clamp(Math.min(rise + contact * (terrain / limbs.length - compression), ceiling), -.31 * contact, .28 * contact)
    model.position.y += dy
    stats.pelvis = dy
    for (const leg of limbs) stats[leg.side === 'L' ? 'errorL' : 'errorR'] = solve(leg, dy)
  }

  function aim(joint: NonNullable<typeof head>, portion: number, weight: number) {
    rotation.identity().slerp(swing, portion)
    local.copy(joint.poseBasis).invert().multiply(rotation).multiply(joint.poseBasis).premultiply(joint.poseQ)
    joint.bone.quaternion.slerp(local, weight)
  }

  function look(dt: number, target: T.Vector3 | null | undefined, eyes: boolean, tracking: number) {
    if (!head) return
    const valid = target && point.copy(target).sub(head.bone.getWorldPosition(a)).lengthSq() > .0001
    if (valid) {
      point.applyQuaternion(inverse)
      const yaw = Math.atan2(point.x, point.z)
      stats.yaw = clamp(yaw / rad, -60, 60)
      stats.pitch = clamp(Math.atan2(point.y, Math.hypot(point.x, point.z)) / rad, -40, 35)
      desired.setFromEuler(angles.set(-stats.pitch * rad, stats.yaw * rad, 0))
    }
    focus = damp(focus, valid ? 1 : 0, 12, dt)
    if (focus < .0001 && !valid) {
      stats.yaw = stats.pitch = 0
      gaze.identity()
      pupil.identity()
      return
    }
    gaze.slerp(desired, 1 - Math.exp(-11 * dt))
    // WHY: Split the turn above the chest and let the authored neck pose take over during a spin.
    const base = neck ?? head
    base.bone.parent!.getWorldQuaternion(parent)
    swing.copy(base.parent).multiply(parent.invert()).multiply(frame).multiply(gaze)
    const angle = neutral.angleTo(swing)
    const weight = focus * tracking * (1 - smoothstep(angle, 110 * rad, 160 * rad))
    if (angle > 90 * rad) swing.slerp(neutral, 1 - 90 * rad / angle)
    if (neck) aim(neck, .38, weight)
    aim(head, neck ? .62 : 1, weight)
    if (!eyes || !eyeJoints.length) return
    // WHY: Eyes lead the head during a saccade but do not wind up when the target leaves view.
    swing.copy(gaze).invert().multiply(desired)
    rotation.identity().rotateTowards(swing, 11 * rad * weight)
    pupil.slerp(rotation, 1 - Math.exp(-28 * dt))
    for (const joint of eyeJoints) {
      joint.bone.quaternion.copy(joint.poseQ)
        .multiply(local.copy(joint.poseBasis).invert().multiply(pupil).multiply(joint.poseBasis))
    }
  }

  function update({ dt, contact, stride, turnRate, sample, target, reduced, eyes = true, tracking = 1 }: Frame) {
    model.getWorldQuaternion(frame)
    inverse.copy(frame).invert()
    forward.set(0, 0, 1).applyQuaternion(frame)
    if (model.parent) model.parent.getWorldPosition(root)
    else root.set(0, 0, 0)
    // WHY: Root travel comes from physics. Scale the authored foot sweep before capturing the stance.
    const velocity = point.subVectors(root, lastRoot).dot(forward) / Math.max(dt, .001)
    // Capture real descent, so a seat transition or stationary hover has no impact.
    const fall = (lastRoot.y - root.y) / Math.max(dt, .001)
    if (contact < .1) {
      airborne = true
      descent = fall > 0 && fall < 12 ? fall : 0
    } else if (airborne) {
      airborne = false
      compressionRate = reduced ? 0 : Math.min(1.42, descent * .29)
    }
    // Critical damping peaks about 70 ms after touchdown. IK keeps the soles fixed.
    const decay = Math.exp(-14 * dt)
    const rate = compressionRate + 14 * compression
    compression = (compression + rate * dt) * decay
    compressionRate = (compressionRate - 14 * rate * dt) * decay
    lastRoot.copy(root)
    const sweep = T.MathUtils.lerp(1.8, 4.82, smoothstep(stride, .57, .94))
    const stretch = velocity > .3 && velocity < 7 ? clamp(velocity / sweep - 1, -.35, .42) : 0
    extension = damp(extension, stretch * smoothstep(stride, .2, .45), 12, dt)
    if (Math.abs(extension) < .0001) extension = 0
    const turn = reduced ? 0 : clamp(turnRate / 2.5, -1, 1) * contact
    const moving = smoothstep(stride, .035, .4)
    bank = damp(bank, -turn * moving * (5 + 3 * clamp(stride, 0, 1)) * rad, 12, dt)
    pivot = damp(pivot, turn * (1 - moving), 15, dt)
    phase = Math.abs(pivot) < .012 ? 0 : (phase + dt * (6 + 5 * Math.abs(pivot))) % (Math.PI * 2)
    stats.lean = bank / rad
    stats.turn = pivot
    offset('Hips', -.16 * pivot, 0)
    offset('Spine', .11 * pivot, .55 * bank)
    offset('Chest', .12 * pivot, .45 * bank)
    offset('Neck', 0, -.24 * bank)
    offset('Head', 0, -.23 * bank)
    plant(contact, stride, sample)
    look(dt, target, eyes, tracking)
  }

  return { update, reset, stats }
}
