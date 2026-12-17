import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import sharp from 'sharp'
import { Box3, Matrix4, Vector3, Mesh } from 'three'
import { lights, paths, plan, readKit, scene, ticks } from '../src/hub/kit.ts'
import { buildWorld, ground } from '../src/hub/world.ts'
import { siteFrame, sites, socketPosition, zones } from '../src/hub/landmarkLayout.ts'
import { connectLandmarks, loadLandmarks, validateLandmark } from '../src/hub/landmarkLoader.ts'

const file = readFileSync(new URL('./fixtures/landmark-pier.glb', import.meta.url))
const pier = Uint8Array.from(file).buffer
const count = file.readUInt32LE(12)
const doc = JSON.parse(file.subarray(20, 20 + count).toString())
const buf = file.subarray(28 + count)

function alter(change, bin = buf) {
  const json = structuredClone(doc)
  change(json)
  const raw = Buffer.from(JSON.stringify(json))
  const hdr = Buffer.alloc(20)
  const len = Math.ceil(raw.length / 4) * 4
  const chunk = Buffer.alloc(8)
  hdr.write('glTF')
  hdr.writeUInt32LE(2, 4)
  hdr.writeUInt32LE(len + bin.length + 28, 8)
  hdr.writeUInt32LE(len, 12)
  hdr.write('JSON', 16)
  chunk.writeUInt32LE(bin.length)
  chunk.write('BIN\x00', 4)
  return Uint8Array.from(Buffer.concat([hdr, raw, Buffer.alloc(len - raw.length, 32), chunk, bin])).buffer
}

validateLandmark(pier)
assert.throws(() => validateLandmark(pier.slice(0, 20)), /invalid GLB2/)
assert.throws(() => validateLandmark(new ArrayBuffer(16 * 1024 * 1024 + 1)), /16 MiB/)
for (const uri of ['../refs/cinema/frame.png', 'https://example.invalid/texture.png', 'data:image/png;base64,AAAA']) {
  assert.throws(() => validateLandmark(alter(j => j.images = [{ uri }])), /non-embedded resource/)
}
assert.throws(() => validateLandmark(alter(j => {
  j.images = [{ mimeType:'video/mp4', bufferView:0 }]
})), /non-embedded resource/)
assert.throws(() => validateLandmark(alter(j => j.extensionsUsed = ['KHR_draco_mesh_compression'])), /extension/)
assert.throws(() => validateLandmark(alter(j => { j.nodes[1].children = [0] })), /non-tree/)
assert.throws(() => validateLandmark(alter(j => {
  j.meshes[0].primitives = Array.from({ length: 25 }, () => j.meshes[0].primitives[0])
})), /24 draw calls/)
assert.throws(() => validateLandmark(alter(j => {
  j.accessors[0].count = 300_003
})), /structural budget/)
assert.throws(() => validateLandmark(alter(j => {
  j.nodes[2].children = [1]
})), /childless Empty/)
const png = Buffer.alloc(24)
png.writeUInt32BE(0x89504e47)
png.writeUInt32BE(0x0d0a1a0a, 4)
png.write('IHDR',12)
png.writeUInt32BE(8192,16)
png.writeUInt32BE(128,20)
function imageVariant(image) {
  return alter(j => {
    j.bufferViews.push({ buffer: 0, byteOffset: buf.length, byteLength: image.length })
    j.images = [{ mimeType: 'image/png', bufferView: 1 }]
    j.buffers[0].byteLength += image.length
  }, Buffer.concat([buf, image, Buffer.alloc((4 - image.length % 4) % 4)]))
}
assert.throws(() => validateLandmark(imageVariant(png)), /exceeds 4K/)
// Header-only PNG with legal dimensions still fails decode.
png.writeUInt32BE(1, 16)
png.writeUInt32BE(1, 20)
const corruptTexture = imageVariant(png)
assert.equal(validateLandmark(corruptTexture).pixels, 1)
const marker = (j, name, translation) => {
  j.nodes[0].children.push(j.nodes.length)
  j.nodes.push({ name, translation })
}
assert.throws(() => validateLandmark(alter(j => {
  marker(j, 'Socket_Rings', [0, 1, 2])
  marker(j, 'Socket_Rings', [0, 1, 2])
})), /unique/)

readKit(Uint8Array.from(readFileSync('src/hub/kit/coastal.glb')).buffer)
buildWorld()
const fixtureHeights = { portal: 18.5, observatory: 34.5, hero_pavilion: 12.5, ruins: 5.4, forge: 7.4, cafe: 7, pergola: 4.8 }
const original = new Map(sites.map(site => [site, scene.getObjectByName(site)]))
const colliders = paths.map(x => x.inv.toArray())
const landing = zones.map(x => ground(...x.pos))
const lanterns = lights.map(x => [...x])
const keys = new Set(sites.map(s => 'landmarks/' + plan[s].asset + '.glb'))

