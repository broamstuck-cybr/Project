import { createOffshore } from './offshore.ts'
import { chapters } from './campaign.ts'
import { streamDistricts } from './stream.ts'
import { audioReport,updateSoundscape } from './soundscape.ts'
import { residents,harborVisits } from './calendar.ts'
import { hydrology,footsteps } from './tide.ts'
import { clock24,createWeather } from './weather.ts'
import { createDistricts } from './climate.ts'
import { coastDetail, coastStatus } from './coast-pbr.ts'
import { loadLandmarks, connectLandmarks } from './landmarkLoader.ts'
import { createViewerStudio } from './studio.ts'
import { modelCatalog, readModelFile } from './modelCatalog.ts'
import { foliageLOD } from './foliage.ts'
import { scenery,staticLayer } from './scenery.ts'
import { scene, T, readKit, ticks, plan, regions } from './kit.ts'
import { cameraArm } from './boom.ts'
import { registerCompanions, atelier } from './company.ts'
import { actor } from './cast.ts'
import { introLenses, takeIndex } from './cinema.ts'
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
  rainPools,roomGain,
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
const manual = new URLSearchParams(location.search).has('manual')
const loadingEl = document.getElementById('loading')
const loadBar = document.getElementById('loading-bar') as HTMLElement | null
const loadNote = document.getElementById('loading-note') as HTMLElement | null
function setLoadStage(pct: number, viText: string, enText: string) {
  if (loadBar) loadBar.style.width = `${pct}%`
  if (loadNote) loadNote.textContent = settings.Language === 'Tiếng Việt' ? viText : enText
}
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
setLoadStage(15, 'Đang dựng kiến trúc ven biển…', 'Building coastal sanctuary…')
const catalogue = await modelCatalog().catch(error => startupFailure('Model catalogue unavailable', error))
readKit(await (await fetch(kitURL)).arrayBuffer())
buildWorld()
setLoadStage(30, 'Đang thắp nắng Vườn Mùa Đông…', 'Lighting the Winter Garden…')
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
const advanceWeather=createWeather()
const footfalls=footsteps()
let skyHour=-1, previousHour=-1, skyCover=-1, previousFrame=-1
let weatherState=advanceWeather(camera.position,0,16.5,'After rain',true,false)
let loadRaf = 0
if (!manual && loadingEl) {
  // Show a sunlit 3D Winter Garden glasshouse camera drifting gently behind the loading glass.
  loadingEl.classList.add('live')
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
  renderer.setSize(innerWidth, innerHeight)
  renderer.toneMappingExposure = settings.Exposure
  const gardenWeather = advanceWeather(camera.position, 0, 16.5, 'Clear', false, settings['Reduced motion'])
  setSkyHour(16.5, gardenWeather)
  envCam.update(renderer, horizon)
  scene.environment = env.texture
  const startTime = performance.now()
  const gardenTick = (now: number) => {
    const t = (now - startTime) * 0.001
    const sway = settings['Reduced motion'] ? 0 : Math.sin(t * 0.28) * 0.65
    clock.value = t
    districts(camera.position, settings.Wind ? t : 0, settings.Petals)
    camera.fov = 46
    camera.position.set(-15.8 + sway * 0.45, 2.38 + Math.cos(t * 0.22) * 0.08, 2.35 + sway)
    camera.lookAt(-20.6, 2.52, 0.55)
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)
    loadRaf = requestAnimationFrame(gardenTick)
  }
  loadRaf = requestAnimationFrame(gardenTick)
}
setLoadStage(52, 'Đang kết nối ánh sáng & mặt nước…', 'Calibrating ocean & reflections…')
function updateIBL(t:number) {
  const dt=previousFrame<0?0:T.MathUtils.clamp(t-previousFrame,0,.25)
  previousFrame=t
  if(settings['Advance time']&&game.mode==='play'&&!document.hidden)
    game.hour=clock24(game.hour+dt*settings['Speed of time']/60)
  const hour=game.hour
  weatherState=advanceWeather(camera.position,t,hour,settings.Weather,manual,settings['Reduced motion'])
  setSkyHour(hour,weatherState)
  wind.value = +settings.Wind * (weatherState.wind ?? 1)
  rainPools.value=+settings['Rain pools']*weatherState.wet
  water.wet.visible=settings.Reflections&&rainPools.value>.001
  medium.density=settings.Atmosphere*weatherState.mist
  ;(scene.fog as T.FogExp2).density=medium.density
  if(Math.abs(hour-previousHour)>.008){
    renderer.shadowMap.needsUpdate=true
    previousHour=hour
  }
  // Regenerate distant IBL only when the sky has visibly changed.
  if(Math.abs(skyHour-hour)<.19&&Math.abs(skyCover-weatherState.cloud)<.08)return
  envCam.update(renderer,horizon)
  scene.environment=env.texture
  skyHour=hour
  skyCover=weatherState.cloud
  water.invalidate()
  background.invalidate()
}
await coastDetail(settings['Terrain detail']).catch(async () => {
  settings['Terrain detail'] = '2K'
  await coastDetail('2K')
})
const connect = await gi()
connectLandmarks(connect)
const promenade=residents(connect)
const visits=harborVisits()
let eventId='',residentCount=0
const water = mirror(air.sea)
const shadowLayer = 30
sun.shadow.camera.layers.enable(shadowLayer)
const leaves = foliageLOD(shadowLayer)
const sceneryLOD = await scenery(shadowLayer)
setLoadStage(76, 'Đang triệu hồi đội hình nhân vật…', 'Loading heroes & animations…')
// An invalid installed hero is not silently replaced or an endless spinner.
registerCompanions(catalogue)
const team = await Promise.all([actor(0, connect), actor(1, connect)])
  .catch(error => startupFailure('Model could not open',error))
