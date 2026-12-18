import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import gallery from '../hub/kit/Astrolabe.glb?url'
import { tuneHeroMaterial } from './heroLoader.ts'

export async function astrolabe(connect: (m: T.MeshStandardMaterial, k: number) => void) {
  const { scene } = await new GLTFLoader().loadAsync(gallery)
  const spear = scene.getObjectByName('Astrolabe')
  if (!spear) throw Error('Missing Astrolabe grip')
  spear.removeFromParent()
  spear.position.setScalar(0)
  const item = new T.Group()
  item.name = 'Astrolabe'
  item.add(spear)
  const surfaces = new Set<T.MeshStandardMaterial>()
  spear.traverse((node) => {
    if (!(node instanceof T.Mesh)) return
    node.castShadow = node.receiveShadow = true
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) surfaces.add(material)
  })
  scene.traverse((node) => {
    if (!(node instanceof T.Mesh)) return
    node.geometry.dispose()
    for (const material of Array.isArray(node.material) ? node.material : [node.material])
      if (!surfaces.has(material)) material.dispose()
  })
  for (const material of surfaces) tuneHeroMaterial(material, connect, true)
  return item
}

// WHY: A sword take leaves the lower end of a two-metre staff inside the hip.
// Keep the grip pivot fixed and bias the long axis along the free side of the body.
export function spearBalance(item: T.Group, socket: T.Object3D, model: T.Object3D, hips: T.Object3D) {
  // Use sparse points on the actual skinned panels. Their free edges extend
  // well beyond the spring chains when the skirt fans out.
  const panels: T.SkinnedMesh[] = []
  const obstacles: { centre: T.Vector3; radius: number; update: () => void }[] = []
  function obstacle(node: T.Object3D, radius: number) {
    const centre = new T.Vector3()
    obstacles.push({ centre, radius, update: () => centre.setFromMatrixPosition(node.matrixWorld) })
  }
  obstacle(hips, 0.19)
  model.traverse((node) => {
    if (node instanceof T.Bone && /UpperChest$/.test(node.name)) obstacle(node, 0.16)
    if (!(node instanceof T.SkinnedMesh) || Array.isArray(node.material)) return
    if (!['cloth', 'satin'].includes(node.material.userData.sanctuarySurface)) return
    panels.push(node)
    const points: T.Vector3[] = []
    const position = node.geometry.getAttribute('position')
    for (let i = 0; i < position.count && points.length < 160; i++) {
      const p = new T.Vector3().fromBufferAttribute(position, i)
      if (points.some((other) => other.distanceToSquared(p) < 0.0025)) continue
      points.push(p)
      const centre = new T.Vector3()
      obstacles.push({
        centre,
        radius: 0.075,
        update: () => node.getVertexPosition(i, centre).applyMatrix4(node.matrixWorld),
      })
    }
  })
  const grip = new T.Vector3()
  const swing = new T.Quaternion(),
    direction = new T.Vector3()

  const shaft = new T.Vector3(),
    tangent = new T.Vector3(),
    normal = new T.Vector3()
  const joint = new T.Quaternion(),
    pose = new T.Quaternion(),
    goal = new T.Quaternion(),
    basis = new T.Matrix4()
  function clears(axis: T.Vector3) {
    for (const { centre, radius } of obstacles) {
      const along = T.MathUtils.clamp(centre.dot(axis), -0.956, 1.16)
      const d2 = centre.lengthSq()
      // A sphere containing the grip cannot be cleared by rotation alone.
      const separation = d2 + along * (along - 2 * centre.dot(axis))
      if (separation < Math.min(radius * radius, 0.85 * d2)) return false
    }
    return true
  }
  let ready = false
  return (dt: number, stride: number, guard: number, phase: number, slot: number) => {
    const t = phase < 0 ? 0 : phase
    const effort = T.MathUtils.smoothstep(t, 0, 0.29) * (1 - T.MathUtils.smoothstep(t, 0.59, 1))
    const angle = T.MathUtils.smoothstep(t, 0.18, 0.62)
    const heading = (slot === 2 ? -1 : 1) * 1.31 * (2 * angle - 1)
    const slope = slot === 3 ? 0.84 - 1.68 * angle : 0.69 - angle * (slot === 4 ? 0.69 : 1.06)
    const pitch = effort * slope + (1 - effort) * (0.71 + 0.19 * guard - 0.38 * stride)
    const yaw = effort * heading - (1 - effort) * (0.04 - 0.48 * stride + 0.23 * guard)
    shaft.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
    tangent.set(Math.cos(yaw), 0, -Math.sin(yaw))
    normal.crossVectors(tangent, shaft)
    goal.setFromRotationMatrix(basis.makeBasis(tangent, shaft, normal))
    if (!ready) pose.copy(goal)
    else pose.slerp(goal, 1 - Math.exp(-(effort > 0 ? 48 : 17) * dt))
    ready = true
    socket.getWorldQuaternion(joint).invert()
    goal.multiplyQuaternions(model.getWorldQuaternion(swing), pose)
    // Rotate the shaft onto the tangent of the moving hem. Keep this correction
    // outside the smoothed pose so the weapon can disengage without hysteresis.
    socket.getWorldPosition(grip)
    shaft.set(0, 1, 0).applyQuaternion(goal)
    // SkinnedMesh refreshes its inverse bind in updateMatrixWorld only.
    // The renderer has not yet run after this frame’s root translation and turn.
    for (const panel of panels) panel.updateMatrixWorld(true)
    for (const obstacle of obstacles) {
      obstacle.update()
      obstacle.centre.sub(grip)
    }
    if (!clears(shaft)) {
      // Overlapping folds can trap an iterative contact solver between two
      // opposing normals. Search outward from the authored axis instead.
      tangent.set(1, 0, 0).applyQuaternion(goal)
      normal.set(0, 0, 1).applyQuaternion(goal)
      search: for (let ring = 1; ring <= 24; ring++) {
        const angle = ring * 0.065
        const spread = Math.sin(angle)
        for (let i = 0; i < 16; i++) {
          const theta = (i * Math.PI) / 8
          direction
            .copy(shaft)
            .multiplyScalar(Math.cos(angle))
            .addScaledVector(tangent, spread * Math.cos(theta))
            .addScaledVector(normal, spread * Math.sin(theta))
          if (!clears(direction)) continue
          goal.premultiply(swing.setFromUnitVectors(shaft, direction))
          break search
        }
      }
    }
    item.quaternion.multiplyQuaternions(joint, goal)
  }
}
