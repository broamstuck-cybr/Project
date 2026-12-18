import { leafAtlas, sprays } from './sprays.ts'
import { blossomLayer } from './blossoms.ts'
import { T, green, scene, materials } from './kit.ts'

// WHY: Retain coarse off-camera branches for the shadow map.
export function foliageLOD() {
  const entries: { matrix: T.Matrix4; color: T.Color; previewColor?: T.Color; radius: number; center: T.Vector3; detail: number }[] =
    []
  const originals: T.InstancedMesh[] = []
  scene.traverse((node) => {
    if (
      !(node instanceof T.InstancedMesh) ||
      node.userData.kind !== green ||
      node.parent?.name === 'sea stacks'
    )
      return
    originals.push(node)
    for (let i = 0; i < node.count; i++) {
      const matrix = new T.Matrix4(),
        color = new T.Color()
      node.getMatrixAt(i, matrix)
      node.getColorAt(i, color)
      const previewHex: number | undefined = node.userData.previewColors?.[i]
      entries.push({
        matrix,
        color,
        previewColor: previewHex === undefined ? undefined : new T.Color(previewHex),
        radius: matrix.getMaxScaleOnAxis(),
        center: new T.Vector3().setFromMatrixPosition(matrix),
        detail: 0,
      })
    }
  })
  if (!originals.length) return () => {}
  originals.forEach((o) => {
    o.removeFromParent()
    o.dispose()
  })
  const flowers=blossomLayer(entries)
  const base = materials[green]!
  const canopy = base.clone()
  canopy.map = leafAtlas()
  canopy.alphaTest = .34
  canopy.roughness = .73
  canopy.defines = {...base.defines}
  canopy.onBeforeCompile = base.onBeforeCompile
  canopy.customProgramCacheKey = () => base.customProgramCacheKey() + 'sprays'
  const batches = [sprays(5), sprays(12), sprays(9,true)].map((g,i) => {
    const o = new T.InstancedMesh(g, canopy, entries.length)
    o.name = 'Foliage LOD ' + i
    o.setColorAt(0, new T.Color())
    o.frustumCulled = false
    o.castShadow = o.receiveShadow = true
    o.instanceMatrix.setUsage(T.DynamicDrawUsage)
    o.instanceColor!.setUsage(T.DynamicDrawUsage)
    scene.add(o)
    return o
  })
  const frustum = new T.Frustum(),
    mat = new T.Matrix4(),
    sphere = new T.Sphere()
  const previousClip = new T.Matrix4()
  let previousHeight = -1, previousReflection = false
  return (camera: T.PerspectiveCamera, height: number, reflected: boolean) => {
    camera.updateMatrixWorld()
    mat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    // Positions are stationary; wind is applied independently by the vertex shader.
    if (height === previousHeight && reflected === previousReflection && previousClip.equals(mat)) return
    flowers(camera.position)
    previousClip.copy(mat)
    previousHeight = height
    previousReflection = reflected
    frustum.setFromProjectionMatrix(mat)
    const scale = height * 0.5 * camera.projectionMatrix.elements[5]
    for (const b of batches) b.count = 0
    for (const e of entries) {
      sphere.center.copy(e.center)
      sphere.radius = e.radius * 1.24 + 0.19
      const direct = frustum.intersectsSphere(sphere)
      sphere.center.y = 0.036 - e.center.y
      const mirror = reflected && frustum.intersectsSphere(sphere)
      const dist = Math.max(1, e.center.distanceTo(camera.position))
      if (!direct && !mirror && dist > 36) continue
      const radius = ((direct ? 1 : mirror ? 0.55 : 0) * scale * e.radius) / dist
      // Hysteresis prevents flicker around a threshold during a slow orbit.
      e.detail = radius > (e.detail ? 6 : 8) ? 1 : 0
      const planter = e.detail && e.radius<.28 && e.center.y<1.38
      const mesh = batches[planter ? 2 : e.detail]!
      mesh.setMatrixAt(mesh.count, e.matrix)
      mesh.setColorAt(mesh.count++, e.previewColor ?? e.color)
    }
    for (const b of batches) {
      b.visible = b.count > 0
      if (!b.count) continue
      for (const attr of [b.instanceMatrix, b.instanceColor!]) {
        attr.clearUpdateRanges()
        attr.addUpdateRange(0, b.count * attr.itemSize)
        attr.needsUpdate = true
      }
    }
  }
}
