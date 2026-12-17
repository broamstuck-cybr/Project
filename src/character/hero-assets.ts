import {
  AnimationMixer, Box3, Group, LoadingManager, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  Skeleton, SkinnedMesh, Texture, Vector3, PropertyBinding, LoopOnce, LoopRepeat,
} from 'three'
import type { AnimationAction, AnimationClip, BufferGeometry, Material, Object3D } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { Action } from './hero'
import type { Intent } from '../combat/encounter'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { MToonMaterial, VRMLoaderPlugin } from '@pixiv/three-vrm'
import type { VRM } from '@pixiv/three-vrm'

export type HeroAssetId = 'gus' | 'athy'
export type HeroMaterialRole = 'steel' | 'trim' | 'cloth' | 'eyes' | 'chest' | 'weaponEnergy'
export type HeroAssetDeclaration = {
  path: `assets/hero/${HeroAssetId}.${'glb' | 'vrm'}`
  sha256: string
  /** Height in engine metres, default 1.9. The bottom of the rest pose is planted at Y=0. */
  height?: number
  /** Correction to the authored forward direction, in radians. */
  facingYaw?: number
  /** Action name -> exact embedded clip name. Mixamo motions must be baked/retargeted onto
   * this model's exported skeleton, ideally in-place. Separate .fbx/.vrma files are not loaded. */
  clipMap?: Readonly<Record<string, string>>
  /** Exact exported glTF material names. Non-designated materials never emit. */
  materialRoles?: Readonly<Record<string, HeroMaterialRole>>
}
export type HeroAssetOptions = {
  steel?: MeshStandardMaterial
  cloth?: MeshStandardMaterial
  /** Apply the project's shared GI and rim shader, or omit for the light default rim. */
  applyMaterial?: (material: MeshStandardMaterial, role: HeroMaterialRole | undefined) => void
  bloom?: { add(mesh: Object3D): unknown, delete(mesh: Object3D): unknown }
}
export type LoadedHeroAsset = {
  object: Group
  clips: ReadonlyMap<string, AnimationClip>
  mixer: AnimationMixer
  materials: ReadonlySet<MeshStandardMaterial>
  /** Still-bound embedded textures from the digest-verified hero file only. */
  textures: ReadonlySet<Texture>
  path: HeroAssetDeclaration['path']
  sha256: string
  update: (dt: number) => void
  dispose: () => void
}
const maxBytes = 64 * 1024 * 1024
const roles = new Set<HeroMaterialRole>(['steel', 'trim', 'cloth', 'eyes', 'chest', 'weaponEnergy'])
export function verifyDeclaration(id: HeroAssetId, item: HeroAssetDeclaration) {
  if (id !== 'gus' && id !== 'athy') throw new Error('Unknown hero asset ID')
  if (!item || typeof item.path !== 'string' || (item.path !== `assets/hero/${id}.glb` && item.path !== `assets/hero/${id}.vrm`) ||
      decodeURIComponent(item.path) !== item.path) throw new Error('Hero model must use its exact local manifest path')
  if (typeof item.sha256 !== 'string' || item.sha256.length !== 64 || !/^[a-f0-9]+$/.test(item.sha256)) {
    throw new Error('Hero model requires a lowercase SHA-256 in assets/manifest.json')
  }
  if (item.height !== undefined && (!Number.isFinite(item.height) || item.height < 1.2 || item.height > 2.6)) {
    throw new Error('Hero height must be 1.2–2.6 metres')
  }
  if (item.facingYaw !== undefined && (!Number.isFinite(item.facingYaw) || Math.abs(item.facingYaw) > 2 * Math.PI)) {
    throw new Error('Hero facingYaw must be in radians, between −2π and 2π')
  }
  for (const mapping of [item.clipMap, item.materialRoles]) {
    if (mapping !== undefined && (!mapping || Array.isArray(mapping) || typeof mapping !== 'object'))
      throw new Error('Hero mapping must be a dictionary')
  }
  for (const [name, role] of Object.entries(item.materialRoles ?? {})) {
    if (!name || !roles.has(role)) throw new Error('Unknown hero material role')
  }
  for (const [action, clip] of Object.entries(item.clipMap ?? {})) {
    if (!action || typeof clip !== 'string' || !clip.trim()) throw new Error('Invalid embedded clip mapping')
  }
}

