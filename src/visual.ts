import * as T from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { buildPass } from './world/pass'
import { lighting } from './world/lighting'
import { hero } from './character/hero'
import { movement } from './core/movement'
import manifest from '../assets/manifest.json'
import { phaseThreeArt } from './phase3-art'
import { materialFor,url,files,loadMap } from './maps'
import { createPipeline } from './postfx'
import './visual.css'

const api=window as Window & {
  __SCENE_READY__?: boolean
  __SET_CAMERA_PROBE__?: (name:string)=>boolean
  __GAME_AUDIT__?: ()=>unknown
  __FILM_FRAME__?: (shot:number,index:number,count:number)=>string
}
const review=new URLSearchParams(location.search).has('review')
const loading=document.createElement('output')
loading.textContent='Preparing the pass…'
document.body.append(loading)
const errors:string[]=[]
const originalError=console.error.bind(console)
console.error=(...args)=>{errors.push(args.join(' '));originalError(...args)}
const seen=new Set<string>()
T.DefaultLoadingManager.setURLModifier(path=>{seen.add(path);return path})
const renderer=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:review})
renderer.setPixelRatio(Math.min(devicePixelRatio,2))
renderer.setSize(innerWidth,innerHeight)
renderer.info.autoReset=false
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
document.body.append(renderer.domElement)
const scene=new T.Scene()
scene.fog=new T.FogExp2(0x4381ba,.031)
const camera=new T.PerspectiveCamera(52,innerWidth/innerHeight,.045,270)
const {composer,bloom,ready,sharpness}=createPipeline(renderer,scene,camera)
const sun=new T.DirectionalLight(0xc1dfff,3.94)
sun.position.set(12,10.92,-27.495)
sun.castShadow=true
sun.shadow.mapSize.set(2048,2048)
Object.assign(sun.shadow.camera,{left:-15,right:15,top:12,bottom:-12,near:.1,far:74})
sun.shadow.camera.updateProjectionMatrix()
sun.shadow.normalBias=.022
sun.shadow.bias=-.00014
scene.add(sun,new T.HemisphereLight(0x99c8ff,0x615150,.59))
const gl=renderer.getContext()
let glErrors=0
const used=new Set<string>()
const envs:T.WebGLRenderTarget[]=[]
const zones:T.WebGLCubeRenderTarget[]=[]

