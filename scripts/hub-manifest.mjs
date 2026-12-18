import { isModelKey } from '../src/hub/modelPolicy.ts'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'

export const isOnDemandAsset = (path, files={}) => path.startsWith('districts/') || /^assets\/coast_4k_(normal|pbr)-[A-Za-z0-9_-]+\.webp$/.test(path) ||
  /^assets\/three-vrm\.module-[A-Za-z0-9_-]+\.js$/.test(path) ||
  (path.startsWith('models/') && path !== 'models/catalog.json') ||
  /^assets\/(Kai|Lyra|Sena|Iris)-[A-Za-z0-9_-]+\.vrm$/.test(path) ||
  ['Lyra','Kai'].some(name => path.startsWith('assets/' + name + '-') &&
    ['vrm','glb'].some(ext => Object.hasOwn(files, 'models/characters/' + name + '.' + ext)))
const digest = data => createHash('sha256').update(data).digest('hex')
export function hubManifest() {
  const base = '.cache/hub-build'
  const list = ['hub.html', 'models/catalog.json']
  const catalog = JSON.parse(readFileSync(join(base, 'models/catalog.json'), 'utf8'))
  if (catalog.version !== 1 || !Array.isArray(catalog.files) || !catalog.files.every(isModelKey) ||
      new Set(catalog.files).size !== catalog.files.length) throw Error('Unreviewed model catalog entry')
  for (const key of catalog.files) list.push('models/' + key)
  for (const file of readdirSync(join(base,'assets'))) {
    if (!/^(hub|Lyra|Kai|Iris|Sena|coastal|rapier_wasm3d_bg)-[A-Za-z0-9_-]+\.(js|css|glb|vrm|wasm)$/.test(file) &&
        !/^three(?:-vrm)?\.module-[A-Za-z0-9_-]+\.js$/.test(file) &&
        !/^detail_(stone|wood)-[A-Za-z0-9_-]+\.webp$/.test(file) &&
        !/^coast_(2k|4k)_(normal|pbr)-[A-Za-z0-9_-]+\.webp$/.test(file))
      throw Error('Unreviewed game asset')
    list.push('assets/' + file)
  }
  for(const id of ['plaza','rift','spire','pavilion','garden','forge','cafe','pergola'])
    list.push('districts/'+id+'.json')
  list.push('lighting/hub/direct.bin','lighting/hub/indirect.bin','lighting/hub/probes.bin','lighting/hub/rooms.bin')
  const files = Object.fromEntries(list.sort().map(name=>[name,digest(readFileSync(join(base,name)))]))
  return {digest: digest(JSON.stringify(files)), files}
}
