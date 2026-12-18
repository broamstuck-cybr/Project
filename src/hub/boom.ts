import RAPIER from '@dimforge/rapier3d-compat'
import { T, paths, plan } from './kit.ts'

// Overhead roofs, café upper floor slab, parasols, conservatory roof and pavilion eaves
// so the camera arm pulls forward smoothly instead of slicing inside canopies or roofs.
const canopyVolumes: Array<[keyof typeof plan, [number, number, number], [number, number, number]]> = [
  ['cafe', [-1.95, 3.26, 0], [10.5, 0.48, 7.6]],
  ['cafe', [-1.92, 6.92, 0], [12.0, 0.4, 8.4]],
  ['cafe', [-5.1, 5.82, 1.56], [2.75, 0.42, 2.75]],
  ['cafe', [-2.06, 5.82, 1.56], [2.75, 0.42, 2.75]],
  ['cafe', [1.08, 5.82, 1.56], [2.75, 0.42, 2.75]],
  ['garden', [0, 4.72, 0.5], [10.8, 0.45, 5.6]],
  ['forge', [0, 4.35, 0], [10.8, 2.2, 5.2]],
  ['pavilion', [0, 6.02, 0], [16.8, 0.4, 8.7]],
  ['pavilion', [0, 10.86, -0.33], [17.0, 0.5, 8.9]],
]

// Broad phase for the camera arm. These include both walkable/blocking paths and overhead roofs.
export async function cameraArm() {
  await RAPIER.init()
  const world = new RAPIER.World({ x: 0, y: 0, z: 0 })
  const decks = new Map<number, (typeof paths)[number]>()
  for (const path of paths) {
    const { w, d, block, inv, rise } = path
    const basis = inv.clone().invert()
    const q = new T.Quaternion().setFromRotationMatrix(basis)
    const centre = new T.Vector3(0, block ? block / 2 : -0.13, 0).applyMatrix4(basis)
    if (rise) q.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.atan2(rise, d)))
    const slab = world.createCollider(
      RAPIER.ColliderDesc.cuboid(w / 2, (block || 0.22) / 2, Math.hypot(d, rise) / 2)
        .setRotation(q)
        .setTranslation(centre.x, centre.y, centre.z),
    )
    if (!block) decks.set(slab.handle,path)
  }
  const qSite = new T.Quaternion()
  const euler = new T.Euler()
  const pos = new T.Vector3()
  for (const [siteId, localPos, size] of canopyVolumes) {
    const site = plan[siteId] as { x: number; z: number; yaw?: number }
    const yaw = site.yaw || 0
    qSite.setFromEuler(euler.set(0, yaw, 0))
    pos.set(localPos[0], localPos[1], localPos[2]).applyQuaternion(qSite).add(new T.Vector3(site.x, 0, site.z))
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(size[0] / 2, size[1] / 2, size[2] / 2)
        .setRotation(qSite)
        .setTranslation(pos.x, pos.y, pos.z),
    )
  }
  world.step()
  const pad = new RAPIER.Ball(0.22)
  const ray = new RAPIER.Ray({x:0,y:0,z:0}, {x:0,y:-1,z:0})
  const walkable = (collider: RAPIER.Collider) => decks.has(collider.handle)
  const footHeight = (x:number,y:number,z:number) => {
    Object.assign(ray.origin,{x,y:y+.45,z})
    const hit = world.castRay(ray,.94,false,undefined,undefined,undefined,undefined,walkable)
    if(!hit)return null
    const {inv,rise,d}=decks.get(hit.collider.handle)!
    pos.set(x,y,z).applyMatrix4(inv)
    if(!rise)return y-pos.y
    // WHY: Rapier uses a continuous camera ramp. Shoes need the top of the rendered travertine tread.
    const steps = Math.ceil(Math.abs(rise)/.18)
    const u = T.MathUtils.clamp(.5-pos.z/d,0,1)
    return y-pos.y+rise*(Math.ceil(u*steps)/steps-.5)
  }
  const constrain = (origin: T.Vector3, desired: T.Vector3) => {
    const direction = desired.clone().sub(origin)
    const distance = direction.length()
    if (distance < 0.25) return
    direction.normalize()
    const hit = world.castShape(origin, { x: 0, y: 0, z: 0, w: 1 }, direction, pad, 0.02, distance, false)
    if (hit && hit.time_of_impact > 0.15)
      desired.copy(origin).addScaledVector(direction, Math.max(0.42, hit.time_of_impact - 0.14))
  }
  return Object.assign(constrain,{footHeight})
}
