import assert from 'node:assert/strict'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import * as T from 'three'
import { loadHero, tuneHeroMaterial } from '../src/character/heroLoader.ts'
import { heroState, states } from '../src/character/heroMotion.ts'
import { validateModelBytes } from '../src/hub/modelPolicy.ts'

globalThis.ProgressEvent ??= class { constructor(type, init) { Object.assign(this, { type }, init) } }

function fixture({ vrm = false, state, invalid = false, cubeSpline = false } = {}) {
  const bytes = [], accessors = [], bufferViews = []
  let length = 0
  function accessor(a, type, extra = {}) {
    const data = ArrayBuffer.isView(a) ? a : new Float32Array(a)
    const b = Buffer.from(data.buffer, data.byteOffset, data.byteLength)
    const view = { buffer: 0, byteOffset: length, byteLength: b.length }
    const itemSize = { SCALAR: 1, VEC3: 3, VEC4: 4, MAT4: 16 }[type]
    const componentType = data instanceof Uint16Array ? 5123 : 5126
    bytes.push(b, Buffer.alloc((4 - b.length % 4) % 4))
    length += b.length + (4 - b.length % 4) % 4
    return accessors.push({ type, componentType, count: data.length / itemSize,
      bufferView: bufferViews.push(view) - 1, ...extra }) - 1
  }
  const nodes = [], names = new Map(), humanBones = {}, matrix = [], jointNodes = []
  function joint(name, parent, translation, mixName) {
    // Datum names are intentionally unrelated between VRM and the Mixamo GLB.
    const node = { name: state ? 'mixamorig3:' + mixName : 'Fixture_' + name, translation }
    if (!state && !vrm) node.extras = { sanctuaryBone: name }
    const id = nodes.push(node) - 1
    names.set(name, id)
    if (parent) (nodes[names.get(parent)].children ??= []).push(id)
    if (!['RibbonL', 'SilkL', 'RibbonEnd'].includes(name)) humanBones[name] = { node: id }
    matrix.push(new T.Matrix4().makeTranslation(...translation).premultiply(parent ? matrix[names.get(parent)] : new T.Matrix4()))
    jointNodes.push(id)
    return id
  }
  const hips = joint('hips', null, [0, 0.9, 0], 'Hips')
  joint('spine', 'hips', [0, 0.3, 0], 'Spine')
  joint('head', 'spine', [0, 0.48, 0], 'Head')
  for (const [side, sign] of [['left', 1], ['right', -1]]) {
    const title = side[0].toUpperCase() + side.slice(1)
    joint(side + 'UpperArm', 'spine', [sign * 0.16, 0.22, 0], title + 'Arm')
    joint(side + 'LowerArm', side + 'UpperArm', [sign * (state ? 0.27 : 0.13), state ? 0 : -0.24, 0], title + 'ForeArm')
    joint(side + 'Hand', side + 'LowerArm', [sign * (state ? 0.21 : 0.08), state ? 0 : -0.21, 0], title + 'Hand')
    joint(side + 'UpperLeg', 'hips', [sign * 0.1, 0, 0], title + 'UpLeg')
    joint(side + 'LowerLeg', side + 'UpperLeg', [0, -0.4, 0], title + 'Leg')
    joint(side + 'Foot', side + 'LowerLeg', [0, -0.42, 0], title + 'Foot')
  }
  const roots = [hips]
  const json = { asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: roots }], nodes, bufferViews, accessors }
  if (state) {
    // Real rotation and translation samplers from independent T-pose source; no source costume.
    const q = x => new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), x).toArray()
    const time = accessor([0, 1], 'SCALAR', { min: [0], max: [1] })
    const sampler = (first, last, type) => ({ input: time, interpolation: cubeSpline ? 'CUBICSPLINE' : 'LINEAR',
      output: accessor(cubeSpline
        ? [...first.map(() => 0), ...first, ...first.map(() => 0), ...last.map(() => 0), ...last, ...last.map(() => 0)]
        : [...first, ...last], type) })
    const angle = state === 'Idle' ? .1 : .9
    const down = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), Math.PI / 2).toArray()
    json.animations = [{ name: state, samplers: [
      sampler(down, down, 'VEC4'),
      sampler(q(angle), q(state.startsWith('Skill') ? 1.18 : angle), 'VEC4'),
      sampler([0, .9, 0], [2, 1.11, 3], 'VEC3'),
    ], channels: [
      { sampler: 0, target: { path: 'rotation', node: names.get('rightUpperArm') } },
      { sampler: 1, target: { path: 'rotation', node: names.get('rightLowerArm') } },
      { sampler: 2, target: { path: 'translation', node: hips } },
    ] }]
  } else {
    const ribbon = joint('RibbonL', 'head', [.08, .05, -.05], 'RibbonL')
    const silk = joint('SilkL', 'RibbonL', [0,-.11,0], 'SilkL')
    joint('RibbonEnd', 'SilkL', [0,-.12,0],'RibbonEnd')
    const inv = accessor(matrix.flatMap(m => m.clone().invert().toArray()), 'MAT4')
    const arm = names.get('rightLowerArm'), wrist = names.get('rightHand')
    const top = [-0.16, 1.8, 0.09]
    const attributes = {
      POSITION: accessor([-.1, 0, .07, .1, 0, .07, ...top], 'VEC3', { min: [-.16,0,.07], max: [.1,1.8,.09] }),
      NORMAL: accessor([0,0,1, 0,0,1, 0,0,1], 'VEC3'),
      JOINTS_0: accessor(new Uint16Array([...Array(8).fill(hips), arm, wrist, 0, 0]), 'VEC4'),
      WEIGHTS_0: accessor([1,0,0,0, 1,0,0,0, .55,.45,0,0], 'VEC4'),
    }
    const shape = accessor([0,0,0, 0,0,0, 0,-.06,0], 'VEC3', { min: [0,-.06,0], max: [0,0,0] })
    const mesh = nodes.push({ name: 'GenuineWeightedFixture', mesh: 0, skin: 0 }) - 1
    roots.push(mesh)
    json.meshes = [{ primitives: [{ attributes, material: 0, targets: [{ POSITION: shape }] }],
      weights: [0], extras: { targetNames: ['Blink'] } }]
    json.skins = [{ joints: jointNodes, inverseBindMatrices: inv, skeleton: hips }]
    json.materials = [{
      name: 'Face', emissiveFactor: [.5, .2, .2],
      pbrMetallicRoughness: { baseColorFactor: [.68,.33,.2,1], metalnessFactor: .77, roughnessFactor: .13 },
      ...(vrm ? { extensions: { VRMC_materials_mtoon: { specVersion: '1.0', transparentWithZWrite: false,
        renderQueueOffsetNumber: 0, shadeColorFactor: [.54,.27,.2] } } } : {}),
      extras: { sanctuarySurface: 'skin' },
    }]
    const socket = nodes.push({ name: 'WeaponGrip', translation: [0,.025,0], extras: { sanctuarySocket: 'grip' } }) - 1
    nodes[wrist].children = [socket]
    if (vrm) {
      json.extensionsUsed = ['VRMC_vrm', 'VRMC_materials_mtoon', 'VRMC_springBone']
      json.extensions = {
        VRMC_vrm: { specVersion: '1.0',
          meta: { name: 'Fixture', authors: ['Project'], licenseUrl: 'https://vrm.dev/licenses/1.0/' },
          humanoid: { humanBones }, expressions: { preset: { blink: { morphTargetBinds: [{ node: mesh, index: 0, weight: 1 }] } } },
        },
        VRMC_springBone: { specVersion: '1.0',
          springs: [{ name: 'Ribbon', joints: [
            { node: ribbon, stiffness: 1.1, gravityPower: .25, gravityDir: [1,0,0], dragForce: .31 },
            { node: silk, stiffness: .85, gravityPower: .28, gravityDir: [1,0,0], dragForce: .42 },
          ] }],
        },
      }
    }
  }
  json.buffers = [{ byteLength: length, ...(invalid ? { uri: 'separate.bin' } : {}) }]
  const text = Buffer.from(JSON.stringify(json)), padded = Buffer.alloc(Math.ceil(text.length / 4) * 4, 32)
  text.copy(padded)
  const bin = Buffer.concat(bytes)
  const header = Buffer.alloc(20), binHeader = Buffer.alloc(8)
  header.writeUInt32LE(0x46546c67); header.writeUInt32LE(2, 4)
  header.writeUInt32LE(28 + padded.length + bin.length, 8)
  header.writeUInt32LE(padded.length, 12); header.writeUInt32LE(0x4e4f534a, 16)
  binHeader.writeUInt32LE(bin.length); binHeader.writeUInt32LE(0x004e4942, 4)
  const file = Buffer.concat([header, padded, binHeader, bin])
  return file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength)
}

