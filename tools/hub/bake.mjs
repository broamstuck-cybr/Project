import { Matrix4, Vector3, Color } from 'three'
import fs from 'node:fs'
import sharp from 'sharp'
import { execFileSync } from 'node:child_process'
import { scene, readKit, lights, atlas, light, glass } from '../../src/hub/kit.ts'
import { buildWorld } from '../../src/hub/world.ts'
import { loadLandmarks } from '../../src/hub/landmarkLoader.ts'
import { listModelFiles, readLocalModel } from './modelFiles.ts'

readKit(fs.readFileSync('src/hub/kit/coastal.glb').buffer)
buildWorld()
const inventory = new Set(listModelFiles())
const swaps = await loadLandmarks(inventory, async key => readLocalModel(key), {
  headless: true,
  async checkImage(encoded) {
    await sharp(encoded, { limitInputPixels: 4096 * 4096, failOn: 'warning' }).resize(1, 1).toBuffer()
  },
})
const rejected = swaps.filter(row => row.status === 'rejected')
if (rejected.length)
  throw Error(rejected.map(row => row.id + ': ' + row.reason).join('; '))
scene.updateMatrixWorld(true)
const out = [atlas, atlas, 0, lights.length]
for (const p of lights) out.push(...p, 1, 0.53, 0.17, 7)
scene.traverse((o) => {
  if (!o.isMesh || o.parent.name === 'kinetic' || o.parent.name === 'sea stacks' || o.userData.kind === glass)
    return
  const g = o.geometry,
    { position: p, uv1: uv, color: c } = g.attributes
  if (o.userData.landmarkDrop) {
    // The kit owns UV1/atlas packing. A hot-swap casts/receives probe GI but
    // cannot claim an unrelated kit chart even if its glTF uses TEXCOORD_1.
    const m = o.material
    if (m.transparent) return
    const vertex = new Vector3(), rgb = new Color()
    const n = g.index?.count ?? p.count
    for (let i = 0; i < n; i += 3) {
      for (let j = 0; j < 3; j++) {
        const v = g.index?.getX(i + j) ?? i + j
        vertex.fromBufferAttribute(p, v).applyMatrix4(o.matrixWorld)
        out.push(vertex.x, vertex.y, vertex.z, -1, -1)
      }
      rgb.copy(m.color)
      if (c) {
        const v = g.index?.getX(i) ?? i
        rgb.r *= c.getX(v)
        rgb.g *= c.getY(v)
        rgb.b *= c.getZ(v)
      }
      // Native baker approximates diffuse energy with linear material factors;
      // exact authored PBR maps and cutouts still apply in the real-time renderer.
      out.push(rgb.r, rgb.g, rgb.b, 0)
      out[2]++
    }
    return
  }
  if (o.isInstancedMesh) {
    const matrix = new Matrix4(),
      v = new Vector3(),
      color = new Color()
    for (let instance = 0; instance < o.count; instance++) {
      o.getMatrixAt(instance, matrix)
      o.getColorAt(instance, color)
      for (let j = 0; j < p.count; j += 3) {
        for (let n = j; n < j + 3; n++) {
          v.fromBufferAttribute(p, n).applyMatrix4(matrix)
          out.push(v.x, v.y, v.z, -1, -1)
        }
        out.push(color.r, color.g, color.b, 0)
        out[2]++
      }
    }
    return
  }
  for (let j = 0; j < g.index.count; j += 3) {
    const i = g.index.getX(j)
    for (let k = 0; k < 3; k++) {
      const n = g.index.getX(j + k)
      out.push(p.getX(n), p.getY(n), p.getZ(n), uv.getX(n) * atlas, uv.getY(n) * atlas)
    }
    out.push(c.getX(i), c.getY(i), c.getZ(i), +(o.userData.kind === light))
    out[2]++
  }
})
const dir = '.cache/hub-bake'
const packOnly = process.argv.includes('--pack-only')
fs.mkdirSync(dir + '/.cache', { recursive: true })
fs.writeFileSync(dir + '/.cache/pass.bin', new Float32Array(out))
console.log('Packed', out[2], 'triangles,', lights.length, 'lanterns and',
  swaps.filter(row => row.status === 'loaded').length, 'drop-in landmarks')
if (packOnly) process.exit(0)
fs.mkdirSync('public/lighting/hub', { recursive: true })
fs.mkdirSync(dir + '/public/lighting', { recursive: true })
execFileSync('g++', [
  '-std=c++20',
  '-O3',
  '-fopenmp',
  '-DHUB',
  'tools/bake-lighting/bake.cpp',
  '-o',
  dir + '/bake',
])
execFileSync('./bake', process.argv.slice(2), {
  cwd: dir,
  stdio: 'inherit',
  env: { ...process.env, OMP_NUM_THREADS: process.env.OMP_NUM_THREADS || '8' },
})
fs.cpSync(dir + '/public/lighting', 'public/lighting/hub', { recursive: true })