// Both .glb and .vrm use binary glTF. Validate the entire container and its
// dependency layout before invoking any image or mesh loader.
export function profile(bytes: ArrayBuffer, expectVRM: boolean) {
  if (bytes.byteLength < 28 || bytes.byteLength > maxBytes) throw new Error('Hero GLB size is invalid')
  const data = new DataView(bytes)
  if (data.getUint32(0, true) !== 0x46546c67 || data.getUint32(4, true) !== 2 ||
      data.getUint32(8, true) !== bytes.byteLength) throw new Error('Invalid glTF 2 binary header')
  const jsonLength = data.getUint32(12, true)
  const bin = 20 + jsonLength
  if (jsonLength % 4 || bin + 8 > bytes.byteLength || data.getUint32(16, true) !== 0x4e4f534a ||
      data.getUint32(bin + 4, true) !== 0x004e4942) throw new Error('Hero requires embedded JSON and BIN chunks')
  const binLength = data.getUint32(bin, true)
  if (binLength % 4 || bin + 8 + binLength !== bytes.byteLength) throw new Error('Invalid GLB binary payload length')
  let json
  try { json = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(bytes, 20, jsonLength))) }
  catch { throw new Error('Invalid GLB structure JSON') }
  const vrm = json?.extensions?.VRMC_vrm ?? json?.extensions?.VRM
  if (expectVRM !== !!vrm) throw new Error(expectVRM ? 'Declared VRM lacks VRM metadata' : 'Use .vrm for models with VRM metadata')
  if (json?.asset?.version !== '2.0' || !Array.isArray(json.buffers) || json.buffers.length !== 1 ||
      !Number.isSafeInteger(json.buffers[0]?.byteLength) || json.buffers[0].byteLength < binLength - 3 ||
      json.buffers[0].byteLength > binLength) throw new Error('Hero requires one embedded glTF 2 BIN buffer')
  const stack = [json]
  while (stack.length) {
    const obj = stack.pop()
    if (!obj || typeof obj !== 'object') continue
    for (const [key, value] of Object.entries(obj)) {
      if (key.toLowerCase() === 'uri') throw new Error('Hero must be self-contained; URI dependencies are forbidden')
      if (value && typeof value === 'object') stack.push(value)
    }
  }
  if (!Array.isArray(json.skins) || json.skins.length < 1 || !Array.isArray(json.nodes) || json.nodes.length > 4096 ||
      [json.extensionsUsed, json.extensionsRequired].some(list => list?.some((s: string) =>
        ['KHR_draco_mesh_compression', 'EXT_meshopt_compression', 'KHR_texture_basisu'].includes(s)))) {
    throw new Error('Hero must be a skinned model without external geometry or texture codecs')
  }
  if (json.scenes?.length !== 1) throw new Error('Hero requires one self-contained scene')
  const images = json.images ?? []
  if (!Array.isArray(images) || images.length > 64 || images.some(img =>
    !Number.isInteger(img?.bufferView) || !json.bufferViews?.[img.bufferView] ||
    !['image/png', 'image/jpeg', 'image/webp'].includes(img.mimeType))) throw new Error('Invalid embedded hero texture declaration')
}