function reader(entries) {
  const reads = []
  return { reads, async modelCatalog() { return new Set(Object.keys(entries)) },
    async readModelFile(key) {
      reads.push(key)
      const file = entries[key]
      validateModelBytes(file)
      return file
    } }
}
const expect = (a, b, eps = 1e-5) => assert.ok(Math.abs(a - b) <= eps, a + ' vs ' + b)
const angle = (x, y) => x.angleTo(y)
const connect = (m, k) => {
  assert.equal(k, -1)
  m.onBeforeCompile = shader => { shader.fragmentShader += '\n// TEST GI CONNECT\n' }
  m.customProgramCacheKey = () => 'test-gi'
}
const entries = {
  'characters/Mira.vrm': fixture({ vrm: true }),
  'characters/Mira.glb': fixture(),
  'characters/Traveler.glb': fixture(),
  ...Object.fromEntries(states.map(state => ['animations/' + state + '.glb', fixture({ state, cubeSpline: state === 'Walk' })])),
}
const r = reader(entries)
const g = await loadHero('Mira', '', connect, r)
assert.equal(g.source, 'characters/Mira.vrm')
assert.ok(!r.reads.includes('characters/Mira.glb'))
assert.equal(g.rig.get('ElbowR').bone.parent, g.rig.get('ArmR').bone)
assert.equal(g.rig.get('HandR').bone.parent, g.rig.get('ElbowR').bone)
assert.equal(g.sockets.get('grip').parent, g.rig.get('HandR').bone)
assert.deepEqual(g.motion.clips, states)
assert.deepEqual(g.rejected, [])
const skin = g.skin.getObjectByName('GenuineWeightedFixture')
assert.ok(skin instanceof T.SkinnedMesh)
assert.ok(skin.castShadow && skin.receiveShadow && !skin.frustumCulled)
assert.ok(skin.material instanceof T.MeshStandardMaterial)
expect(skin.material.emissiveIntensity, 0)
expect(skin.material.roughness, .55)
expect(skin.material.metalness, 0)
expect(skin.material.color.r, .68)
const bounds = new T.Box3().setFromObject(g.model, true)
expect(bounds.min.y, 0)
expect(bounds.max.y, 1.8)
const shader = { fragmentShader: '#include <lights_fragment_end>' }
skin.material.onBeforeCompile(shader)
assert.match(shader.fragmentShader, /heroWrap/)
assert.match(shader.fragmentShader, /TEST GI CONNECT/)
assert.equal(skin.material.customProgramCacheKey(), 'test-gi:hero-pbr:skin')