const statuses = await loadLandmarks(new Set(['landmarks/portal.vrm', 'refs/moon.png']), () => assert.fail('unexpected file read'))
assert.deepEqual(Object.fromEntries(statuses.map(({ id, height }) => [id,height])), fixtureHeights)
assert(statuses.every(status => status.status === 'absent'))
assert(sites.every(site => scene.getObjectByName(site) === original.get(site)))

const rings = socketPosition('rift', 'Rings')
const before = [...rings]
const attack = await loadLandmarks(keys, k => {
  // A mixture of sound container headers with displaced/unknown sockets, partial
  // reads and missing approved files; none may hide the fallback or move VFX.
  if (k.endsWith('portal.glb')) return alter(j => marker(j, 'Socket_Rings', [1.3, 50, -.76]))
  if (k.endsWith('observatory.glb')) return alter(j => marker(j, 'Socket_Unknown', [1.3,4,-.76]))
  if (k.endsWith('hero_pavilion.glb')) throw Error('arbitrary I/O failure from reader')
  if (k.endsWith('ruins.glb')) return alter(j => j.nodes[2].translation[1] = 11)
  if (k.endsWith('forge.glb')) return alter(j => j.nodes[2].translation[0] = 92)
  if (k.endsWith('pergola.glb')) return corruptTexture
  return pier.slice(0, 14)
}, {
  headless: true,
  async checkImage(encoded) {
    await sharp(encoded, { limitInputPixels: 4096 * 4096, failOn: 'warning' }).resize(1, 1).toBuffer()
  },
})
assert(attack.every(status => status.status === 'rejected' && status.reason))
assert.match(attack.find(row => row.id === 'forge').reason, /implausible normalized dimensions/)
assert.match(attack.find(row => row.id === 'pergola').reason, /could not decode landmark image/)
assert.deepEqual(rings, before)
assert(sites.every(site => scene.getObjectByName(site) === original.get(site)))

const slot = new Set(keys)
slot.add('landmarks/../refs/cinema.png')
const reads = []
const need = .03
const scale = plan.rift.height / (doc.accessors[0].max[1] - doc.nodes[2].translation[1])
const portal = alter(j => marker(j, 'Socket_Rings', [
  1.3 + need / scale, doc.nodes[2].translation[1] + 11 / scale, -.76,
]))
const installed = await loadLandmarks(slot, key => {
  assert(keys.has(key), 'unlisted file')
  reads.push(key)
  return key.endsWith('portal.glb') ? portal : pier
}, { headless: true })
assert.equal(reads.length, 7)
assert(installed.every(row => row.status === 'loaded'), JSON.stringify(installed))
assert.deepEqual(installed[0].sockets, ['Rings'])
scene.updateMatrixWorld(true)
const matches = (a, b) => assert(Math.abs(a - b) < 1e-4, a + ' != ' + b)
for (const { site, id, height } of installed) {
  assert.equal(scene.getObjectByName(site), undefined)
  const node = scene.getObjectByName('Drop-in ' + id)
  assert(node)
  const expected = new Vector3().setFromMatrixPosition(siteFrame(site))
  const base = node.getObjectByName('SiteBase').getWorldPosition(new Vector3())
  base.toArray().forEach((v, i) => matches(v, expected.toArray()[i]))
  const bounds = new Box3().setFromObject(node, true)
  matches(bounds.max.y - base.y, height)
  assert(bounds.min.y < -.1) // Explicit SiteBase preserves buried foundation.
  const yaw = new Matrix4().makeRotationFromQuaternion(node.quaternion)
  matches(yaw.elements[8], Math.sin(plan[site].yaw))
  node.traverse(o => {
    if (o instanceof Mesh) assert(o.castShadow && o.receiveShadow && o.userData.landmarkDrop === site)
  })
}
const gi = []
connectLandmarks((m, kind) => gi.push([m.name, kind]))
assert.equal(gi.length, 7)
assert(gi.every(([name, kind]) => name === 'Masonry' && kind === -2))
const authored = scene.getObjectByName('Socket_Rings').getWorldPosition(new Vector3())
matches(rings[0], before[0] + need)
authored.toArray().forEach((v,i) => matches(v, rings[i]))
ticks.forEach(fn => fn(1.5))
assert.equal(scene.children.filter(o => o.name === 'kinetic' && Math.abs(o.position.y - 11) < 0.01)
  .filter(o => Math.abs(o.position.x - rings[0]) < 1e-4 && Math.abs(o.position.z - rings[2]) < 1e-4).length, 2)
assert(scene.getObjectByName('causeway'), 'existing walkable bridge retained')
assert.deepEqual(lights, lanterns)
assert.deepEqual(paths.map(x => x.inv.toArray()), colliders)
assert.deepEqual(zones.map(x => ground(...x.pos)), landing)
console.log('Verified all seven drop-ins, both fallback paths, GLB limits, normalized bounds/bases, socket binding, GI/material handoff and unchanged colliders.')