function textureHandles(material: Material) {
  const values = Object.values(material)
  if (material instanceof MToonMaterial) values.push(...Object.values(material.uniforms).map(uniform => uniform.value))
  return values.filter((value): value is Texture => value instanceof Texture)
}
const energy = (role: HeroMaterialRole | undefined) => role === 'eyes' || role === 'chest' || role === 'weaponEnergy'
function unitAlbedo(material: MeshStandardMaterial) {
  const v = material.color
  for (const c of ['r', 'g', 'b'] as const) v[c] = Number.isFinite(v[c]) ? Math.min(1, Math.max(0, v[c])) : 0
}
function standaloneRim(material: MeshStandardMaterial) {
  material.customProgramCacheKey = () => 'hero-import-rim-1'
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float heroView = clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0);
      float heroRim = pow(1.0 - heroView, 4.0);
      outgoingLight += vec3(0.055, 0.083, 0.115) * heroRim;
      #include <opaque_fragment>`)
  }
}
function pbr(id: HeroAssetId, authored: Material, role: HeroMaterialRole | undefined, opts: HeroAssetOptions) {
  let m: MeshStandardMaterial
  if (authored instanceof MeshStandardMaterial) m = authored.clone()
  else if (authored instanceof MToonMaterial || authored instanceof MeshBasicMaterial) {
    // Keep approved source albedo/alpha and, for MToon, normal and emissive maps.
    // The scene's lighting replaces MToon shading, outline and matcap.
    m = new MeshStandardMaterial({
      name: authored.name, color: authored.color.clone(), map: authored.map, side: authored.side,
      opacity: authored.opacity, alphaTest: authored.alphaTest, transparent: authored.transparent,
      depthWrite: authored.depthWrite, roughness: .79,
    })
    if (authored instanceof MToonMaterial) {
      m.normalMap = authored.normalMap
      m.normalScale.copy(authored.normalScale)
      m.emissive.copy(authored.emissive)
      m.emissiveMap = authored.emissiveMap
      m.emissiveIntensity = authored.emissiveIntensity
    }
  } else throw new Error('Hero contains a material unsupported by the PBR remap')

  const metal = role === 'steel' || role === 'trim'
  const template = metal ? opts.steel : role === 'cloth' ? opts.cloth : undefined
  if (template) {
    m.map ??= template.map
    m.aoMap ??= template.aoMap
    m.normalMap ??= template.normalMap
    m.roughnessMap ??= template.roughnessMap
    m.metalnessMap ??= template.metalnessMap
  }
  if (role === 'steel' || role === 'trim') {
    m.color.setHex(role === 'steel' ? 0x262c38 : 0x8a6f42)
    m.metalness = role === 'steel' ? .88 : .85
    m.roughness = role === 'steel' ? (m.roughnessMap ? .83 : .55) : .38
    if (m.normalMap) for (const c of ['x', 'y'] as const) {
      m.normalScale[c] = (m.normalScale[c] < 0 ? -1 : 1) * Math.max(.75, Math.abs(m.normalScale[c]))
    }
  } else if (role === 'cloth') {
    m.color.setHex(id === 'gus' ? 0x5c141c : 0x253a42)
    m.roughness = Math.max(m.roughness, .78)
    m.metalness = 0
  }
  if (!energy(role)) {
    m.emissive.setHex(0)
    m.emissiveMap = null
    m.emissiveIntensity = 0
  } else {
    if (m.emissive.getHex() === 0) m.emissive.setHex(id === 'gus' ? 0x6ee2ed : 0x86c6ee)
    m.emissiveIntensity = Math.min(2.5, Math.max(.35, m.emissiveIntensity))
  }
  if (opts.applyMaterial) opts.applyMaterial(m, role)
  else standaloneRim(m)
  unitAlbedo(m)
  return m
}
function clipCatalogue(gltf: GLTF, item: HeroAssetDeclaration) {
  const clips = new Map<string, AnimationClip>()
  for (const clip of gltf.animations) {
    if (!clip.name || clips.has(clip.name) || !clip.tracks.length || !Number.isFinite(clip.duration) || clip.duration <= 0 || !clip.validate()) {
      throw new Error('Empty, duplicate or invalid embedded hero animation')
    }
    clips.set(clip.name, clip)
  }
  const result = new Map(clips)
  for (const [action, name] of Object.entries(item.clipMap ?? {})) {
    const clip = clips.get(name)
    if (!clip) throw new Error('Hero clip mapping references a missing embedded animation')
    result.set(action, clip)
  }
  return result
}

