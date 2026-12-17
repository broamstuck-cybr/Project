import { readFileSync, lstatSync } from 'node:fs'
import { join } from 'node:path'
import { isModelKey, modelByteLimit, modelKeys, validateModelBytes } from '../../src/hub/modelPolicy.ts'

function filePath(key: string, root: string) {
  if (!isModelKey(key)) throw Error('Unexpected model key')
  const target = join(root,key)
  for (const dir of [root, join(root,key.split('/')[0]!)]) {
    const stat = lstatSync(dir, { throwIfNoEntry: false })
    if (!stat) return
    if (!stat.isDirectory() || stat.isSymbolicLink()) throw Error('Use a local model directory')
  }
  const meta = lstatSync(target, { throwIfNoEntry: false })
  if (!meta) return
  if (!meta.isFile() || meta.isSymbolicLink() || meta.size > modelByteLimit(key))
    throw Error('Use a regular local model within the documented size: ' + key)
  return target
}
export function listModelFiles(root = 'public/models'): string[] {
  return modelKeys.filter(key => !!filePath(key, root))
}
export function readLocalModel(key: string, root = 'public/models'): ArrayBuffer {
  const path = filePath(key, root)
  if (!path) throw Error('Unknown model slot: ' + key)
  const bytes = new Uint8Array(readFileSync(path)).buffer
  validateModelBytes(bytes)
  return bytes
}
