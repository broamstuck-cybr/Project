import RAPIER from '@dimforge/rapier3d-compat'
import { T, paths } from './kit.ts'

// Broad phase for the camera arm. These are the same oriented extents used by walking.
export async function cameraArm() {
  await RAPIER.init()
  const world = new RAPIER.World({ x: 0, y: 0, z: 0 })
  for (const { w, d, block, inv, rise } of paths) {
    const basis = inv.clone().invert()
    const q = new T.Quaternion().setFromRotationMatrix(basis)
    const centre = new T.Vector3(0, block ? block / 2 : -0.13, 0).applyMatrix4(basis)
    if (rise) q.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.atan2(rise, d)))
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(w / 2, (block || 0.22) / 2, Math.hypot(d, rise) / 2)
        .setRotation(q)
        .setTranslation(centre.x, centre.y, centre.z),
    )
  }
  world.step()
  const pad = new RAPIER.Ball(0.14)
  return (origin: T.Vector3, desired: T.Vector3) => {
    const direction = desired.clone().sub(origin)
    const distance = direction.length()
    if (distance < 0.25) return
    direction.normalize()
    const hit = world.castShape(origin, { x: 0, y: 0, z: 0, w: 1 }, direction, pad, 0.02, distance, false)
    if (hit && hit.time_of_impact > 0.15)
      desired.copy(origin).addScaledVector(direction, Math.max(0.29, hit.time_of_impact - 0.07))
  }
}