async function start(){
  const gi=await lighting(sun)
  const maps:T.MeshStandardMaterial[]=[]
  for(const m of manifest.pbr)maps.push(await materialFor(m.maps))
  await ready
  const pmrem=new T.PMREMGenerator(renderer)
  for(const env of manifest.hdri){
    const raw=await new HDRLoader().setDataType(T.FloatType).loadAsync(url(env.path))
    // Bound subpixel lunar radiance before half-float environment convolution.
    const texels=raw.image.data as Float32Array
    for(let i=0;i<texels.length;i+=4){
      const k=1/(1+Math.max(texels[i]!,texels[i+1]!,texels[i+2]!)/18)
      for(let j=i;j<i+3;j++)texels[j]=texels[j]!*k
    }
    const target=pmrem.fromEquirectangular(raw)
    target.texture.name=env.path
    envs.push(target)
    raw.dispose()
  }
  pmrem.dispose()
  const plaza=await loadMap(manifest.art.find(a=>a.role==='albedo')!)
  const pass=buildPass(scene,maps,bloom,plaza)
  const surfaces=new Set<T.MeshStandardMaterial>()
  scene.traverse(o=>{
    if(!(o instanceof T.InstancedMesh)||!(o.material instanceof T.MeshStandardMaterial))return
    const m=o.material
    if(!surfaces.has(m))gi.apply(m,o.userData.charted?'stone':'other')
    surfaces.add(m)
    o.onAfterRender=(_r,_s,_c,_g,mat)=>{
      if(mat!==m)return
      for(const t of [m.map,m.aoMap,m.normalMap,m.roughnessMap,m.metalnessMap])if(t)used.add(t.name)
    }
  })
  if(Math.ceil(pass.chart/64)*16!==gi.meta.height)throw Error('Static geometry changed. Re-bake lighting.')
  // Capture local radiance before inserting characters to avoid frozen character reflections.
  pass.mirrors.forEach(m=>m.visible=false)
  for(const [i,z] of [-6,10].entries()){
    scene.environment=envs[i]!.texture
    scene.environmentIntensity=.4
    const target=new T.WebGLCubeRenderTarget(128,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
    const probe=new T.CubeCamera(.15,250,target)
    probe.position.set(0,i===0?1.45:2.81,z)
    probe.update(renderer,scene)
    used.add(scene.environment.name)
    zones.push(target)
  }
  pass.mirrors.forEach(m=>m.visible=true)
  scene.environment=envs[0]!.texture
  scene.environmentIntensity=.48
  const heroes=[0,1].map(i=>hero(i,maps[3]!,maps[4]!,gi,bloom))
  for(const h of heroes){h.root.rotation.y=Math.PI;scene.add(h.root)}
  const controls=await movement(camera,renderer.domElement,pass.solids,heroes)
  let reflections=true,lastZone=-1
  const reflective=[...surfaces].filter(m=>m.userData.layer===2||m.userData.layer===3)
  for(const h of heroes)reflective.push(...h.materials.filter(m=>m.metalness>.6))
  const panel=document.createElement('aside')
  panel.innerHTML='<h1>Camera &amp; light</h1><div id="resolution"></div><div id="stats"></div>'
  panel.hidden=true
  document.body.append(panel)
  const art=await phaseThreeArt(scene,bloom.selection,used)
  const preview=document.createElement('button')
  preview.textContent='Preview Phase 3 art  ·  H'
  preview.onclick=()=>art.display(!art.stats().shown)
  panel.append(preview)
  const resize=()=>{
    camera.aspect=innerWidth/innerHeight
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(devicePixelRatio,2));composer.setSize(innerWidth,innerHeight)
    panel.querySelector('#resolution')!.textContent=renderer.domElement.width+' × '+renderer.domElement.height+' px'
  }
  resize();addEventListener('resize',resize)
  function control(label:string,value:number,change:(v:number)=>void,range?:number[]){
    const row=document.createElement('label'),input=document.createElement('input')
    const name=document.createElement('span')
    input.type=range?'range':'checkbox'
    if(range){input.min=String(range[0]);input.max=String(range[1]);input.step='.01';input.value=String(value)}
    else input.checked=!!value
    function refresh(){
      const v=range?Number(input.value):Number(input.checked)
      name.textContent=label+(range?'  '+v.toFixed(2):'')
      change(v)
    }
    refresh();input.oninput=refresh;row.append(name,input);panel.append(row)
    return input
  }
  control('Exposure EV',-.41,v=>renderer.toneMappingExposure=2**v,[-2,2])
  control('Sharpness',.32,v=>sharpness.value=v,[0,1])
  const bounce=control('Bounced light  ·  G',1,v=>gi.controls.bounced.value=v)
  control('Light shafts',1,v=>gi.controls.shafts.value=v)
  control('Reflections',1,v=>{reflections=!!v;pass.mirrors.forEach(m=>m.visible=!!v);lastZone=-1})
  control('Shadows',1,v=>renderer.shadowMap.enabled=!!v)
  control('Fog',1,v=>{if(scene.fog instanceof T.FogExp2)scene.fog.density=v*.031})
  control('Bloom',1,v=>bloom.intensity=.35*v)
  addEventListener('keydown',e=>{
    if(e.code==='F1'){e.preventDefault();panel.hidden=!panel.hidden}
    if(e.code==='KeyG'&&!e.repeat)bounce.click()
  })
  const view:Record<string,[number,number,number,number,number,number,number]>={
    world_north:[0,1.57,0,0,2.13,-10,56],
    world_south:[0,1.57,0,0,2.13,10,56],
    world_east:[-1,1.66,-3,7,2.24,-2,63],
    world_west:[1,1.66,-3,-7,2.24,-3,63],
    ground_puddle_closeup:[-2.94,.674,-.55,-2.22,-.134,-3.11,54],
    gi_wall:[-1.99,1.24,-8.36,-4.57,1.08,-12.15,48],
    phase3_assets:[-2.22,4.89,4.28,.05,.35,-1.51,54],
    hero_front:[0,1.07,3.51,0,1,0,38],
    hero_back:[0,1.07,-3.51,0,1,0,38],
    hero_side:[3.55,1.16,.17,0,1,0,38],
    hero_closeup:[.4,1.71,1.34,0,1.63,0,39],
    hero_gameplay:[.32,2.31,-4.41,0,1.08,1,50],
  }
  let frame=0,probeName='',fps=0,stamp=performance.now(),base=stamp,frames=0
  function render(filmTime?:number){
    const zone=camera.position.z>4?1:0
    if(zone!==lastZone){
      for(const m of reflective){
        m.envMap=reflections?zones[zone]!.texture:null
        m.envMapIntensity=.47;m.needsUpdate=true
      }
      lastZone=zone
    }
    pass.clock.value=filmTime??(review?1.4:performance.now()*.001)
    for(const m of pass.mirrors)(m.material as T.ShaderMaterial).uniforms.wind!.value=pass.clock.value
    pass.cull(camera.position.z)
    pass.mirrors.forEach((m,i)=>m.visible=reflections&&(!i||Math.abs(camera.position.z-m.position.z)<12))
    art.update(controls.stats().active)
    renderer.info.reset()
    composer.render(1/60);frame++
    if(!panel.hidden)panel.querySelector('#stats')!.textContent=Math.round(fps)+' FPS   ·   '+renderer.info.render.calls+' draw calls'
    if(gl.getError()!==gl.NO_ERROR||gl.isContextLost())glErrors++
  }
  api.__SET_CAMERA_PROBE__=(name)=>{
    const archer=name.startsWith('athy_')
    const key=name.replace(/^athy_/,'hero_')
    if(!Object.hasOwn(view,key))return false
    probeName=name
    const [x,y,z,u,v,w,fov]=view[key]!
    camera.position.set(x,y,z);camera.lookAt(u,v,w);camera.fov=fov;camera.updateProjectionMatrix()
    heroes.forEach((h,i)=>{
      h.root.visible=(key.startsWith('hero_')||key==='phase3_assets')&&i===Number(archer)
      h.root.rotation.y=key==='phase3_assets'?Math.PI:0;h.root.position.set(0,.002,0)
      h.pose(1/60,0,'Idle',0,true)
      if(h.root.visible)for(let k=1;k<=25;k++)h.pose(1/60,k/60,'Idle',0)
    })
    render()
    return true
  }
  // Offline director. Every frame resolves geometry, water, cloth and lighting on the GPU.
  if(review)api.__FILM_FRAME__=(shot,index,count)=>{
    const u=index/(count-1),t=shot*2+index/12
    const actor=heroes[shot===1?1:0]!
    for(const h of heroes)h.root.visible=h===actor&&shot!==0
    const turn=shot===1?.77-.89*u:-.51+.72*u
    if(!index){
      actor.root.position.set(0,.002,0);actor.root.rotation.y=shot===2?Math.PI:0
      actor.pose(1/60,t,'Idle',0,true)
      for(let k=0;k<22;k++)actor.pose(1/60,t+(k-22)/60,'Idle',0)
    }
    if(shot===0){
      camera.position.set(-.73+.98*u,1.03+.56*u,1.23-u*2.47)
      camera.lookAt(0,2.28,-10);camera.fov=56
    }else if(shot===2){
      // Advance the same fixed-step Rapier simulation that drives the playable scene.
      if(index===0){
        controls.select(0)
        window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW'}))
      }
      for(let k=0;k<5;k++)controls.update(1/60)
      if(index===count-1)window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW'}))
      camera.fov=48
      const z=actor.root.position.z
      camera.position.set(-1.43+1.21*u,1.35+.61*u,z+3.71)
      camera.lookAt(0,1.08,z-.43)
    }else{
      const radius=shot===1?2.46-u*.73:3.75-1.02*u
      for(let k=0;k<5;k++)actor.pose(1/60,t+(k-4)/60,'Idle',0)
      camera.position.set(radius*Math.sin(turn),shot===1?1.54:1.12+.16*u,radius*Math.cos(turn))
      camera.lookAt(0,shot===1?1.43+.1*u:1.02+.26*u,0)
      camera.fov=39
    }
    camera.updateProjectionMatrix()
    render(t)
    return renderer.domElement.toDataURL('image/jpeg',.97)
  }
  api.__GAME_AUDIT__=()=>{
    const assets=[...seen,...performance.getEntriesByType('resource').map(e=>e.name)]
    const forbidden=assets.filter(a=>decodeURI(a).toLowerCase().split('/').includes('refs')||/0[1-4]_(world|ground|hero)/i.test(decodeURI(a)))
    const unused=files.filter(f=>!used.has(f.path)).map(f=>f.path)
    return {nativeResolution:renderer.domElement.width===Math.floor(innerWidth*Math.min(devicePixelRatio,2)) && renderer.domElement.height===Math.floor(innerHeight*Math.min(devicePixelRatio,2)),
      shadowsEnabled:renderer.shadowMap.enabled&&sun.castShadow&&!!sun.shadow.map&&sun.shadow.map.width>=2048,
      postProcessingEnabled:composer.passes.every(p=>p.enabled),unusedManifestAssets:unused.length,unused,
      noRefsLoadedAsTextures:forbidden.length===0,forbidden,webglErrors:glErrors,consoleErrors:errors.length,
      phase3:art.stats(),frame,probeName,fps:review?null:fps,bounced:gi.controls.bounced.value,lighting:gi.meta,
      availableProbes:Object.keys(view),...controls.stats(),heroes:heroes.map(h=>h.record.displayName)}
  }
  // A diagnostic camera must not strand an invisible player when testing the live URL.
  const restore=()=>{
    if(review||!probeName)return
    probeName=''
    camera.fov=52;camera.updateProjectionMatrix()
    controls.select(controls.stats().active)
  }
  addEventListener('pointerdown',restore)
  addEventListener('wheel',restore)
  addEventListener('keydown',e=>{if(!['F1','KeyG'].includes(e.code))restore()})
  if(review)api.__SET_CAMERA_PROBE__('world_north')
  else{
    const tick=(now:number)=>{
      const dt=Math.min(.1,Math.max(1/240,(now-stamp)/1000));stamp=now
      if(!probeName)controls.update(dt)
      render();frames++
      if(now-base>750){fps=1000*frames/(now-base);base=now;frames=0}
      requestAnimationFrame(tick)
    }
    tick(performance.now())
  }
  loading.remove()
  api.__SCENE_READY__=true
}
start().catch(err=>{loading.textContent=String(err);console.error(err)})
