import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { SHOTS, assertIndependentPairs, blockedPath, canonicalPath, inspectRequest, inspectResponse, validateAudit } from './cinema-capture.mjs'

const origin = 'http://127.0.0.1:3300'
const files = new Set(['/assets/hero-a1.png', '/assets/environment-a2.hdr', '/assets/index-a3.js', '/lighting/meta.json'])
const request = (name, type = 'image') => inspectRequest(origin + name, type, origin, files)
test('production paths allowed; offline plates, video and malformed or unregistered paths blocked', () => {
  assert.equal(request('/?review', 'document'), '/')
  assert.equal(request('/assets/hero-a1.png'), '/assets/hero-a1.png')
  assert.equal(request('/assets/environment-a2.hdr', 'fetch'), '/assets/environment-a2.hdr')
  assert.equal(request('/lighting/meta.json', 'fetch'), '/lighting/meta.json')
  assert(blockedPath('/assets/01_establishing_moonpass-a245.png'))
  assert(blockedPath('/media/example.mp4'))
  assert(blockedPath('/assets/animation.M3U8'))
  assert.throws(() => request('/%2572efs/cinema/fixture.png'), /Forbidden/)
  assert.throws(() => request('/assets/01_establishing_moonpass-a245.png'), /Forbidden/)
  assert.throws(() => request('/assets/hero-a1.png', 'media'), /media/)
  assert.throws(() => request('/assets/hero-a1.png?fake=1'), /Unregistered/)
  assert.throws(() => request('/assets/unregistered.png'), /Unregistered/)
  assert.throws(() => request('/x/%252e%252e/assets/hero-a1.png'), /Noncanonical/)
  assert.throws(() => request('/x/%2e%2e/assets/hero-a1.png'), /Noncanonical/)
  assert.throws(() => request('/assets%2f..%5crefs/fixture.png'), /Unexpected/)
  assert.throws(() => canonicalPath('/%zz'), URIError)
  assert.throws(() => inspectRequest('https://example.invalid/texture.png', 'image', origin, files), /another origin/)
})
test('response MIME checked independently of misleading aliases; redirects blocked', () => {
  const response = { status: 200, type: 'image', path: '/assets/hero-a1.png', contentType: 'image/png' }
  assert.equal(inspectResponse(response), 'image/png')
  assert.equal(inspectResponse({ ...response, type: 'fetch', path: '/assets/environment-a2.hdr', contentType: 'application/octet-stream' }), 'application/octet-stream')
  assert.throws(() => inspectResponse({ ...response, contentType: 'video/mp4' }), /forbidden/)
  assert.throws(() => inspectResponse({ ...response, contentType: 'application/vnd.apple.mpegurl' }), /forbidden/)
  assert.throws(() => inspectResponse({ ...response, contentType: 'text/html' }), /Unexpected image MIME/)
  assert.throws(() => inspectResponse({ ...response, status: 302, redirect: '/refs/fixture' }), /redirect/)
  assert.throws(() => inspectResponse({ ...response, redirect: '/anything' }), /redirect/)
  assert.throws(() => inspectResponse({ ...response, status: 404 }), /status/)
})
test('audit fail-closed against omitted flags, stale frame, embedded source and empty metric claims', () => {
  const good = { nativeResolution: true, shadowsEnabled: true, postProcessingEnabled: true, noRefsLoadedAsTextures: true,
    noVideoTextures: true, unusedManifestAssets: 0, webglErrors: 0, consoleErrors: 0, forbidden: [], bounced: 1,
    probeName: 'cine_prop', frame: 3, exposureEV: -0.3, drawCalls: 100, triangles: 2000, detail: { authored: 31, active: 12 },
    camera: { position: [1, 2, 3], target: [0, 1, 0], quaternion: [0, 0, 0, 1], fov: 45 },
    textureAudit: { textures: 6, materials: 2, shaderUniforms: 3, generated: 4, verified: 2, unapproved: 0 } }
  assert.equal(validateAudit(good, 'cine_prop', 2), good)
  assert.throws(() => validateAudit({ ...good, noVideoTextures: undefined }, 'cine_prop'), /noVideoTextures/)
  assert.throws(() => validateAudit({ ...good, noRefsLoadedAsTextures: false }, 'cine_prop'), /noRefsLoadedAsTextures/)
  assert.throws(() => validateAudit({ ...good, forbidden: ['mock-reference'] }, 'cine_prop'), /forbidden source/)
  assert.throws(() => validateAudit(good, 'cine_prop', 3), /No new real render/)
  assert.throws(() => validateAudit(good, 'cine_gus'), /exact probe/)
  assert.throws(() => validateAudit({ ...good, drawCalls: 0 }, 'cine_prop'), /drawCalls/)
  assert.throws(() => validateAudit({ ...good, textureAudit: { ...good.textureAudit, unapproved: 1 } }, 'cine_prop'), /Unapproved/)
})
test('all five pairs must be present with independent byte and decoded pixel hashes', () => {
  const hash = s => createHash('sha256').update(s).digest('hex')
  const pair = SHOTS.map(([name, probe]) => ({ probe,
    reference: { sha256: hash(name), pixelSha256: hash('pixels:' + name) },
    render: { sha256: hash(probe), pixelSha256: hash('pixels:' + probe) } }))
  assertIndependentPairs(pair)
  assert.throws(() => assertIndependentPairs(pair.slice(0, 4)), /Incomplete/)
  const byteCopy = structuredClone(pair)
  byteCopy[0].render.sha256 = byteCopy[4].reference.sha256
  assert.throws(() => assertIndependentPairs(byteCopy), /Duplicate/)
  const decodedCopy = structuredClone(pair)
  decodedCopy[1].render.pixelSha256 = decodedCopy[0].reference.pixelSha256
  assert.throws(() => assertIndependentPairs(decodedCopy), /Duplicate/)
})
test('embedded model textures require a manifest-pinned parent and byte-identical live responses',async()=>{
  const {glb}=await import('./fixture-hero.mjs')
  const {imagesInModel,embeddedGate}=await import('./embedded-images.mjs')
  const sum=bytes=>createHash('sha256').update(bytes).digest('hex')
  const bytes=Buffer.from(await glb()),bad=Buffer.from(await glb({unsafe:true}))
  await assert.rejects(imagesInModel(bytes,'0'.repeat(64)),/digest/)
  await assert.rejects(imagesInModel(bad,sum(bad)),/external image/)
  const images=await imagesInModel(bytes,sum(bytes))
  assert.equal(images.length,1)
  const url='blob:'+origin+'/3defa2bb-8764-42f9-8a76-4d29ffe60473'
  const gate=embeddedGate(origin,images)
  assert.throws(()=>embeddedGate(origin,[]).check(url,'fetch'),/source/)
  assert.throws(()=>gate.check(url.replace(origin,'https://example.invalid'),'fetch'),/source/)
  assert.throws(()=>gate.check(url+'?media=true','fetch'),/source/)
  assert.throws(()=>gate.check(url,'media'),/type/)
  const req={url:()=>url,resourceType:()=>'fetch',redirectedFrom:()=>null,method:()=>'GET'}
  const reply={url:req.url,request:()=>req,headers:()=>({'content-type':'image/png'}),status:()=>200,body:async()=>bad}
  assert(gate.request(req))
  assert(gate.response(reply))
  await assert.rejects(gate.finish(),/Unregistered image bytes/)
})
