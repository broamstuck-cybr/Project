import { createDistricts, weather } from './climate.ts'
import { coastDetail, coastStatus } from './coast-pbr.ts'
import { loadLandmarks, connectLandmarks } from './landmarkLoader.ts'
import { createViewerStudio } from './studio.ts'
import { modelCatalog, readModelFile } from './modelCatalog.ts'
import { foliageLOD } from './foliage.ts'
import { scene, T, readKit, ticks, plan, regions } from './kit.ts'
import { cameraArm } from './boom.ts'
import { actor } from './cast.ts'
import { takeIndex } from './cinema.ts'
import { Game } from './game.ts'
import { settings } from './state.ts'
import { shell } from './shell.ts'
import kitURL from './kit/coastal.glb?url'
import { buildWorld } from './world.ts'
import {
  atmosphere,
  lighting,
  gi,
  mirror,
  post,
  clock,
  setSkyHour,
  bounce,
  rainPools,
  wind,
  sun,
  activeFar,
} from './atmosphere.ts'
const canvas = document.querySelector('canvas')!
const renderer = new T.WebGLRenderer({
  canvas,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true,
})
renderer.info.autoReset = false
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
renderer.shadowMap.autoUpdate = false
renderer.shadowMap.needsUpdate = true
const camera = new T.PerspectiveCamera(50, innerWidth / innerHeight, 0.055, 550)
function startupFailure(title: string, error: unknown): never {
  const overlay = document.querySelector('#loading')
  if (overlay) {
    overlay.setAttribute('role','alert')
    overlay.querySelector('strong')!.textContent = title
    const detail = overlay.querySelector('span')
    if (detail) detail.textContent = String(error).slice(0,145) + ' · Check the local installation and reload.'
  }
  throw error
}
const catalogue = await modelCatalog().catch(error => startupFailure('Model catalogue unavailable', error))
readKit(await (await fetch(kitURL)).arrayBuffer())
buildWorld()
const landmarks = await loadLandmarks(catalogue,readModelFile)
const air = atmosphere()
const districts=createDistricts()
lighting()
// Capture the real procedural sky and ocean when the selected hour changes, outside the per-frame mirror pass.
const horizon = new T.Scene()
horizon.add(air.sky.clone(), air.sea.clone())
const env = new T.WebGLCubeRenderTarget(128, {
  type: T.HalfFloatType,
  generateMipmaps: true,
  minFilter: T.LinearMipmapLinearFilter,
})
const envCam = new T.CubeCamera(0.1, 530, env)
envCam.position.set(0, 5, 0)
let skyHour = -1, currentWeather = ''
function updateIBL(hour: number) {
  if (skyHour === hour) return
  setSkyHour(hour,settings.Weather)
  envCam.update(renderer, horizon)
  scene.environment = env.texture
  skyHour = hour
  water.invalidate()
  renderer.shadowMap.needsUpdate = true
}
await coastDetail(settings['Terrain detail']).catch(async () => {
  settings['Terrain detail'] = '2K'
  await coastDetail('2K')
})
const connect = await gi()
connectLandmarks(connect)
const water = mirror(air.sea)
const leaves = foliageLOD()
// An invalid installed hero is not silently replaced or an endless spinner.
const team = await Promise.all([actor(0, connect), actor(1, connect)])
  .catch(error => startupFailure('Model could not open',error))
team.forEach((c, i) => c.root.position.set(i ? 0.63 : -0.63, 0, 9.24))
const key = new T.DirectionalLight(0xffead3, 0.61)
key.position.set(-4, 7, 6)
scene.add(key)
const { composer, bloom, aa, sharp, medium } = post(renderer, camera)
const game = new Game(camera, team, await cameraArm())
const studio = createViewerStudio(scene, {
  anchor: new T.Vector3(0,9.2,27.32), facing: -2.73,
  subjects: team.map(c=>c.root), pedestal: game.pedestal, backdrop: [],
})
if (import.meta.hot) import.meta.hot.dispose(() => {
  studio.dispose()
  game.bow.dispose()
})
const resize = () => {
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * settings['Render scale'])
  renderer.setSize(innerWidth, innerHeight)
  composer.setSize(innerWidth, innerHeight)
  water.resize(canvas.width,canvas.height,settings.Preset==='High')
}
game.apply = () => {
  water.invalidate()
  coastDetail(settings['Terrain detail']).catch(() => game.note('Coastal texture set unavailable'))
  resize()
  renderer.toneMappingExposure = settings.Exposure
  bloom.intensity = settings.Bloom
  aa.enabled = settings.SMAA
  sharp.uniforms.get('amount')!.value = settings.Sharpness
  bounce.value = +settings['Bounced light']
  const climate=weather(settings.Weather)
  if (currentWeather!==settings.Weather) { skyHour=-1; currentWeather=settings.Weather }
  rainPools.value = +settings['Rain pools']*climate.wet
  wind.value = +settings.Wind
  water.ocean.visible = settings.Reflections
  water.wet.visible = settings.Reflections && rainPools.value>0
  air.petals.visible = settings.Petals
  renderer.shadowMap.enabled = settings.Shadows
  sun.shadow.mapSize.setScalar(+settings['Shadow atlas'])
  if (sun.shadow.map && sun.shadow.map.width !== +settings['Shadow atlas']) {
    sun.shadow.map.dispose()
    sun.shadow.map = null
  }
  renderer.shadowMap.needsUpdate = true
  medium.contact=settings['Contact shadows']
  medium.shafts=settings['Light shafts']&&settings.Shadows
  medium.enabled=medium.shafts||medium.contact
  medium.density=settings.Atmosphere*climate.mist
  ;(scene.fog as T.FogExp2).density = medium.density
  camera.far = activeFar.value = settings['View distance']
  camera.updateProjectionMatrix()
  game.dist = settings['Follow distance']
}
game.apply()
addEventListener('resize', resize)
const hud = shell(game, canvas)
let movie = false
function probe(id: keyof typeof plan.views) {
  game.mode = 'probe'
  game.paint()
  movie = String(id) === 'intro'
  if (movie) { game.introStart = 0; return }
  team.forEach((c, i) => {
    c.root.visible = true
    c.root.position.set(i ? 0.86 : -0.86, 0, 9.24)
    c.root.rotation.y = 0
  })
  if (String(id) === 'cast') {
    camera.fov = 35
    camera.position.set(0.65, 1.34, 10.97)
    camera.lookAt(0.64, 1.29, 9.29)
    camera.updateProjectionMatrix()
    return
  }
  const [a, b, fov] = plan.views[id] as [number[], number[], number]
  camera.fov = fov
  camera.position.fromArray(a)
  camera.lookAt(new T.Vector3().fromArray(b))
  camera.updateProjectionMatrix()
}