export async function parseHeroAsset(id: HeroAssetId, item: HeroAssetDeclaration, bytes: ArrayBuffer,
  opts: HeroAssetOptions = {}): Promise<LoadedHeroAsset> {
  verifyDeclaration(id, item)
  const isVRM = item.path.endsWith('.vrm')
  profile(bytes, isVRM)
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), n => n.toString(16).padStart(2, '0')).join('')
  if (hash !== item.sha256) throw new Error('Hero asset SHA-256 does not match assets/manifest.json')
  const manager = new LoadingManager().setURLModifier(url => {
    if (!url.startsWith('blob:')) throw new Error('External hero dependencies are forbidden')
    return url
  })
  const loader = new GLTFLoader(manager)
  // Embedded glTF clips address the raw bones, not the VRM normalized skeleton.
  if (isVRM) loader.register(parser => new VRMLoaderPlugin(parser, { autoUpdateHumanBones: false }))
  const gltf = await loader.parseAsync(bytes, '')
  const vrm = gltf.userData.vrm as VRM | undefined
  const root = gltf.scene
  const materialMap = new Map<Material, MeshStandardMaterial>()
  const geometries = new Set<BufferGeometry>()
  const original = new Set<Material>()
  const embedded = new Set<Texture>()
  const skeletons = new Set<Skeleton>()
  const glowing = new Set<Object3D>()
  const object = new Group()
  const mixer = new AnimationMixer(root)
  let closed = false
  const dispose = () => {
    if (closed) return
    closed = true
    mixer.stopAllAction()
    mixer.uncacheRoot(root)
    for (const o of glowing) opts.bloom?.delete(o)
    for (const m of new Set([...original, ...materialMap.values()])) m.dispose()
    const images = new Set<ImageBitmap>()
    for (const t of embedded) {
      if (typeof ImageBitmap !== 'undefined' && t.image instanceof ImageBitmap) images.add(t.image as ImageBitmap)
      t.dispose()
    }
    for (const image of images) image.close()
    for (const g of geometries) g.dispose()
    for (const s of skeletons) s.dispose()
    object.removeFromParent()
    object.clear()
  }
  try {
    const meshes: Mesh[] = []
    const outlines: Mesh[] = []
    root.traverse(o => {
      if (!(o instanceof Mesh)) return
      meshes.push(o)
      geometries.add(o.geometry)
      if (o instanceof SkinnedMesh) skeletons.add(o.skeleton)
      for (const m of (Array.isArray(o.material) ? o.material : [o.material])) {
        original.add(m)
        for (const texture of textureHandles(m)) embedded.add(texture)
      }
    })
    if (!meshes.length || !skeletons.size || (isVRM && !vrm)) throw new Error('Hero model lacks visible geometry or its required rig')
    const clips = clipCatalogue(gltf, item)
    inPlace(root, skeletons, gltf.animations)
    const declared = new Map(Object.entries(item.materialRoles ?? {}))
    const matched = new Set<string>()
    for (const mesh of meshes) {
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      if (materials.every(m => m instanceof MToonMaterial && m.isOutline)) {
        outlines.push(mesh)
        continue
      }
      const tags = materials.map(m => declared.get(m.name))
      const emits = tags.some(energy)
      if (emits && !tags.every(energy)) throw new Error('Split glowing and non-glowing hero materials into separate mesh primitives')
      const shaded = materials.map((authored, i) => {
        const role = tags[i]
        if (role) matched.add(authored.name)
        let m = materialMap.get(authored)
        if (!m) {
          m = pbr(id, authored, role, opts)
          materialMap.set(authored, m)
        }
        if (!emits) {
          m.emissive.setHex(0)
          m.emissiveMap = null
          m.emissiveIntensity = 0
        }
        return m
      })
      mesh.material = Array.isArray(mesh.material) ? shaded : shaded[0]!
      mesh.castShadow = !emits
      mesh.receiveShadow = true
      if (emits) {
        glowing.add(mesh)
        opts.bloom?.add(mesh)
      }
    }
    for (const outline of outlines) outline.removeFromParent()
    if (matched.size !== declared.size) throw new Error('A declared hero material role refers to a missing material name')
    root.updateMatrixWorld(true)
    const bounds = new Box3().setFromObject(root, true)
    const h = bounds.max.y - bounds.min.y
    if (!Number.isFinite(h) || h < .01 || ![bounds.min.x, bounds.min.z, bounds.max.x, bounds.max.z].every(Number.isFinite)) {
      throw new Error('Hero model has unusable rest-pose bounds')
    }
    const offset = new Group()
    const center = bounds.getCenter(new Vector3())
    offset.position.set(-center.x, -bounds.min.y, -center.z)
    offset.add(root)
    object.add(offset)
    object.name = id + '-embedded-hero'
    object.scale.setScalar((item.height ?? 1.9) / h)
    object.rotation.y = (item.facingYaw ?? 0) + (vrm?.meta.metaVersion === '0' ? Math.PI : 0)
    object.updateMatrixWorld(true)
    const materials = new Set(materialMap.values())
    const textures = new Set<Texture>()
    for (const m of materials) for (const t of textureHandles(m)) if (embedded.has(t)) textures.add(t)
    return { object, clips, mixer, materials, textures, path: item.path, sha256: hash,
      update(dt) { if (!closed && Number.isFinite(dt) && dt > 0) { mixer.update(dt); vrm?.update(dt) } }, dispose }
  } catch (error) {
    dispose()
    throw error
  }
}

