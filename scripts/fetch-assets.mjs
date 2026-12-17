import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import sharp from 'sharp'
import { channels, colorSpace, environments, hash, inspect, materials, pathFor, rolesFor } from './pack.mjs'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const stage = '.cache/pack'
await mkdir(stage, { recursive: true })
const api = 'https://api.polyhaven.com/files/'
const manifest = { version: 1, provider: 'Poly Haven', license: 'CC0-1.0',
  licenseUrl: 'https://polyhaven.com/license', resolution: '2k', hdri: [], pbr: [] }

async function get(url, source) {
  const valid = bytes => source.size === bytes.length && hash(bytes, 'md5') === source.md5
  const cache = source && '.cache/' + source.md5
  if (source) {
    assert.match(source.md5, /^[0-9a-f]{32}$/)
    assert.match(url, /^https:\/\/dl\.polyhaven\.(org|com)\//)
    const saved = await readFile(cache).catch(() => null)
    if (saved && valid(saved)) return saved
  }
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { headers: { 'User-Agent': 'BroAmStuck-Project/1.0' },
        signal: AbortSignal.timeout(120000) })
      if (!response.ok) throw new Error(url + ' returned ' + response.status)
      if (!source) return await response.json()
      const bytes = Buffer.from(await response.arrayBuffer())
      assert(valid(bytes), 'Poly Haven size or checksum mismatch for ' + url)
      await writeFile(cache, bytes)
      return bytes
    } catch (err) {
      if (attempt === 3) throw err
      console.warn(err.message, 'Retrying…')
      await delay(1000 * 2 ** attempt)
    }
  }
}

async function convert(bytes, id, role) {
  if (role === 'hdri') return bytes
  const image = sharp(bytes, { failOn: 'warning', ignoreIcc: true })
  const { width, height, format } = await image.metadata()
  assert(width === 2048 && height === 2048 && format === 'png', id + ' needs a 2K PNG')
  if (role === 'albedo') {
    if (id === 'metal_plate_02') {
      // Cool the dark oxidized base while retaining localized wear. No baked lighting.
      image.recomb([[0.34, 0.40, 0.04], [0.2, 0.63, 0.07], [0.20, 0.51, 0.36]])
    }
    return image.webp({ quality: 94, effort: 5, smartSubsample: true }).toBuffer()
  }
  if (role === 'normal') return image.webp({ lossless: true, effort: 4 }).toBuffer()
  // Read the scalar directly. Grayscale conversion of RGB can apply a transfer curve.
  return image.extractChannel(0).png({ compressionLevel: 9 }).toBuffer()
}

const files = []
async function prepare(id, role, listings) {
  const key = role === 'hdri' ? 'hdri' : channels[role]
  const source = listings[key]?.['2k']?.[role === 'hdri' ? 'hdr' : 'png']
  assert(source, 'Missing 2K ' + key + ' for ' + id)
  const path = pathFor(id, role)
  const bytes = await convert(await get(source.url, source), id, role)
  const stats = await inspect(bytes, role)
  await mkdir(dirname(stage + '/' + path), { recursive: true })
  await writeFile(stage + '/' + path, bytes)
  files.push(path)
  console.log(path, stats)
  return { path, source, colorSpace: colorSpace(role), ...stats, size: bytes.length, sha256: hash(bytes) }
}

for (const [id, use] of environments) {
  const listings = await get(api + id)
  manifest.hdri.push({ id, use, ...await prepare(id, 'hdri', listings) })
}
for (const [id, use] of materials) {
  const listings = await get(api + id)
  const maps = {}
  const roles = rolesFor(id)
  for (let i = 0; i < roles.length; i += 2) {
    const pair = roles.slice(i, i + 2)
    const results = await Promise.all(pair.map(role => prepare(id, role, listings)))
    pair.forEach((role, index) => { maps[role] = results[index] })
  }
  const set = { id, use, maps }
  if (id === 'metal_plate_02') set.adaptation = 'Cool dark steel grade applied to worn plate albedo'
  manifest.pbr.push(set)
}
// Preserve the independently managed UI pack and its separate provenance.
const existing=await readFile('assets/manifest.json','utf8').catch(e=>{if(e.code!=='ENOENT')throw e})
if(existing){
  manifest.heroModels=JSON.parse(existing).heroModels??{}
  const {art,props}=JSON.parse(existing)
  if(props)manifest.props=props
  if(art){manifest.art=art;manifest.licenseScope='Poly Haven hdri and pbr only'}
}
// Only publish a fully downloaded, decoded set. Keep unrelated files intact.
await writeFile(stage + '/assets/manifest.json', JSON.stringify(manifest, null, 2) + '\n')
for (const path of [...files, 'assets/manifest.json']) {
  await mkdir(dirname(path), { recursive: true })
  await rename(stage + '/' + path, path)
}
console.log('Registered', files.length, 'files from Poly Haven')
