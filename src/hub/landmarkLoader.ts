import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { plan, scene } from './kit.ts'
import { siteFrame, sites, socketPosition, type Site } from './landmarkLayout.ts'
import { isModelKey, validateModelBytes } from './modelPolicy.ts'

const MiB = 1024 * 1024
const byteLimit = 16 * MiB
const triangleLimit = 100_000
const drawLimit = 24
const sceneBudget = { draws: 96, triangles: 450_000, pixels: 32 * MiB }
const anchorTolerance = 0.15
const validExtensions = new Set([
  'KHR_texture_transform', 'KHR_materials_emissive_strength', 'KHR_materials_ior',
  'KHR_materials_specular', 'KHR_materials_clearcoat',
])
type NodeDef = { children?: number[]; mesh?: number; name?: string }
type BufferView = { byteLength: number; byteOffset?: number; buffer: number }
type ImageDef = { bufferView: number; mimeType: string }
type Primitive = { attributes: { POSITION?: number }; indices?: number; mode?: number; targets?: unknown[] }
type StaticDocument = {
  extensionsUsed?: string[]
  extensionsRequired?: string[]
  cameras?: unknown[]
  skins?: unknown[]
  animations?: unknown[]
  scenes?: { nodes?: number[] }[]
  nodes?: NodeDef[]
  meshes?: { primitives: Primitive[] }[]
  accessors?: { count: number }[]
  bufferViews?: BufferView[]
  images?: ImageDef[]
}

const slots = new Set<Site>()
type Status = {
  id: string; site: Site; height: number
  status: 'absent' | 'loaded' | 'rejected'
  sockets: string[]
  reason?: string
}
type Options = {
  headless?: boolean
  checkImage?: (encoded: Uint8Array) => Promise<void>
}

class LandmarkIssue extends Error {}
function fail(reason: string): never { throw new LandmarkIssue(reason) }

function imageDimensions(bytes: DataView, type: string): [number, number] {
  const read = (i: number) => bytes.getUint8(i)
  const code = (i: number) => bytes.getUint32(i)
  if (type === 'image/png' && bytes.byteLength >= 24 && code(0) === 0x89504e47 &&
      code(4) === 0x0d0a1a0a && code(12) === 0x49484452)
    return [code(16), code(20)]
  if (type === 'image/jpeg' && bytes.byteLength > 4 && bytes.getUint16(0) === 0xffd8) {
    let i = 2
    while (i + 4 <= bytes.byteLength) {
      if (read(i++) !== 0xff) break
      while (i < bytes.byteLength && read(i) === 0xff) i++
      if (i + 3 > bytes.byteLength) break
      const kind = read(i++), length = bytes.getUint16(i)
      if (kind === 0xda || kind === 0xd9 || length < 2 || i + length > bytes.byteLength) break
      if (kind >= 0xc0 && kind <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(kind) && length >= 7)
        return [bytes.getUint16(i + 5), bytes.getUint16(i + 3)]
      i += length
    }
  }
  if (type === 'image/webp' && bytes.byteLength >= 30 && code(0) === 0x52494646 && code(8) === 0x57454250) {
    const kind = code(12)
    if (kind === 0x56503858 && !(read(20) & 2)) { // Extended WebP, no animation.
      const size = (i: number) => read(i) | read(i + 1) << 8 | read(i + 2) << 16
      return [size(24) + 1, size(27) + 1]
    }
    if (kind === 0x5650384c && read(20) === 0x2f) { // Lossless WebP.
      const packed = bytes.getUint32(21, true)
      return [(packed & 0x3fff) + 1, (packed >>> 14 & 0x3fff) + 1]
    }
    if (kind === 0x56503820 && read(23) === 0x9d && read(24) === 0x01 && read(25) === 0x2a)
      return [bytes.getUint16(26, true) & 0x3fff, bytes.getUint16(28, true) & 0x3fff]
  }
  return fail('invalid embedded landmark image')
}

/** Strict static subset. Bound parser work before decoding anything; art may embed
 * images, but it cannot reach the network, add a camera/light or animate a collider. */