function packagedURLs() {
  // Vite only emits candidates in this allowlist; never eagerly requests their bytes.
  return import.meta.glob<string>('/assets/hero/{gus,athy}.{glb,vrm}',
    { eager: true, query: '?url&no-inline', import: 'default' })
}
export async function loadHeroAsset(id: HeroAssetId, item?: HeroAssetDeclaration,
  opts: HeroAssetOptions = {}): Promise<LoadedHeroAsset | null> {
  if (item === undefined) return null
  verifyDeclaration(id, item)
  const url = packagedURLs()['/' + item.path]
  if (!url) return null // Optional manifest entry exists, but the approved file was not packaged.
  const destination = new URL(url, location.href)
  if (destination.origin !== location.origin || !['http:', 'https:'].includes(destination.protocol) ||
      destination.username || destination.password) throw new Error('Hero model URL is not same-origin')
  const response = await fetch(destination, { credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(30000) })
  if (response.status === 404 || response.status === 410) return null
  if (!response.ok || !response.body) throw new Error('Declared hero model could not be downloaded')
  const reader = response.body.getReader()
  const chunks = []
  let size = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.length
      if (size > maxBytes) throw new Error('Declared hero model exceeds the binary size limit')
      chunks.push(value)
    }
  } finally { await reader.cancel() }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length }
  return parseHeroAsset(id, item, bytes.buffer, opts)
}

