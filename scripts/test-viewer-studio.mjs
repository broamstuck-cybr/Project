import { strict as assert } from 'node:assert'
import * as T from 'three'
import { createViewerStudio } from '../src/hub/studio.ts'

const scene = new T.Scene()
const floorY = 9.2, anchor = new T.Vector3(0, floorY, 27.32)
const facing = -2.73
const camera = new T.PerspectiveCamera(36, 1280 / 720, .055, 550)
const playerLayer = camera.layers.mask
const roxie = new T.Group(), gus = new T.Group(), plinth = new T.Group(), air = new T.Group()
const existingMirror = new T.Object3D(), world = new T.Object3D()
existingMirror.isReflector = true
air.add(existingMirror)
scene.add(roxie, gus, plinth, air, world)
const material = new T.MeshStandardMaterial({ roughness: .55 })
const rigPart = new T.Mesh(new T.BufferGeometry(), material)
roxie.add(rigPart)
const studio = createViewerStudio(scene, { anchor, facing, subjects: [roxie, gus], pedestal: plinth, backdrop: [air] })
const root = scene.getObjectByName('Sanctuary · tidal terrace')
const wet = root.getObjectByName('live studio puddles')
const bokeh = root.getObjectByName('depth-focused lantern apertures')
const stageTarget = wet.getRenderTarget()
const lights = root.children.filter(o => o instanceof T.DirectionalLight)
assert.deepEqual(lights.map(o => o.castShadow), [true, false, false])
assert.equal(stageTarget.width, 384)
assert.equal(stageTarget.height, 216)
assert.equal(stageTarget.samples, 0)
assert.equal(root.visible, false)
assert.equal(wet.visible, false)
assert.equal(material.roughness, .55)
assert.equal(material.emissive.getHex(), 0)
assert.equal(camera.layers.mask, playerLayer)
const defaults = { time: 8, reflection: true }
assert.ok(studio.update(camera, true, defaults))
for (const o of [roxie, gus, rigPart, plinth, air, bokeh, ...lights]) {
  assert.ok(o.layers.test(camera.layers))
}
for (const o of [world, existingMirror]) assert.ok(!o.layers.test(camera.layers))
assert.equal(wet.material.uniforms.tDiffuse.value, stageTarget.texture)
assert.ok(stageTarget.texture.isRenderTargetTexture)
assert.equal(wet.visible, true)
assert.equal(wet.getRenderTarget(), stageTarget)
assert.equal(studio.update(camera, true, { ...defaults, time: 8.0625, reflection: false }), false)
assert.equal(wet.visible, false)
assert.ok(studio.update(camera, true, { ...defaults, time: 8.125, reducedMotion: true }))
assert.equal(bokeh.material.uniforms.elapsed.value, 0)
assert.equal(wet.material.uniforms.elapsed.value, 0)
assert.equal(studio.update(camera, true, { ...defaults, time: 8.14, shadows: false }), false)
assert.equal(lights[0].castShadow, false)
assert.ok(studio.update(camera, true, { ...defaults, time: 8.15 }))

// Both meshes are live, with no borrowed material state; a later replacement gets the same layer mask.
const replacement = new T.Group(), bone = new T.Bone()
replacement.layers.enable(6)
replacement.add(bone)
gus.add(replacement)
for (const o of [replacement, bone]) assert.ok(o.layers.test(camera.layers))
gus.remove(replacement)
assert.equal(replacement.layers.mask, playerLayer | (1 << 6))
assert.equal(bone.layers.mask, playerLayer)
gus.add(replacement)