export function validateLandmark(bytes: ArrayBuffer) {
  if (bytes.byteLength > byteLimit) fail('landmark exceeds 16 MiB')
  try { validateModelBytes(bytes) } catch { fail('invalid GLB2 or non-embedded resource') }
  const length = new DataView(bytes).getUint32(12, true)
  if (length > MiB) fail('landmark JSON exceeds 1 MiB')
  const json: StaticDocument = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, length)))
  if ([...(json.extensionsUsed ?? []), ...(json.extensionsRequired ?? [])].some(x => !validExtensions.has(x)))
    fail('unsupported glTF extension')
  if (json.cameras?.length || json.skins?.length || json.animations?.length || json.scenes?.length !== 1)
    fail('expected one static scene, without cameras, rig or animations')
  const { nodes = [], meshes = [], accessors = [], bufferViews = [], scenes = [] } = json
  if (!nodes.length || nodes.length > 160 || !meshes.length || meshes.length > drawLimit ||
      accessors.length > 192 || bufferViews.length > 192 ||
      json.images && json.images.length > 12 ||
      accessors.some(a => !Number.isInteger(a.count) || a.count! < 1 || a.count! > triangleLimit * 3))
    fail('landmark scene exceeds structural budget')
  let pixels = 0
  const embedded = []
  for (const image of json.images ?? []) {
    const v = bufferViews[image.bufferView]
    const start = v?.byteOffset ?? 0
    const binaryStart = length + 28
    if (!v || v.buffer !== 0 || !Number.isSafeInteger(start) || start < 0 ||
        !Number.isSafeInteger(v.byteLength) || v.byteLength < 1 || binaryStart + start + v.byteLength > bytes.byteLength)
      return fail('invalid landmark image buffer')
    const [w, h] = imageDimensions(new DataView(bytes, binaryStart + start, v.byteLength), image.mimeType)
    pixels += w * h
    if (w < 1 || h < 1 || w > 4096 || h > 4096 || pixels > 24 * 1024 * 1024)
      fail('landmark texture exceeds 4K or aggregate 24 megapixels')
    embedded.push(new Uint8Array(bytes, binaryStart + start, v.byteLength))
  }
  let draws = 0, triangles = 0, vertices = 0
  const seen = new Set<number>()
  const names = new Set<string>()
  function walk(i: number) {
    const node = nodes[i]
    if (!Number.isInteger(i) || !node || seen.has(i)) fail('non-tree landmark scene')
    seen.add(i)
    if (node.name && (node.name === 'SiteBase' || node.name.startsWith('Socket_'))) {
      if (node.mesh !== undefined || node.children?.length || names.has(node.name))
        fail('use unique, childless Empty nodes for markers')
      names.add(node.name)
    }
    if (node.mesh !== undefined) {
      const mesh = meshes[node.mesh]
      if (!Array.isArray(mesh?.primitives) || !mesh.primitives.length) fail('invalid mesh')
      for (const p of mesh.primitives) {
        if ((p.mode ?? 4) !== 4 || p.targets?.length) fail('use static triangle lists')
        const count = accessors[p.attributes.POSITION!]?.count ?? 0
        const drawn = p.indices === undefined ? count : accessors[p.indices]?.count ?? 0
        if (!count || !drawn || drawn % 3) fail('invalid triangle accessor')
        draws++
        vertices += count
        triangles += drawn / 3
        if (draws > drawLimit || triangles > triangleLimit || vertices > triangleLimit * 3)
          fail('over 24 draw calls or 100k triangles for this landmark')
      }
    }
    for (const child of node.children ?? []) walk(child)
  }
  for (const root of scenes[0]?.nodes ?? []) walk(root)
  if (seen.size !== nodes.length || !draws) fail('no usable geometry or unattached nodes')
  return { embedded, draws, triangles, pixels }
}