// The controller already advances and turns the actor. Remove only the net
// planar travel of the animation root (and its armature ancestors). Preserve
// vertical breathing, non-linear pelvis sway and all distal joint motion.
// A cubic spline stores [incoming tangent, value, outgoing tangent] per key.
function inPlace(root: Group, skeletons: Set<Skeleton>, clips: AnimationClip[]) {
  const roots = new Set<Object3D>()
  for (const skeleton of skeletons) for (const b of skeleton.bones) {
    if (b.parent && skeleton.bones.includes(b.parent as typeof b)) continue
    for (let node: Object3D | null = b; node; node = node.parent) {
      roots.add(node)
      if (node === root) break
    }
  }
  for (const clip of clips) for (const track of clip.tracks) {
    const path = PropertyBinding.parseTrackName(track.name)
    const node = PropertyBinding.findNode(root, path.nodeName) as Object3D | null
    if (!node || !(path.propertyName in node)) throw new Error('Unbound track in embedded hero animation: ' + track.name)
    if (path.propertyName !== 'position' || !roots.has(node)) continue
    const stride = track.getValueSize(), offset = stride === 9 ? 3 : 0
    const { times, values } = track
    const last = times.length - 1, span = times[last]! - times[0]!
    if (span <= 0) continue
    for (const axis of [0, 2]) {
      const base = offset + axis
      const rate = (values[last * stride + base]! - values[base]!) / span
      for (let i = 0; i <= last; i++) {
        const k = i * stride + base
        values[k] = values[k]! - rate * (times[i]! - times[0]!)
        if (stride === 9) {
          values[k - 3] = values[k - 3]! - rate
          values[k + 3] = values[k + 3]! - rate
        }
      }
    }
  }
}

// Keys in clipMap are optional. Prefer a precise skill or chain link, then
// its class, then the locomotion clip. No made-up rig motion for absent clips.
export function bindMotion(model: LoadedHeroAsset) {
  const { clips, mixer } = model
  const names = new Map<string, AnimationClip>()
  for (const [name, clip] of clips) names.set(name.toLowerCase(), clip)
  const find = (name: string) => names.get(name.toLowerCase())
  const idle = find('Idle') ?? (new Set(clips.values()).size === 1 ? clips.values().next().value : undefined)
  let active: AnimationAction | undefined, selected = '', oneShot = false
  const bones = new Set<Skeleton['bones'][number]>()
  let draws = 0
  model.object.traverse(o => {
    if (!(o instanceof SkinnedMesh)) return
    for (const bone of o.skeleton.bones) bones.add(bone)
    const draw = o.onAfterRender.bind(o)
    o.onAfterRender = (...args) => {
      if (args[4] === o.material || Array.isArray(o.material) && o.material.includes(args[4])) draws++
      draw(...args)
    }
  })
  function pose(dt: number, _t: number, action: Action, _speed: number, reset = false, intent?: Intent) {
    const attack = intent?.swing
    const request = attack ? (attack.slot ? 'QERT'[attack.slot - 1]! : 'J' + (attack.link + 1)) : action
    const skill = attack && (find(request) ?? find(attack.move.style) ?? find('Attack'))
    const clip = skill || (intent?.stun && find('Stagger')) || find(action) ||
      (action === 'Sprint' && find('Run')) || (action === 'Fall' && find('Jump')) || idle
    if (reset) { mixer.stopAllAction(); active = undefined }
    if (clip) {
      const next = mixer.clipAction(clip)
      if (active !== next || reset || !!skill !== oneShot || (skill && attack?.age === 0)) {
        next.reset().setEffectiveWeight(1).setEffectiveTimeScale(1)
        oneShot = !!skill
        next.setLoop(oneShot ? LoopOnce : LoopRepeat, oneShot ? 1 : Infinity)
        next.clampWhenFinished = oneShot
        if (oneShot && attack) next.setDuration(attack.move.total / 60)
        if (active && active !== next) next.crossFadeFrom(active, oneShot ? .045 : .12, false)
        next.play()
        active = next
      }
      selected = request
    }
    model.update(dt)
  }
  function stats() {
    return {
      path: model.path, sha256: model.sha256, draws, embeddedTextures: model.textures.size,
      bones: bones.size, requested: selected, clip: active?.getClip().name ?? null, time: active?.time ?? null,
      // A sample from the real skin, not mixer time as a proxy for pose.
      joints: [...bones].slice(0, 6).map(b => ({ name: b.name, q: b.quaternion.toArray(), p: b.position.toArray() })),
    }
  }
  return { pose, stats }
}