// Exercise the actual planar callback with a CPU command recorder, not a fabricated second image.
const offset = 3.43 * Math.tan(18 * Math.PI / 180) * camera.aspect * .362
const orient = new T.Matrix4().makeRotationY(facing)
camera.position.copy(new T.Vector3(-offset, 1.122, 3.43).applyMatrix4(orient).add(anchor))
camera.lookAt(new T.Vector3(-offset, .925, 0).applyMatrix4(orient).add(anchor))
camera.updateMatrixWorld()
scene.updateMatrixWorld()
const reflectionCamera = wet.getReflectionCamera(camera)
const previousMirrorLayer = reflectionCamera.layers.mask
const composerTarget = new T.WebGLRenderTarget(1280, 720)
let target = composerTarget, activeFace = 0, activeMip = 0, passes = 0, fail = false
const renderer = {
  getRenderTarget: () => target, getActiveCubeFace: () => activeFace, getActiveMipmapLevel: () => activeMip,
  setRenderTarget(next, face = 0, mip = 0) { target = next; activeFace = face; activeMip = mip },
  state: { buffers: { depth: { setMask() {} } }, viewport() {} },
  shadowMap: { autoUpdate: false }, xr: { enabled: true }, autoClear: true,
  render(s, reflected) {
    passes++
    assert.equal(s, scene)
    assert.equal(reflected, reflectionCamera)
    assert.equal(wet.visible, false)
    assert.equal(target, stageTarget)
    assert.ok(Math.abs(reflected.position.y - (2 * (floorY + .008) - camera.position.y)) < 1e-8)
    assert.ok(reflected.projectionMatrix.elements.every(Number.isFinite))
    for (const o of [rigPart, bone, plinth, ...lights]) assert.ok(o.layers.test(reflected.layers))
    for (const o of [wet, world, existingMirror, air, bokeh]) assert.ok(!o.layers.test(reflected.layers))
    if (fail) throw new Error('test render interruption')
  },
}
const drawPuddle = input => wet.onBeforeRender(renderer, scene, input, wet.geometry, wet.material, null)
drawPuddle(new T.PerspectiveCamera())
assert.equal(passes, 0)
drawPuddle(camera)
assert.equal(passes, 1)
assert.equal(reflectionCamera.layers.mask, previousMirrorLayer)
assert.equal(target, composerTarget)
assert.ok(renderer.xr.enabled)
assert.ok(!renderer.shadowMap.autoUpdate)
fail = true
assert.throws(() => drawPuddle(camera), /test render interruption/)
assert.equal(reflectionCamera.layers.mask, previousMirrorLayer)
assert.equal(target, composerTarget)
assert.ok(renderer.xr.enabled)
assert.ok(wet.visible)

const pts = wet.geometry.attributes.position
const ndc = new T.Vector3()
let onCamera = 0
for (let i = 0; i < pts.count; i++) {
  ndc.fromBufferAttribute(pts, i).applyMatrix4(wet.matrixWorld).project(camera)
  if (ndc.x > -.20 && ndc.x < 1. && ndc.y > -1. && ndc.y < 1.) onCamera++
}
assert.ok(onCamera > 0, 'the wet apron cannot sit entirely below the full-body crop')

// Replacing the render camera or leaving the viewer restores the ordinary play mask.
const alternate = new T.PerspectiveCamera()
alternate.layers.enable(7)
const alternateMask = alternate.layers.mask
studio.update(alternate, true, defaults)
assert.equal(camera.layers.mask, playerLayer)
studio.update(alternate, false, defaults)
assert.equal(alternate.layers.mask, alternateMask)
assert.equal(wet.visible, false)
assert.equal(root.visible, false)

let disposeCount = 0
for (const resource of [stageTarget, wet.geometry, bokeh.material, bokeh]) {
  resource.addEventListener('dispose', () => disposeCount++)
}
studio.update(camera, true, defaults)
studio.dispose()
studio.dispose()
assert.equal(disposeCount, 4)
assert.equal(camera.layers.mask, playerLayer)
assert.equal(studio.update(camera, true, defaults), false)
assert.equal(root.parent, null)
for (const o of [roxie, gus, rigPart, bone, plinth, air]) assert.equal(o.layers.mask, playerLayer)
assert.equal(replacement.layers.mask, playerLayer | (1 << 6))
assert.equal(rigPart.material, material)
composerTarget.dispose()
console.log('Viewer Studio: isolated modes, live planar geometry, bounded target, interruption, model hot-swap, and GPU-resource disposal hooks checked (CPU)')
