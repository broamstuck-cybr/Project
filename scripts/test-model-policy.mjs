import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { listModelFiles, readLocalModel } from '../tools/hub/modelFiles.ts'
import { isModelKey, validateModelBytes } from '../src/hub/modelPolicy.ts'

const root = mkdtempSync(join(tmpdir(),'sanctuary-model-policy-'))
const from = 'src/hub/kit/Mira.vrm'
try {
  for (const folder of ['characters','landmarks','animations']) mkdirSync(join(root,folder))
  assert.deepEqual(listModelFiles(root),[])
  assert(!isModelKey('../Mira.glb'))
  assert(!isModelKey('characters/mira.glb'))
  assert(!isModelKey('textures/anything'))
  for (const slot of ['characters/Mira.glb','landmarks/portal.glb','animations/Idle.glb']) {
    copyFileSync(from,join(root,slot))
    assert(readLocalModel(slot, root).byteLength > 100)
  }
  writeFileSync(join(root,'animations/unlisted.glb'),'not a model')
  assert.equal(listModelFiles(root).length,3)
  const bytes = readFileSync(from)
  const n = bytes.readUInt32LE(12)
  const original = JSON.parse(bytes.subarray(20,20+n).toString())
  const bin = bytes.subarray(20+n)
  const pack = (j) => {
    let raw = Buffer.from(JSON.stringify(j))
    const padded = Buffer.alloc(Math.ceil(raw.length/4)*4,0x20)
    raw.copy(padded)
    const header = Buffer.from(bytes.subarray(0,20))
    header.writeUInt32LE(padded.length,12)
    header.writeUInt32LE(20+padded.length+bin.length,8)
    return new Uint8Array(Buffer.concat([header,padded,bin])).buffer
  }
  assert.doesNotThrow(()=>validateModelBytes(pack(original)))
  assert.throws(()=>validateModelBytes(pack({...original,buffers:[{...original.buffers[0],uri:'example.bin'}]})),/embedded/)
  assert.throws(()=>validateModelBytes(pack({...original,images:[{uri:'example.png'}]})),/embedded/)
  assert.throws(()=>validateModelBytes(pack({...original,extensions:{future:{uri:'example.png'}}})),/embedded/)
  assert.throws(()=>validateModelBytes(new Uint8Array(bytes.subarray(0,-1)).buffer),/container/)
  symlinkSync(from,join(root,'characters/Traveler.glb'))
  assert.throws(()=>listModelFiles(root),/regular local model/)
} finally { rmSync(root,{recursive:true,force:true}) }
console.log('Allowlisted embedded glTF, traversal and symlinks, valid/invalid containers passed')
