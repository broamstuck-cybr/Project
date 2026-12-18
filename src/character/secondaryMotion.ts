import * as T from 'three'
import type { VRM } from '@pixiv/three-vrm'
import type { Rig } from './heroMotion.ts'

const settings = {
  hair:   { stiffness: .38, drag: .22, gravity: .76, swing: .29, wind: .027 },
  ribbon: { stiffness: .36, drag: .21, gravity: .54, swing: .44, wind: .048 },
  sleeve: { stiffness: .40, drag: .24, gravity: .95, swing: .22, wind: .024 },
  skirt:  { stiffness: .42, drag: .25, gravity: 1.2, swing: .12, wind: .016 },
}
function category(name: string) {
  if (/end\d*$|(?:bust|breast)/i.test(name)) return
  if (/hair|bangs|braid|ponytail|(?:^|[_:.])lock(?:[lr0-9_]|$)|髪/i.test(name)) return 'hair'
  if (/skirt|dress|coat[_-]?tail|スカート/i.test(name)) return 'skirt'
  if (/sleeve|袖/i.test(name)) return 'sleeve'
  if (/silk|ribbon|scarf|tassel|cape|cloth|リボン/i.test(name)) return 'ribbon'
}

function bodyVolumes(rig: Rig) {
  const head = rig.get('Head'), neck = rig.get('Neck') ?? rig.get('Spine')
  const chest = rig.get('UpperChest') ?? rig.get('Chest') ?? rig.get('Neck') ?? head
  const hips = rig.get('Hips'), left = rig.get('ThighL'), right = rig.get('ThighR')
  const parts: { name: string, line: T.Line3, radius: number, update: (scale: number) => void }[] = []
  type Joint = ReturnType<Rig['get']>
  function segment(name: string, a: Joint, b: Joint, r: number, t0 = 0, t1 = 1) {
    if (!a || !b) return
    const start = a.bone, end = b.bone, line = new T.Line3()
    parts.push({ name, line, radius:r, update(scale) {
      this.radius = r * scale
      line.start.setFromMatrixPosition(start.matrixWorld)
      line.end.setFromMatrixPosition(end.matrixWorld)
      if (name === 'head') {
        line.end.sub(line.start).normalize().multiplyScalar(-scale)
        line.end.multiplyScalar(.094).add(line.start)
        line.start.lerp(line.end, .14)
      } else {
        line.end.lerp(line.start, 1 - t1)
        line.start.lerp(line.end, t0 / t1)
      }
    } })
  }
  segment('head', head, neck, .095)
  segment('chest', rig.get('Spine') ?? hips, chest, .111, 0, chest === head ? .55 : .87)
  segment('hips', left ?? hips, right ?? hips, .105, .25, .75)
  segment('thighL', left, rig.get('CalfL'), .081, .03, .90)
  segment('thighR', right, rig.get('CalfR'), .081, .03, .90)
  return parts
}

function links(model: T.Object3D, rig: Rig, vrm?: VRM) {
  const manager = vrm?.springBoneManager
  const native = new Map(Array.from(manager?.joints ?? [], j => [j.bone, j] as const))
  const ids = new Map(Array.from(rig, ([id, {bone}]) => [bone, id]))
  function create(bone: T.Object3D) {
    const original = native.get(bone)
    if (!original && !(bone instanceof T.Bone)) return
    const kind = category(ids.get(bone) ?? bone.name)
    if (!kind || original?.limit) return
    const child = original?.child ?? bone.children.find(n => n instanceof T.Bone)
    const tip = child?.position.clone() ?? original?.initialLocalChildPosition.clone()
      ?? bone.position.clone().applyQuaternion(bone.quaternion.clone().invert())
    if (tip.lengthSq() < 1e-10) return
    const {stiffness, drag, gravity, swing, wind} = settings[kind]
    const force = new T.Vector3(0, -gravity, 0)
    const spec = original?.settings
    if (spec) force.addScaledVector(spec.gravityDir, Math.min(spec.gravityPower, 1))
    // WHY: One solver per joint. Keep authored colliders, non-cloth springs and VRM expressions.
    if (original) manager!.deleteJoint(original)
    return {
      bone, kind, stiffness, drag, swing, wind, force, tip, axis: tip.clone().normalize(),
      radius: T.MathUtils.clamp(spec?.hitRadius ?? .009, .004, .028),
      colliders: original?.colliderGroups.flatMap(g => g.colliders.map(collider => ({ collider, inset: 0 }))) ?? [],
      anchor: new T.Vector3(), localSpeed: new T.Vector3(), scalp: Infinity,
      drive: bone.quaternion.clone(), output: original && kind === 'skirt' ? null : bone.quaternion.clone(),
      direction: new T.Vector3(), velocity: new T.Vector3(), rest: new T.Vector3(),
    }
  }
  const result: NonNullable<ReturnType<typeof create>>[] = []
  model.traverse(bone => {
    const joint = create(bone)
    if (joint) result.push(joint)
  })
  return result
}

