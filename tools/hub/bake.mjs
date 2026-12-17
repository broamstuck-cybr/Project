import { Matrix4, Vector3, Color } from 'three'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { scene, readKit, lights, atlas, light, glass } from '../../src/hub/kit.ts'
import { buildWorld } from '../../src/hub/world.ts'
readKit(fs.readFileSync('src/hub/kit/coastal.glb').buffer)
buildWorld()
const out = [atlas, atlas, 0, lights.length]
for (const p of lights) out.push(...p, 1, 0.53, 0.17, 7)
scene.traverse((o) => {
  if (!o.isMesh || o.parent.name === 'kinetic' || o.parent.name === 'sea stacks' || o.userData.kind === glass)
    return
  const g = o.geometry,
    { position: p, uv1: uv, color: c } = g.attributes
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
fs.mkdirSync(dir + '/.cache', { recursive: true })
fs.mkdirSync('public/lighting/hub', { recursive: true })
fs.mkdirSync(dir + '/public/lighting', { recursive: true })
fs.writeFileSync(dir + '/.cache/pass.bin', new Float32Array(out))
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
  env: { ...process.env, OMP_NUM_THREADS: '8' },
})
fs.cpSync(dir + '/public/lighting', 'public/lighting/hub', { recursive: true })
