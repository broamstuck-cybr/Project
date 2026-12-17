import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { T } from './kit.ts'

// Blender exports a primitive per colour. With these two wardrobe rigs, ~35 primitives
// means up to 105 passes through primary, planar reflection and sun-shadow rendering.
// Preserve the exact linear albedo on the vertices; never fuse distinct PBR responses,
// bind spaces, textures, morph targets or rune emission.
export function batchCostume(root: T.Object3D) {
  const groups = new Map<string, T.SkinnedMesh[]>()
  root.traverse(node => {
    if (!(node instanceof T.SkinnedMesh) || !node.parent || !node.skeleton || node.children.length) return
    const m = node.material
    const g = node.geometry
    if (!(m instanceof T.MeshStandardMaterial) || m.type !== 'MeshStandardMaterial' || m.name === 'Rune' ||
        m.transparent || m.opacity !== 1 || m.alphaTest || m.vertexColors || m.emissive.getHex() ||
        m.wireframe || Object.values(m).some(t => t instanceof T.Texture) ||
        !g.index || g.hasAttribute('color') || Object.keys(g.morphAttributes).length) return
    const key = [
      node.parent.uuid, node.skeleton.uuid, node.bindMode, node.matrix.elements, node.bindMatrix.elements,
      m.roughness, m.metalness, m.side, m.flatShading, Object.keys(g.attributes).sort(),
    ].join('|')
    const list = groups.get(key) ?? []
    list.push(node)
    groups.set(key, list)
  })
  for (const parts of groups.values()) {
    if (parts.length === 1) continue
    const first = parts[0]!
    const geometries = parts.map(part => {
      const g = part.geometry.clone()
      const c = (part.material as T.MeshStandardMaterial).color
      const colors = new Float32Array(g.getAttribute('position').count * 3)
      for (let j = 0; j < colors.length; j += 3) c.toArray(colors, j)
      g.setAttribute('color', new T.BufferAttribute(colors, 3))
      return g
    })
    const merged = mergeGeometries(geometries, false)
    geometries.forEach(g => g.dispose())
    if (!merged) continue
    const material = (first.material as T.MeshStandardMaterial).clone()
    material.color.setRGB(1, 1, 1)
    material.vertexColors = true
    first.geometry = merged
    first.material = material
    for (const extra of parts.slice(1)) extra.removeFromParent()
  }
}