g.face(0, .016, false)
expect(skin.morphTargetInfluences[0], 0)
g.face(3.77, .016, false)
expect(skin.morphTargetInfluences[0], 1)
g.face(3.89, .016, false)
expect(skin.morphTargetInfluences[0], 0)
assert.ok(g.skin.getObjectByName('Fixture_RibbonL').quaternion.angleTo(new T.Quaternion()) > .00001, 'SpringBone simulation')

const sample = (state, dt) => { g.motion.begin(); g.motion.apply(state, dt); g.model.updateMatrixWorld(true) }
const elbow = g.rig.get('ElbowR').bone
const hip = g.rig.get('Hips')
sample('Idle', .2)
const idle = elbow.quaternion.clone()
const beforeSkin = skin.getVertexPosition(2, new T.Vector3())
sample('Walk', .1)
const half = elbow.quaternion.clone()
sample('Walk', .1)
const walk = elbow.quaternion.clone()
assert.ok(angle(idle, walk) > .55)
expect(angle(idle.clone().slerp(walk, .5), half), 0, .001)
const forearm = g.rig.get('HandR').bone.getWorldPosition(new T.Vector3())
  .sub(elbow.getWorldPosition(new T.Vector3())).normalize()
const mixamo = new T.Vector3(-1, 0, 0)
  .applyAxisAngle(new T.Vector3(0, 1, 0), .9).applyAxisAngle(new T.Vector3(0, 0, 1), Math.PI / 2)
expect(forearm.angleTo(mixamo), 0, .0001)
assert.ok(beforeSkin.distanceTo(skin.getVertexPosition(2, new T.Vector3())) > .09, 'skinning moves weighted vertex')
expect(hip.bone.position.x, hip.position.x)
expect(hip.bone.position.z, hip.position.z)
assert.ok(hip.bone.position.y > hip.position.y)
sample('Jump', .2)
expect(hip.bone.position.y, hip.position.y, 1e-5)
sample('Skill1', .2)
const winding = elbow.quaternion.clone()
sample('Skill1', .2)
assert.ok(angle(winding, elbow.quaternion) > .04, 'one-shot advances during authored skill')
sample('Attack', .2)
expect(angle(elbow.quaternion, g.rig.get('ElbowR').poseQ), 0)
assert.deepEqual([
  heroState(0,false,0,0,false,false), heroState(.51,false,0,0,false,false), heroState(1,false,0,0,false,false),
  heroState(0,false,0,0,false,true), heroState(0,true,0,0,false,false), heroState(0,false,0,0,true,false),
  ...[1,2,3,4].map(slot => heroState(0,false,1,slot,false,false)),
], states)
assert.equal(heroState(0,false,1,0,false,false), 'Attack')