const gl = renderer.getContext()
function audit() {
  let videos = 0,
    blocked = 0
  const inspect = (t: unknown) => {
    if (!(t instanceof T.Texture)) return
    if (t.image instanceof HTMLVideoElement || t.constructor.name.includes('Video')) videos++
    if ((t.image?.src || '').split('/').includes('refs')) blocked++
  }
  scene.traverse((o) => {
    if (o instanceof T.Mesh)
      for (const m of [o.material].flat()) {
        Object.values(m).forEach(inspect)
        if (m.uniforms)
          Object.values(m.uniforms as Record<string, T.Uniform>).forEach((u) => inspect(u.value))
      }
  })
  inspect(scene.background)
  inspect(scene.environment)
  return {
    regions,
    climate: { weather:settings.Weather, wet:rainPools.value, shafts:medium.shafts,
      contact:medium.contact, mist:medium.density, hour:game.hour, bounce:bounce.value },
    modelFiles: [...catalogue],
    terrain: coastStatus(),
    mirror: water.stats(),
    landmarks,
    heroes: team.map(c=>({ name:c.root.name,source:c.source,state:c.motion.state,clips:c.motion.clips,rejected:c.rejected })),

    bladeTrail: game.slash.visible,
    arrows: game.bow.root.visible ? game.bow.shots.filter(s => s.mesh.visible).length : 0,
    mode: game.mode,
    hero: team[game.active]!.root.name,
    skinnedBones: team[game.active]!.rig.size,
    drawCalls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    gl: gl.getError(),
    noVideoTextures: !videos,
    noRefsLoadedAsTextures: !blocked,
    device: gl.getParameter(
      gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER,
    ),
  }
}
let completedFrames = 0
function frameStats() {
  const { calls, triangles } = renderer.info.render
  return { frames: completedFrames, calls, triangles, manual, preset: settings.Preset, scale: settings['Render scale'] }
}
let lastShadow = -1
let lastMode = '', lastCast = -1, lastCut = -1, wasMoving = false
const shadowPosition = new T.Vector3()

const manual = new URLSearchParams(location.search).has('manual')
function frame(t: number) {
  const filming = game.mode === 'probe' && movie
  if (game.mode !== 'probe' || filming) game.update(t, manual, filming)
  clock.value = t
  updateIBL(game.hour)
  ticks.forEach((fn) => fn(t))
  if (game.mode === 'probe' && !filming) team.forEach((c) => c.pose(t, 0, false, 0, 0, false))
  // Cached static lighting must not leave a phantom on the terrace or lose a landing shadow.
  const cut = filming || game.mode === 'intro' ? takeIndex(t - game.introStart) : -1
  const mask = Number(team[0]!.root.visible) | (Number(team[1]!.root.visible) << 1)
  const active = team[game.active]!.root
  const moving = game.speed > 0 || game.elevation > 0 || game.swing > game.actionTime || game.wave >= 0
  const displaced = shadowPosition.distanceToSquared(active.position) > 0.4
  const change = game.mode !== lastMode || lastCast !== mask || lastCut !== cut ||
    displaced || (wasMoving && !moving) || t < lastShadow
  if (settings.Shadows && (change || (moving && t - lastShadow >= 0.1))) {
    renderer.shadowMap.needsUpdate = true
    lastShadow = t
    shadowPosition.copy(active.position)
  }
  lastCast = mask
  lastCut = cut
  lastMode = game.mode
  wasMoving = moving
  leaves(camera, canvas.height, water.ocean.visible)
  // Retain a readable warm key on the seaward inspection platform.
  const viewing = game.mode === 'heroes' || game.mode === 'system'
  if (studio.update(camera,viewing,{
    time:t, reflection: settings.Reflections && rainPools.value>0, reducedMotion: settings['Reduced motion'],
    shadows: settings.Shadows,
  })) renderer.shadowMap.needsUpdate = true
  key.position.set(-4, 7, 6)
  key.intensity = viewing ? .61 : .152
  districts(camera.position,settings.Wind?t:0,settings.Petals)
  hud()
  renderer.info.reset()
  water.beginFrame(camera,t)
  composer.render(1 / 60)
  completedFrames++
}
frame(0)
const loading = document.getElementById('loading')
if (loading) {
  if (manual) loading.remove()
  else {
    loading.style.opacity = '0'
    window.setTimeout(() => loading.remove(), 480)
  }
}
Object.assign(window, { game, camera, __HUB_FRAME__: frameStats, __GAME_AUDIT__: audit, __SET_CAMERA_PROBE__: probe, frame })
if (!manual) {
  const start = performance.now()
  renderer.setAnimationLoop(() => frame((performance.now() - start) / 1000))
}