export function secondaryMotion(model: T.Object3D, rig: Rig, vrm?: VRM) {
  const joints = links(model, rig, vrm)
  const capsules = bodyVolumes(rig)
  const target = new T.Vector3(), residual = new T.Vector3(), normal = new T.Vector3(), outward = new T.Vector3(), up = new T.Vector3(0, 1, 0)
  const root = new T.Vector3(), travel = new T.Vector3(), previous = new T.Vector3()
  const origin = new T.Vector3(), tail = new T.Vector3(), inverse = new T.Matrix4()
  const turn = new T.Quaternion(), lastTurn = new T.Quaternion(), correction = new T.Quaternion()
  let ready = false, flare = 0

  // WHY: Hair roots can be intentionally embedded in the scalp. Only resist additional penetration.
  model.updateWorldMatrix(true, true)
  const bindScale = Math.max(.0001, normal.setFromMatrixScale(model.matrixWorld).y)
  for (const capsule of capsules) capsule.update(bindScale)
  const head = capsules.find(part => part.name === 'head')
  for (const j of joints) {
    if (j.kind !== 'hair') continue
    tail.copy(j.tip).applyMatrix4(j.bone.matrixWorld)
    if (head) j.scalp = head.line.closestPointToPoint(tail, true, normal).distanceTo(tail) / bindScale
    for (const contact of j.colliders) {
      const { collider } = contact
      const d = collider.shape.calculateCollision(collider.colliderMatrix, tail, j.radius * bindScale, normal)
      contact.inset = Math.max(0, -d / bindScale)
    }
  }

  function reset() {
    ready = false
    for (const j of joints) {
      j.velocity.setScalar(0)
      j.bone.quaternion.copy(j.drive)
      j.bone.updateMatrix()
    }
    model.updateWorldMatrix(true, true)
    vrm?.springBoneManager?.reset()
  }

  function update(delta: number) {
    const dt = Number.isFinite(delta) ? T.MathUtils.clamp(delta, 0, .08) : 0
    for (const j of joints) {
      // WHY: Native skirts get a seated offset after simulation. Never feed that offset back as a new rest pose.
      if (j.output && !j.bone.quaternion.equals(j.output)) j.drive.copy(j.bone.quaternion)
      j.bone.quaternion.copy(j.drive)
      j.bone.updateMatrix()
    }
    model.updateWorldMatrix(true, true)
    vrm?.update(dt)
    if (!joints.length) return
    const scale = Math.max(.0001, normal.setFromMatrixScale(model.matrixWorld).y)
    for (const capsule of capsules) capsule.update(scale)
    model.matrixWorld.decompose(origin, turn, normal)
    travel.subVectors(origin, root)
    const teleport = !ready || dt <= 0 || travel.lengthSq() >= .36 * scale * scale
    if (!teleport) travel.multiplyScalar(1 / (dt * scale)).clampLength(0, 7)
    else travel.setScalar(0)
    const spin = !teleport ? 2 * Math.acos(T.MathUtils.clamp(Math.abs(lastTurn.dot(turn)), 0, 1)) / dt : 0
    const nextFlare = !teleport ? Math.min(.58, spin * .09 + Math.hypot(travel.x, travel.z) * .048 + Math.max(0, -travel.y) * .085) : 0
    flare = teleport ? 0 : T.MathUtils.damp(flare, nextFlare, 11, dt)
    const brake = travel.distanceToSquared(previous) > 5 || Math.abs(lastTurn.dot(turn)) < .91
    root.copy(origin)
    previous.copy(travel)
    lastTurn.copy(turn)
    // WHY: Sample the animated pose before moving any parents, so lag does not multiply down long braids.
    for (const j of joints) {
      j.rest.copy(j.axis).transformDirection(j.bone.matrixWorld)
      origin.setFromMatrixPosition(j.bone.matrixWorld).sub(root)
      j.localSpeed.subVectors(origin, j.anchor).multiplyScalar(ready && dt > 0 ? 1 / (dt * scale) : 0).clampLength(0, 3)
      j.anchor.copy(origin)
    }
    for (const j of joints) {
      const { bone, direction, velocity, rest } = j
      bone.updateWorldMatrix(false, false)
      origin.setFromMatrixPosition(bone.matrixWorld)
      const length = tail.copy(j.tip).applyMatrix4(bone.matrixWorld).distanceTo(origin)
      if (length < 1e-6) continue
      const omega = j.stiffness * 60, damping = j.drag * 100
      target.copy(rest).addScaledVector(j.force, scale / (omega * omega * length))
        .addScaledVector(travel, -j.wind).addScaledVector(j.localSpeed, -.65 * j.wind)
      if (flare > .005 && (j.kind === 'skirt' || j.kind === 'ribbon' || j.kind === 'sleeve')) {
        outward.set(j.anchor.x, 0, j.anchor.z)
        if (outward.lengthSq() > 1e-6) {
          const boost = j.kind === 'ribbon' ? flare * 1.18 : j.kind === 'skirt' ? flare * .98 : flare * .65
          target.addScaledVector(outward.normalize(), boost).addScaledVector(up, boost * .26)
        }
      }
      target.normalize()
      // A discontinuous facing change must not sweep a world-space strand through the legs.
      if (!ready || spin * dt > Math.PI / 2) {
        direction.copy(rest)
        velocity.setScalar(0)
      }
      if (brake) velocity.multiplyScalar(.22)
      // WHY: Exact damped oscillator response keeps the 60 Hz half-response at 4–5 frames under variable dt.
      const frequency = Math.sqrt(omega * omega - damping * damping), decay = Math.exp(-damping * dt)
      const s = decay * (frequency === 0 ? dt : Math.sin(frequency * dt) / frequency)
      const c = decay * Math.cos(frequency * dt)
      residual.subVectors(direction, target)
      direction.copy(target).addScaledVector(residual, c + damping * s).addScaledVector(velocity, s)
      velocity.multiplyScalar(c - damping * s).addScaledVector(residual, -omega * omega * s)
      direction.sub(rest).clampLength(0, j.swing).add(rest).normalize()
      tail.copy(origin).addScaledVector(direction, length)
      const width = j.kind === 'ribbon' ? .035 : j.kind === 'hair' ? .018 : 0
      const padding = Math.max(width, Math.min(.013, j.radius)) * scale
      for (const { collider, inset } of j.colliders) {
        const d = collider.shape.calculateCollision(collider.colliderMatrix, tail, j.radius * scale, normal) + inset * scale
        if (d < 0) tail.addScaledVector(normal, -d)
      }
      for (let pass = 0; pass < 3; pass++) {
        let hit = false
        for (const part of capsules) {
          part.line.closestPointToPoint(tail, true, normal)
          normal.subVectors(tail, normal)
          const radius = part === head ? Math.min(part.radius + padding, j.scalp * scale) : part.radius + padding
          const dist = normal.length()
          if (dist >= radius || dist < 1e-7) continue
          tail.addScaledVector(normal, radius / dist - 1)
          hit = true
        }
        direction.subVectors(tail, origin).normalize()
        tail.copy(origin).addScaledVector(direction, length)
        if (!hit) break
      }
      // WHY: Avoid turning short, embedded scalp roots inside out on contact.
      if (j.kind === 'hair' && j.scalp < .105)
        direction.sub(rest).clampLength(0, j.swing * 1.4).add(rest).normalize()
      normal.copy(direction).transformDirection(inverse.copy(bone.matrixWorld).invert())
      bone.quaternion.multiply(correction.setFromUnitVectors(j.axis, normal))
      j.output?.copy(bone.quaternion)
      bone.updateMatrix()
      bone.updateWorldMatrix(false, false)
    }
    ready = true
  }
  return { joints, capsules, update, reset }
}