function place(model: T.Group, id: Site) {
  const wrap = new T.Group()
  const shape = new T.Group()
  wrap.name = 'Drop-in ' + plan[id].asset
  wrap.userData.site = id
  const standard = new Set<T.MeshStandardMaterial>()
  let visible = 0
  model.traverse(node => {
    if (!(node instanceof T.Mesh)) return
    if (node instanceof T.SkinnedMesh || node instanceof T.InstancedMesh)
      fail('expected an ordinary static Mesh')
    const p = node.geometry.getAttribute('position')
    if (!p || p.itemSize !== 3) fail('missing vertex positions')
    for (let i = 0; i < p.count; i++)
      if (!Number.isFinite(p.getX(i)) || !Number.isFinite(p.getY(i)) || !Number.isFinite(p.getZ(i)))
        fail('non-finite position')
    const index = node.geometry.index
    if (index)
      for (let i = 0; i < index.count; i++)
        if (index.getX(i) >= p.count) fail('out-of-range triangle index')
    if (!node.geometry.hasAttribute('normal')) node.geometry.computeVertexNormals()
    node.castShadow = node.receiveShadow = true
    node.userData.landmarkDrop = id
    visible++
    for (const m of Array.isArray(node.material) ? node.material : [node.material]) {
      if (!(m instanceof T.MeshStandardMaterial)) fail('use opaque, cutout or blended PBR materials')
      standard.add(m)
    }
  })
  model.updateMatrixWorld(true)
  const bounds = new T.Box3().setFromObject(model, true)
  const size = bounds.getSize(new T.Vector3())
  const base = bounds.getCenter(new T.Vector3()).setY(bounds.min.y)
  const origin = model.getObjectByName('SiteBase')
  if (origin) origin.getWorldPosition(base)
  if (!visible || bounds.isEmpty() || ![...size, ...bounds.min, ...bounds.max, ...base].every(Number.isFinite) ||
      base.y < bounds.min.y - 1e-5 || size.x < .001 || size.z < .001 || bounds.max.y - base.y < .001)
    fail('degenerate bounds or invalid SiteBase')
  const scale = plan[id].height / (bounds.max.y - base.y)
  const pad = anchorTolerance / scale
  if (scale > 1_000 || scale < .001 || Math.max(size.x, size.z) * scale > 4 * plan[id].height ||
      (base.y - bounds.min.y) * scale > plan[id].height ||
      base.x < bounds.min.x - pad || base.x > bounds.max.x + pad ||
      base.z < bounds.min.z - pad || base.z > bounds.max.z + pad)
    fail('implausible normalized dimensions')
  shape.scale.setScalar(scale)
  shape.position.copy(base).multiplyScalar(-scale)
  shape.add(model)
  siteFrame(id).decompose(wrap.position, wrap.quaternion, wrap.scale)
  wrap.add(shape)
  wrap.updateMatrixWorld(true)
  const anchors = new Map<string, T.Vector3>()
  const world = new T.Vector3()
  // GLB markers attach local art to the site, not the game to an arbitrary position.
  // Compare every provided marker to its blueprint; absence uses that position exactly.
  model.traverse(node => {
    if (!node.name.startsWith('Socket_')) return
    const key = node.name.slice('Socket_'.length)
    if (!Object.hasOwn(plan[id].sockets, key)) fail('unknown landmark socket')
    const authored = node.getWorldPosition(new T.Vector3())
    if (!authored.toArray().every(Number.isFinite) ||
        world.fromArray(socketPosition(id, key)).distanceTo(authored) > anchorTolerance)
      fail('landmark socket displaced over 0.15 m')
    anchors.set(key, authored)
  })
  return { wrap, standard, anchors }
}

