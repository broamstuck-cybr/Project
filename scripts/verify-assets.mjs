import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { sep } from 'node:path'
import { channels, colorSpace, environments, hash, inspect, materials, pathFor, rolesFor } from './pack.mjs'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const manifest = JSON.parse(await readFile('assets/manifest.json', 'utf8'))
assert.equal(manifest.license, 'CC0-1.0')
assert.deepEqual(manifest.hdri.map(m => m.id), environments.map(([id]) => id))
assert.deepEqual(manifest.pbr.map(m => m.id), materials.map(([id]) => id))
const paths = new Set()
let size = 0
async function check(id, role, file) {
  const { path, source } = file
  assert.equal(path, pathFor(id, role))
  assert(!paths.has(path), 'Duplicate file ' + path)
  paths.add(path)
  assert.equal(file.colorSpace, colorSpace(role), path)
  const url = new URL(source.url)
  assert.match(url.origin, /^https:\/\/dl\.polyhaven\.(org|com)$/)
  assert(url.pathname.includes('/2k/') && url.pathname.includes(id), path + ' source')
  assert.match(source.md5, /^[a-f0-9]{32}$/)
  const bytes = await readFile(path)
  assert.equal(bytes.length, file.size, path + ' size')
  assert.equal(hash(bytes), file.sha256, path + ' SHA-256')
  if (role === 'hdri') assert.equal(hash(bytes, 'md5'), source.md5)
  for (const [key, value] of Object.entries(await inspect(bytes, role))) {
    assert.deepEqual(file[key], value, path + ' ' + key)
  }
  size += bytes.length
}
for (const env of manifest.hdri) await check(env.id, 'hdri', env)
for (const { id, maps } of manifest.pbr) {
  assert.deepEqual(Object.keys(maps).sort(), rolesFor(id).sort(), id + ' channel coverage')
  for (const role of Object.keys(channels)) if (role in maps) await check(id, role, maps[role])
}

const {describe,targets}=await import('./ui-pack.mjs')
assert.equal(manifest.art.length,targets.length)
const seenArt=new Set()
for(const t of targets){
  const a=manifest.art.find(entry=>entry.target===t.path)
  assert(a && ['procedural','existing','9router'].includes(a.origin))
  assert.equal(a.path,a.origin==='procedural'?t.path.replace('assets/','assets/fallbacks/'):t.path)
  const bytes=await readFile(a.path)
  const info=await describe(bytes,t)
  assert.deepEqual(a,{...info,path:a.path,target:t.path,origin:a.origin})
  assert(!seenArt.has(a.sha256),'Duplicate art '+a.path)
  seenArt.add(a.sha256)
  paths.add(a.path);size+=bytes.length
}
console.log(seenArt.size,'images validated including transparent corners and opaque plaza')
const { inspectPNG, targets: cinema } = await import('./gen-previs-9router.mjs')
const props = cinema.filter(t => t.prop)
assert.equal(manifest.licenseScope, 'Poly Haven hdri and pbr only')
assert.equal(manifest.props.length, props.length)
for (const t of props) {
  const item = manifest.props.find(p => p.id === t.name)
  assert(item && item.path === t.path && !paths.has(item.path), 'Missing or duplicate prop: ' + t.name)
  const bytes = await readFile(t.path)
  const actual = await inspectPNG(bytes, t)
  for (const key of ['width', 'height', 'size', 'sha256', 'colorSpace']) assert.equal(item[key], actual[key], t.name + ' ' + key)
  assert(item.alpha === true && item.source === 'ChatGPT ImageGen' && item.role && !seenArt.has(item.sha256), item.path)
  paths.add(item.path); seenArt.add(item.sha256); size += bytes.length
}
console.log(props.length, 'native alpha props verified including edges and four flame cells')
if (manifest.heroModels !== undefined) {
  const { verifyDeclaration, profile } = await import('../src/character/hero-assets.ts')
  assert(manifest.heroModels && typeof manifest.heroModels === 'object' && !Array.isArray(manifest.heroModels))
  for (const [id, declaration] of Object.entries(manifest.heroModels)) {
    verifyDeclaration(id, declaration)
    const bytes = await readFile(declaration.path)
    assert.equal(hash(bytes), declaration.sha256, declaration.path + ' SHA-256')
    profile(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length), declaration.path.endsWith('.vrm'))
    paths.add(declaration.path); size += bytes.length
  }
}
const files = await readdir('assets', { recursive: true, withFileTypes: true })
const disk = files.filter(f => !f.isDirectory()).map(f => f.parentPath.split(sep).join('/') + '/' + f.name)
assert.deepEqual(disk.sort(), [...paths, 'assets/manifest.json'].sort(), 'Unregistered or missing asset')
console.log(manifest.hdri.length, 'HDRIs,', manifest.pbr.length, 'materials,', paths.size,
  'verified files,', (size / 2 ** 20).toFixed(2), 'MiB')
