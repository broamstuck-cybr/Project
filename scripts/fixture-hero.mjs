// Diagnostic skin only. This module is never imported by the game.
import sharp from 'sharp'
const bones = ['hips','spine','head','leftUpperLeg','leftLowerLeg','leftFoot','rightUpperLeg','rightLowerLeg',
  'rightFoot','leftUpperArm','leftLowerArm','leftHand','rightUpperArm','rightLowerArm','rightHand']
const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: '#99b6d1' } }).png().toBuffer()
export async function glb({ vrm = false, unsafe = false, repeats = false, motions = false } = {}) {
  const accessors = [], bufferViews = [], parts = []
  let byteLength = 0
  const append = (data, type, componentType, count, bounds) => {
    bufferViews.push({ buffer: 0, byteOffset: byteLength, byteLength: data.byteLength })
    const align = (4 - data.byteLength % 4) % 4
    parts.push(Buffer.from(data.buffer, data.byteOffset, data.byteLength), Buffer.alloc(align))
    byteLength += data.byteLength + align
    if (!type) return bufferViews.length - 1
    accessors.push({ bufferView: bufferViews.length - 1, componentType, type, count, ...bounds })
    return accessors.length - 1
  }
  const float = (values, type, count, bounds) => append(Float32Array.from(values), type, 5126, count, bounds)
  const positions = float([-1,-.2,0, .5,1.8,0, 1,0,0], 'VEC3', 3, { min: [-1,-.2,0], max: [1,1.8,0] })
  const joints = append(Uint16Array.from([0,0,0,0, 0,0,0,0, 0,0,0,0]), 'VEC4', 5123, 3)
  const weights = float([1,0,0,0, 1,0,0,0, 1,0,0,0], 'VEC4', 3)
  const uv = float([0,0, .5,1, 1,0], 'VEC2', 3)
  const times = float([0,1], 'SCALAR', 2, { min: [0], max: [1] })
  const rotations = float([0,0,0,1, 0,0,Math.SQRT1_2,Math.SQRT1_2], 'VEC4', 2)
  const view = append(png)
  const animation = { name: 'Mixamo_Baked_Idle', samplers: [{ input: times, output: rotations }],
    channels: [{ sampler: 0, target: { node: 0, path: 'rotation' } }] }
  const animations = repeats ? [animation, animation] : [animation]
  if (motions) {
    // Include net X/Z travel to catch doubled root motion and a Y bob that must stay.
    const travel = float([0,0,0, .64,.07,1.3], 'VEC3', 2)
    const middle = float([0,.5,1], 'SCALAR', 3, { min: [0], max: [1] })
    const run = float([0,0,0, .39,.083,.65, .64,0,1.3], 'VEC3', 3)
    for (const [name,pathTimes,deltas] of [['Bound_Run', middle, run],['Bound_Q',times,travel]]) {
      animations.push({ name, samplers: [...animation.samplers, {input: pathTimes, output: deltas}],
        channels: [...animation.channels, {sampler:1,target:{node:0,path:'translation'}}] })
    }
  }
  const normal = float([0,0,-1, 0,0,-1, 0,0,-1], 'VEC3', 3)
  const attrs = { NORMAL: normal, POSITION: positions, TEXCOORD_0: uv, JOINTS_0: joints, WEIGHTS_0: weights }
  const nodes = [
    ...bones.map((name, i) => ({ name, children: i === 0 ? bones.slice(1).map((_, j) => j + 1) : undefined })),
    { name: 'VisibleHero', mesh: 0, skin: 0 },
  ]
  const json = {
    asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0,nodes.length - 1] }], nodes,
    meshes: [{ primitives: [{ attributes: attrs, material: 0 }, { attributes: attrs, material: 1 }] }],
    skins: [{ joints: [0] }], animations, bufferViews, accessors,
    materials: [{ name: 'Armor', pbrMetallicRoughness: { baseColorTexture: { index: 0 } }, emissiveFactor: [1,0,0] },
      { name: 'Eyes', emissiveFactor: [0,.4,.5] }],
    textures: [{ source: 0 }], images: [unsafe ? { uri: 'https://never-network.invalid/test.png' }
      : { bufferView: view, mimeType: 'image/png' }], buffers: [{ byteLength }],
  }
  if (vrm) {
    json.extensionsUsed = ['VRMC_vrm', 'VRMC_materials_mtoon']
    json.materials[0].extensions = { VRMC_materials_mtoon: { specVersion: '1.0' } }
    json.extensions = { VRMC_vrm: { specVersion: '1.0',
      meta: { name: 'Fixture', authors: ['Fixture author'], licenseUrl: 'https://vrm.dev/licenses/1.0/' },
      humanoid: { humanBones: Object.fromEntries(bones.map((name, node) => [name, { node }])) },
    } }
  }
  let descriptor = Buffer.from(JSON.stringify(json))
  descriptor = Buffer.concat([descriptor, Buffer.alloc((4 - descriptor.length % 4) % 4, ' ')])
  const header = Buffer.alloc(20), binary = Buffer.alloc(8)
  header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4)
  header.writeUInt32LE(28 + descriptor.length + byteLength, 8)
  header.writeUInt32LE(descriptor.length, 12); header.writeUInt32LE(0x4e4f534a, 16)
  binary.writeUInt32LE(byteLength, 0); binary.writeUInt32LE(0x004e4942, 4)
  const file = Buffer.concat([header, descriptor, binary, ...parts])
  return file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength)
}
