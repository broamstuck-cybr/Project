import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import sharp from 'sharp'
import { FloatType } from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'

export const environments = [
  ['rogland_moonlit_night', 'Moonlit night'],
  ['kiara_9_dusk', 'Twilight'],
]
export const materials = [
  ['monastery_stone_floor', 'Weathered slate floor slabs'],
  ['old_stone_wall_02', 'Cracked old masonry'],
  ['mossy_rock', 'Mossy ruin rock'],
  ['metal_plate_02', 'Dark steel armor plate'],
  ['weathered_planks', 'Weathered timber'],
]
export const channels = {
  albedo: 'Diffuse', normal: 'nor_gl', roughness: 'Rough', ao: 'AO', metalness: 'Metal',
}
export const rolesFor = id => Object.keys(channels).filter(k => k !== 'metalness' || id === 'metal_plate_02')
export const hash = (b, alg = 'sha256') => createHash(alg).update(b).digest('hex')
export const colorSpace = role => role === 'albedo' ? 'sRGB' : role === 'hdri' ? 'Linear-sRGB' : 'NoColorSpace'
export function pathFor(id, role) {
  if (role === 'hdri') return 'assets/textures/hdri/' + id + '.hdr'
  const ext = ['normal', 'albedo'].includes(role) ? 'webp' : 'png'
  return 'assets/textures/pbr/' + id + '/' + role + '.' + ext
}

// Validate the entire decoded image, including the data beyond the header.
export async function inspect(bytes, role) {
  if (role === 'hdri') {
    const { width, height, data } = new HDRLoader().setDataType(FloatType)
      .parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length))
    assert.deepEqual([width, height, data.length], [2048, 1024, 2048 * 1024 * 4])
    let peak = 0
    for (let i = 0; i < data.length; i += 4) {
      peak = Math.max(peak, data[i], data[i + 1], data[i + 2])
    }
    assert(Number.isFinite(peak) && peak > 1, 'No usable HDR highlights')
    return { width, height, peak }
  }
  const image = sharp(bytes, { failOn: 'warning' })
  const { width, height, format, channels } = await image.metadata()
  const rgb = ['normal', 'albedo'].includes(role)
  assert.deepEqual([width, height, format, channels], [2048, 2048, rgb ? 'webp' : 'png', rgb ? 3 : 1])
  const stats = (await image.stats()).channels
  assert(stats.every(c => c.stdev > 0), role + ' has an empty or constant channel')
  if (role === 'normal') {
    const [x, y, z] = stats.map(c => c.mean)
    assert(Math.abs(x - 128) < 20 && Math.abs(y - 128) < 20 && z > 170, 'Invalid tangent normals')
  }
  return { width, height, mean: stats.map(c => +c.mean.toFixed(2)) }
}
