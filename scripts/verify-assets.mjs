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

const files = await readdir('assets', { recursive: true, withFileTypes: true })
const disk = files.filter(f => !f.isDirectory()).map(f => f.parentPath.split(sep).join('/') + '/' + f.name)
assert.deepEqual(disk.sort(), [...paths, 'assets/manifest.json'].sort(), 'Unregistered or missing asset')
console.log(manifest.hdri.length, 'HDRIs,', manifest.pbr.length, 'materials,', paths.size,
  'verified files,', (size / 2 ** 20).toFixed(2), 'MiB')