team.forEach((c, i) => c.root.position.set(i ? 0.63 : -0.63, 0, 9.24))
const fitted=new WeakSet<T.Object3D>()
function boundCostume(actor:typeof team[number]) {
  if(fitted.has(actor.model)||!actor.source.startsWith('kit/'))return
  fitted.add(actor.model)
  // WHY: A bind-pose mesh box crops moving fingers. Cull the complete 1.8 m body with room for a stride.
  actor.model.updateWorldMatrix(true,true)
  const torso=actor.model.localToWorld(new T.Vector3(0,.94,0))
  actor.model.traverse(part=>{
    if(!(part instanceof T.SkinnedMesh))return
    const radius=2.02/part.matrixWorld.getMaxScaleOnAxis()
    part.boundingSphere=new T.Sphere(part.worldToLocal(torso.clone()),radius)
    part.frustumCulled=true
    const m=part.material
    if(!Array.isArray(m)&&/Face(?:Brow|Mouth|Eye)|_EYE$/i.test(m.name)){
      part.castShadow=false
      m.forceSinglePass=true
    }
  })
}
const key = new T.DirectionalLight(0xffead3, 0.61)
key.position.set(-4, 7, 6)
scene.add(key)
setLoadStage(92, 'Đang hoàn tất sảnh mở đầu…', 'Preparing opening vista…')
const background = staticLayer(renderer,camera,water.ocean.getReflectionCamera(camera),sun,air.sky)
const { composer, bloom, aa, sharp, medium } = post(renderer, camera)
const stream=streamDistricts(medium.visibility,()=>{ water.invalidate(); background.invalidate() })
// WHY: Skipping the opening must show the quay lanterns on the first title frame, and intro scrubbing must never pop right-side lanterns in late.
const [arm] = await Promise.all([cameraArm(), stream.prepare(...introLenses)])
const game = new Game(camera, team, arm)
const offshore = createOffshore()
const fighters = team.map(actor => [actor.root, ...game.foes])
let lastStage = 0
const studio = createViewerStudio(scene, {
  anchor: new T.Vector3(0,9.2,27.32), facing: -2.73,
  subjects: team.map(c=>c.root), pedestal: game.pedestal, backdrop: [],
})
if (import.meta.hot) import.meta.hot.dispose(() => {
  stream.dispose()
  background.dispose()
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
  background.invalidate()
  coastDetail(settings['Terrain detail']).catch(() => game.note('Coastal texture set unavailable'))
  resize()
  renderer.toneMappingExposure = settings.Exposure
  bloom.intensity = settings.Bloom
  aa.enabled = settings.SMAA
  sharp.uniforms.get('amount')!.value = settings.Sharpness
  bounce.value = +settings['Bounced light']
  roomGain.value=+(settings.Reflections&&settings['Local reflections'])
  hydrology.refractGain.value=+settings['Water refraction']
  hydrology.transmission.value=+settings['Water caustics']
  wind.value = +settings.Wind * (weatherState.wind ?? 1)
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
  medium.density=settings.Atmosphere*weatherState.mist
  ;(scene.fog as T.FogExp2).density = medium.density
  camera.far = activeFar.value = settings['View distance']
  camera.updateProjectionMatrix()
  game.dist = settings['Follow distance']
}
game.apply()
addEventListener('resize', resize)
const hud = shell(game, canvas)
if (atelier) {
  game.swap(0)
  game.go('play')
  game.go('heroes')
}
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
    districts:stream.report(),
    port:{residentCount,eventId,audio:audioReport()},
    tide:{rain:weatherState.rain,storm:weatherState.storm,sun:sun.position.toArray(),
      localReflections:roomGain.value,caustics:hydrology.transmission.value,refraction:hydrology.refractGain.value,
      impulses:hydrology.impacts.value.filter(v=>clock.value>=v.z&&clock.value-v.z<1.55 && v.w>0).length},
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
let lastMode = '', lastCast = '', lastCut = -1, wasMoving = false
const shadowPosition = new T.Vector3()
function frame(t: number) {
  const filming = game.mode === 'probe' && movie
  if (game.mode !== 'probe' || filming) game.update(t, manual, filming)
  clock.value = t
  updateIBL(t)
  const viewing = game.mode === 'heroes' || game.mode === 'system'
  const stage = !viewing && game.wave >= 0 ? game.chapter : 0
  offshore(stage, game.actionTime, settings['Reduced motion'], fighters[game.active])
  if (stage !== lastStage) {
    const arena=chapters[stage]!
    sun.target.position.set(arena.x,0,arena.z)
    sun.target.updateMatrixWorld()
    renderer.shadowMap.needsUpdate = true
    water.invalidate()
    lastStage = stage
  }
  sun.position.add(sun.target.position)
  if (stage) air.sky.position.copy(camera.position)
  else air.sky.position.set(0,0,0)
  const step=footfalls(game.player,game.mode==='play',game.elevation,rainPools.value,t)
  const town=promenade(game.hour,weatherState.rain,t,camera.position)
  if(town.change&&settings.Shadows)renderer.shadowMap.needsUpdate=true
  residentCount=town.count
  eventId=visits(game,settings['Reduced motion']?0:t)
  updateSoundscape(camera,game.player,step,t,weatherState.rain,weatherState.flash)
  ticks.forEach((fn) => fn(t))
  if (game.mode === 'probe' && !filming) team.forEach((c) => c.pose(t, 0, false, 0, 0, false))
  // Cached static lighting must not leave a phantom on the terrace or lose a landing shadow.
  const cut = filming || game.mode === 'intro' ? takeIndex(t - game.introStart) : -1
  team.forEach(boundCostume)
  const mask = team.map(c => c.root.visible ? c.root.name : '').join('/')
  const active = team[game.active]!.root
  const moving = game.speed > 0 || game.elevation > 0 || game.swing > game.actionTime || game.wave >= 0
  const displaced = shadowPosition.distanceToSquared(active.position) > 2.25
  const change = game.mode !== lastMode || lastCast !== mask || lastCut !== cut ||
    displaced || (wasMoving && !moving) || t < lastShadow
  if (settings.Shadows && (change || (moving && t - lastShadow >= 0.25))) {
    renderer.shadowMap.needsUpdate = true
    lastShadow = t
    shadowPosition.copy(active.position)
  }
  lastCast = mask
  lastCut = cut
  lastMode = game.mode
  wasMoving = moving
  sceneryLOD(camera, canvas.height)
  leaves(camera, canvas.height, water.ocean.visible)
  // Retain a readable warm key on the seaward inspection platform.
  if (studio.update(camera,viewing,{
    time:t, reflection: settings.Reflections && rainPools.value>0, reducedMotion: settings['Reduced motion'],
    shadows: settings.Shadows,
  })) renderer.shadowMap.needsUpdate = true
  key.position.set(-4, 7, 6)
  key.intensity = viewing ? .61 : .152
  districts(camera.position,settings.Wind?t:0,settings.Petals)
  stream.update(camera,water.ocean.visible,...(game.mode==='intro'?introLenses:[]))
  hud()
  renderer.info.reset()
  water.beginFrame(camera,t)
  background.update(t,!stage&&!moving&&weatherState.flash===0)
  composer.render(1 / 60)
  completedFrames++
}
if (loadRaf) {
  cancelAnimationFrame(loadRaf)
  loadRaf = 0
}
setLoadStage(100, 'Sẵn sàng vào thánh địa…', 'Ready to enter…')
frame(0)
const loading = loadingEl
if (loading) {
  if (manual) loading.remove()
  else {
    loading.style.opacity = '0'
    window.setTimeout(() => loading.remove(), 550)
  }
}
Object.assign(window, { game, camera, __PREPARE_DISTRICTS__:()=>stream.prepare(camera.position), __HUB_FRAME__: frameStats, __GAME_AUDIT__: audit, __SET_CAMERA_PROBE__: probe, frame })
if (!manual) {
  const start = performance.now()
  renderer.setAnimationLoop(() => frame((performance.now() - start) / 1000))
}
