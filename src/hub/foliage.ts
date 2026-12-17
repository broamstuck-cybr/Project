import { slenderAutumnTuft } from './autumn-leaves.ts'
import { blossomLayer } from './blossoms.ts'
import { T, green, scene, materials } from './kit.ts'

// Group all stationary canopies by projected size. The bake always sees every folded leaf.
// A shadow-casting tree just beyond the edge still needs its coarse crown.
export function foliageLOD() {
  const entries: { matrix: T.Matrix4; color: T.Color; previewColor?: T.Color; radius: number; center: T.Vector3; detail: number }[] =
    []
  let high: T.BufferGeometry | undefined
  const originals: T.InstancedMesh[] = []
  scene.traverse((node) => {
    if (
      !(node instanceof T.InstancedMesh) ||
      node.userData.kind !== green ||
      node.parent?.name === 'sea stacks'
    )
      return
    high = node.geometry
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
  if (!high) return () => {}
  originals.forEach((o) => {
    o.removeFromParent()
    o.dispose()
  })
  const flowers=blossomLayer(entries)
  const coarse = new T.OctahedronGeometry(0.89)
  const mid = new T.IcosahedronGeometry(0.83)
  for (const g of [coarse, mid]) {
    const p = g.getAttribute('position'),
      n = g.getAttribute('normal')
    const rgb = []
    for (let i = 0; i < p.count; i++) {
      const v = new T.Vector3().fromBufferAttribute(p, i).normalize()
      n.setXYZ(i, v.x, v.y, v.z)
      const light = 0.77 + 0.18 * v.y
      rgb.push(light, light, light)
    }
    g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    g.setAttribute('uv1', new T.Float32BufferAttribute(new Float32Array(p.count * 2).fill(-1), 2))
  }
  const fine = new URLSearchParams(globalThis.location?.search).get('autumnLeafMesh') === 'slender'
  const autumnPigments=new Set([0xffb241,0xe66b39,0xff9837])
  const batches = (fine ? [coarse, mid, high, slenderAutumnTuft()] : [coarse, mid, high]).map((g, i) => {
    const o = new T.InstancedMesh(g, materials[green]!, entries.length)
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
      e.detail = radius > (e.detail === 2 ? 8 : 10) ? 2 : radius > (e.detail > 0 ? 3 : 4) ? 1 : 0
      const fineCrown = fine && e.detail===2 && autumnPigments.has(e.color.getHex())
      const mesh = batches[fineCrown ? 3 : e.detail]!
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
