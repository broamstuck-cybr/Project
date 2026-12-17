// Synthetic embedded skinned triangle + animated joint; no external asset, GPU or browser.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import sharp from 'sharp'
import { Box3, SkinnedMesh, MeshStandardMaterial, Texture } from 'three'
import { bindMotion, loadHeroAsset, parseHeroAsset } from '../src/character/hero-assets.ts'

import { glb } from './fixture-hero.mjs'

class Bitmap {
  constructor(info) { Object.assign(this, info) }
  close() { this.closed = true }
}
const nativeFetch = globalThis.fetch
let decodes = 0
globalThis.self = globalThis
globalThis.ImageBitmap = Bitmap
globalThis.createImageBitmap = async blob => {
  const { info } = await sharp(new Uint8Array(await blob.arrayBuffer())).raw().toBuffer({ resolveWithObject: true })
  decodes++
  return new Bitmap(info)
}
globalThis.fetch = (url, init) => {
  assert(String(url).startsWith('blob:'), 'Fixture may only load embedded image blob URLs')
  return nativeFetch(url, init)
}
const declaration = (bytes, format = 'glb') => ({
  path: 'assets/hero/gus.' + format, sha256: createHash('sha256').update(Buffer.from(bytes)).digest('hex'),
  height: 1.86, clipMap: { Idle: 'Mixamo_Baked_Idle' }, materialRoles: { Armor: 'steel', Eyes: 'eyes' },
})
try {
  assert.equal(await loadHeroAsset('gus'), null)
  const plain = await glb(), untrusted = await glb({ unsafe: true })
  const contract = declaration(plain)
  await assert.rejects(parseHeroAsset('athy', contract, plain), /exact local/)
  for (const path of ['assets/hero/../hero/gus.glb','assets/hero/%67us.glb','https://never-network.invalid/gus.glb','assets/hero/gus.glb?foo'])
    await assert.rejects(parseHeroAsset('gus', { ...contract, path }, plain), /exact local/)
  await assert.rejects(parseHeroAsset('gus', { ...contract, sha256: '0'.repeat(64) }, plain), /SHA-256/)
  await assert.rejects(parseHeroAsset('gus', declaration(untrusted), untrusted), /self-contained/)
  await assert.rejects(parseHeroAsset('gus', declaration(plain, 'vrm'), plain), /VRM metadata/)
  assert.equal(decodes, 0)
  const repeated = await glb({ repeats: true })
  await assert.rejects(parseHeroAsset('gus', declaration(repeated), repeated), /duplicate/)
  await assert.rejects(parseHeroAsset('gus', { ...contract, clipMap: { Jump: 'not embedded' } }, plain), /missing embedded/)

  for (const format of ['glb','vrm']) {
    const moving = await glb({ vrm: format === 'vrm', motions: true })
    const movingRig = await parseHeroAsset('gus', {
      ...declaration(moving, format), clipMap: {Idle:'Mixamo_Baked_Idle', Run:'Bound_Run', Q:'Bound_Q'},
    }, moving)
    const motion = bindMotion(movingRig)
    motion.pose(.5, .5, 'Run', 3.48, true)
    const pose = motion.stats()
    assert.equal(pose.clip, 'Bound_Run')
    const [x,y,z] = pose.joints[0].p
    assert(Math.abs(x - .07) < 1e-5 && Math.abs(y - .083) < 1e-5 && Math.abs(z) < 1e-5,
      'Expected authored hip sway and vertical bob without net root drift')
    motion.pose(1/60, .5, 'Run', 3.48, false, { swing:{slot:1, link:0, age:0, move:{total:24}} })
    assert.equal(motion.stats().clip,'Bound_Q')
    motion.pose(1/60, .5, 'Idle', 0, true)
    assert.equal(motion.stats().clip, 'Mixamo_Baked_Idle')
    movingRig.dispose()

    const bytes = await glb({ vrm: format === 'vrm' }), item = declaration(bytes, format)
    const bloom = new Set(), normal = new Texture()
    let borrowedDisposed = false
    normal.addEventListener('dispose', () => { borrowedDisposed = true })
    const template = new MeshStandardMaterial({ normalMap: normal })
    const asset = await parseHeroAsset('gus', item, bytes, { steel: template, bloom })
    const [armor, eyes] = [...asset.materials].map(m => (assert(m instanceof MeshStandardMaterial), m))
    assert.equal(armor.emissiveIntensity, 0)
    assert.equal(armor.color.getHex(), 0x262c38)
    assert.equal(armor.normalMap, normal)
    assert(armor.normalScale.x >= .75)
    assert(eyes.emissiveIntensity > 0 && bloom.size === 1)
    assert([...bloom][0] instanceof SkinnedMesh)
    assert.equal(asset.textures.size, 1)
    assert(asset.textures.has(armor.map) && !asset.textures.has(normal))
    const held = armor.map.image
    const bounds = new Box3().setFromObject(asset.object, true)
    assert(Math.abs(bounds.min.y) < 1e-6 && Math.abs(bounds.max.y - 1.86) < 1e-6)
    const joint = asset.object.getObjectByName('hips')
    assert(joint && Math.abs(joint.quaternion.z) < 1e-6)
    asset.mixer.clipAction(asset.clips.get('Idle')).play()
    asset.update(.5)
    assert(Math.abs(joint.quaternion.z - Math.sin(Math.PI / 8)) < 1e-5)
    asset.dispose()
    assert.equal(bloom.size, 0)
    assert(held.closed && !borrowedDisposed)
    asset.dispose()
  }
  console.log('Hero loader passed: verified embedded GLB and VRM/MToon, baked joint motion, selective bloom, PBR texture ownership, planted scale, and rejection gates.')
} finally {
  globalThis.fetch = nativeFetch
  delete globalThis.createImageBitmap
  delete globalThis.ImageBitmap
  delete globalThis.self
}