const swordsman = await loadHero('Traveler', '', connect, r)
assert.equal(swordsman.source, 'characters/Traveler.glb')
assert.notEqual(g.rig.get('Hips').bone, swordsman.rig.get('Hips').bone)
assert.equal(r.reads.filter(key => key === 'animations/Walk.glb').length, 1, 'share immutable source clips')
const plainSkin = swordsman.skin.getObjectByName('GenuineWeightedFixture')
swordsman.face(3.77, .016, false)
expect(plainSkin.morphTargetInfluences[0], 1)
await assert.rejects(loadHero('Mira', '', connect, reader({
  'characters/Mira.vrm': fixture({ vrm: true, invalid: true }),
  'characters/Mira.glb': fixture(),
})), /Could not load characters\/Mira.vrm/)

const cloth = new T.MeshStandardMaterial({ roughness: .3, emissive: 0x997744, map: new T.Texture(),
  roughnessMap: new T.Texture(), normalMap: new T.Texture(), opacity: .74, transparent: true })
cloth.userData.sanctuarySurface = 'cloth'
const { map, roughnessMap, normalMap } = cloth
tuneHeroMaterial(cloth, connect)
assert.equal(cloth.map, map)
assert.equal(cloth.roughnessMap, roughnessMap)
assert.equal(cloth.normalMap, normalMap)
expect(cloth.opacity, .74)
assert.ok(cloth.transparent)
expect(cloth.roughness, .85)
expect(cloth.emissive.getHex(), 0)
const weave = { fragmentShader: '#include <roughnessmap_fragment>' }
cloth.onBeforeCompile(weave)
assert.match(weave.fragmentShader, /mix\(0.85, 0.95/)
const rune = new T.MeshStandardMaterial({ name: 'Rune', emissive: 0x3388ff, emissiveIntensity: 1.4 })
tuneHeroMaterial(rune, connect)
expect(rune.emissiveIntensity, 1.4)

// Moving the same live actor to the [C] viewer must not snap uncentered
// SpringBone ribbons; both simulations must yield the same local frame.
const vrmOnly = reader({ 'characters/Mira.vrm': entries['characters/Mira.vrm'] })
const steady = await loadHero('Mira', '', connect, vrmOnly)
const relocated = await loadHero('Mira', '', connect, vrmOnly)
const stage = new T.Group()
stage.add(relocated.model)
for (let i = 1; i <= 63; i++) {
  if (i === 61) stage.position.set(0, 9.298, 27.32)
  steady.face(i / 60, 1 / 60, i >= 61)
  relocated.face(i / 60, 1 / 60, i >= 61)
  const a = steady.skin.getObjectByName('Fixture_RibbonL').quaternion
  const b = relocated.skin.getObjectByName('Fixture_RibbonL').quaternion
  assert.ok(angle(a, b) < .001, 'spring must be independent of stage translation at frame ' + i)
}

for (const id of ['Traveler','Mira','Yuna','Orla']) {
  const bundle = readFileSync(new URL('../src/hub/kit/' + id + '.vrm', import.meta.url))
  validateModelBytes(Uint8Array.from(bundle).buffer)
  const model = JSON.parse(bundle.toString('utf8',20,20+bundle.readUInt32LE(12)))
  const vrm=model.extensions.VRM
  assert.equal(vrm.meta.licenseName,'CC0')
  assert.equal(vrm.meta.allowedUserName,'Everyone')
  assert.equal(vrm.meta.commercialUssageName,'Allow')
  assert.equal(vrm.meta.violentUssageName,'Allow')
  assert(vrm.humanoid.humanBones.length >= 19)
  assert(vrm.blendShapeMaster.blendShapeGroups.some(o => o.presetName==='blink'))
  assert(model.skins.length>0 && model.meshes.every(m=>m.primitives.every(p=>p.attributes.WEIGHTS_0!==undefined)))
}
console.log('Hero loader: VRM priority, actual skinning, grip, translation-safe cloth springs and blink, GLB Mixamo retarget, 0.2s crossfade, root-motion lock, PBR map preservation and four embedded VRM kits')


// Production-namespace integration proof, never a hero asset. Caller must give
// a disposable fixture directory; normal CPU runs don't write any files.
if (process.argv[2] && process.env.SANCTUARY_FIXTURES === '1') {
  for (const [key,model] of Object.entries(entries)) {
    const dest=join(process.argv[2],key)
    mkdirSync(dirname(dest),{recursive:true})
    writeFileSync(dest,new Uint8Array(model))
  }
}