async function parseLandmark(bytes: ArrayBuffer, options: Options, used: typeof sceneBudget) {
  const { embedded, draws, triangles, pixels } = validateLandmark(bytes)
  if (used.draws + draws > sceneBudget.draws || used.triangles + triangles > sceneBudget.triangles ||
      used.pixels + pixels > sceneBudget.pixels)
    fail('whole hub landmark budget exceeded (96 primitives, 450k triangles or 32 MiPixels)')
  if (options.checkImage)
    for (const image of embedded)
      try { await options.checkImage(image) } catch { fail('could not decode landmark image') }
  // The shared policy disallows all URIs. This additional allowlist guarantees
  // loader extensions can only consume blob URLs created for embedded images.
  const manager = new T.LoadingManager()
  manager.setURLModifier(url => {
    if (!url.startsWith('blob:')) throw Error('blocked external landmark dependency')
    return url
  })
  const loader = new GLTFLoader(manager)
  // The offline baker consumes per-face material factors, not image/DOM objects.
  if (options.headless) loader.register(() => ({
    name: 'SanctuaryOfflineMaterialOnly',
    loadTexture: () => Promise.resolve(new T.Texture()),
  }))
  let parsed
  try { parsed = await loader.parseAsync(bytes, '') } catch { fail('could not decode landmark geometry') }
  const textures = await parsed.parser.getDependencies('texture').catch(() => [null])
  // Three's decoder can return null for corrupt embedded image data while the
  // mesh parses successfully. Never replace a valid fallback with partial art.
  if (textures.some(texture => !(texture instanceof T.Texture))) {
    dispose(parsed.scene)
    fail('could not decode landmark image')
  }
  return { model: parsed.scene, draws, triangles, pixels }
}

function dispose(root: T.Object3D) {
  const disposed = new Set<T.Material | T.Texture | T.BufferGeometry>()
  const release = (resource: T.Material | T.Texture | T.BufferGeometry) => {
    if (disposed.has(resource)) return
    resource.dispose()
    if (resource instanceof T.Texture && typeof ImageBitmap !== 'undefined' && resource.image instanceof ImageBitmap)
      resource.image.close()
    disposed.add(resource)
  }
  root.traverse(node => {
    if (!(node instanceof T.Mesh)) return
    release(node.geometry)
    for (const m of Array.isArray(node.material) ? node.material : [node.material]) {
      for (const v of Object.values(m)) if (v instanceof T.Texture) release(v)
      release(m)
    }
  })
}

const materials = new Set<T.MeshStandardMaterial>()
const used = { draws: 0, triangles: 0, pixels: 0 }

export function connectLandmarks(connect: (material: T.MeshStandardMaterial, kind: number) => void) {
  for (const material of materials) connect(material, -2)
}

/** Resolve once during boot, before atmosphere/foliage setup or the first render. */
export async function loadLandmarks(
  catalog: ReadonlySet<string>, read: (key: string) => Promise<ArrayBuffer>, options: Options = {},
): Promise<Status[]> {
  const result: Status[] = []
  for (const site of sites) {
    const { asset: id, height } = plan[site]
    const row: Status = { id, site, height, status: 'absent', sockets: [] }
    result.push(row)
    const key = 'landmarks/' + id + '.glb'
    if (!isModelKey(key)) throw Error('Landmark not in approved file inventory')
    if (!catalog.has(key)) continue
    const fallback = scene.children.find((obj): obj is T.Group => obj instanceof T.Group && obj.name === site)
    if (!fallback || slots.has(site)) throw Error('Call loadLandmarks once after buildWorld')
    let model: T.Group | undefined
    try {
      let bytes: ArrayBuffer
      try { bytes = await read(key) } catch { fail('catalogued GLB could not be read or validated') }
      const parsed = await parseLandmark(bytes, options, used)
      model = parsed.model
      const baked = place(model, site)
      // Commit after full validation. Paths, travel triggers, reserved causeway
      // and live effects are independent and still exist exactly once.
      for (const [name, pos] of baked.anchors) pos.toArray(socketPosition(site, name))
      for (const material of baked.standard) materials.add(material)
      fallback.removeFromParent()
      fallback.traverse(n => {
        if (n instanceof T.InstancedMesh) n.dispose() // Shared leaf geometry remains alive.
        else if (n instanceof T.Mesh) n.geometry.dispose() // Kit material remains shared.
      })
      scene.add(baked.wrap)
      slots.add(site)
      used.draws += parsed.draws
      used.triangles += parsed.triangles
      used.pixels += parsed.pixels
      row.status = 'loaded'
      row.sockets = [...baked.anchors.keys()]
    } catch (e) {
      if (model) dispose(model)
      row.status = 'rejected'
      row.reason = e instanceof LandmarkIssue ? e.message : 'invalid landmark scene'
    }
  }
  return result
}
