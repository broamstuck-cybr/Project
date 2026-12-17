import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'

const digest = data => createHash('sha256').update(data).digest('hex')
export function hubManifest() {
  const base = '.cache/hub-build'
  const list = ['hub.html']
  for (const file of readdirSync(join(base,'assets'))) {
    if (!/^(hub|Roxie|Gus|coastal|rapier_wasm3d_bg)-[A-Za-z0-9_-]+\.(js|css|glb|wasm)$/.test(file))
      throw Error('Unreviewed game asset')
    list.push('assets/' + file)
  }
  list.push('lighting/hub/direct.bin','lighting/hub/indirect.bin','lighting/hub/probes.bin')
  const files = Object.fromEntries(list.sort().map(name=>[name,digest(readFileSync(join(base,name)))]))
  return {digest: digest(JSON.stringify(files)), files}
}
