import {scene,T,readKit,ticks,plan,regions} from './kit.ts'
import kitURL from './kit/coastal.glb?url'
import {buildWorld} from './world.ts'
import {atmosphere,lighting,gi,mirror,post,clock} from './atmosphere.ts'
const canvas=document.querySelector('canvas')!
const renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance',preserveDrawingBuffer:true})
renderer.info.autoReset=false
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true
const camera=new T.PerspectiveCamera(50,innerWidth/innerHeight,.055,550)
readKit(await (await fetch(kitURL)).arrayBuffer());buildWorld();atmosphere();lighting();await gi();mirror()
const {composer}=post(renderer,camera)
const resize=()=>{
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
 renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);composer.setSize(innerWidth,innerHeight)
}
resize();addEventListener('resize',resize)
function probe(id:keyof typeof plan.views){
 const [a,b,fov]=plan.views[id] as [number[],number[],number]
 camera.fov=fov;camera.position.fromArray(a);camera.lookAt(new T.Vector3().fromArray(b));camera.updateProjectionMatrix()
}
probe('master')
const gl=renderer.getContext()
function audit(){
 let videos=0,blocked=0
 const inspect=(t:unknown)=>{if(!(t instanceof T.Texture))return
 if(t.image instanceof HTMLVideoElement||t.constructor.name.includes('Video'))videos++
 if((t.image?.src||'').split('/').includes('refs'))blocked++}
 scene.traverse(o=>{if(o instanceof T.Mesh)for(const m of [o.material].flat()){
 Object.values(m).forEach(inspect)
 if(m.uniforms)Object.values(m.uniforms as Record<string,T.Uniform>).forEach(u=>inspect(u.value))
 }})
 inspect(scene.background);inspect(scene.environment)
 return {regions,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,gl:gl.getError(),noVideoTextures:!videos,noRefsLoadedAsTextures:!blocked,device:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL??gl.RENDERER)}
}
const manual=new URLSearchParams(location.search).has('manual')
function frame(t:number){
 clock.value=t;ticks.forEach(fn=>fn(t))
 renderer.info.reset()
 composer.render(1/60)
}
frame(0)
Object.assign(window,{__GAME_AUDIT__:audit,__SET_CAMERA_PROBE__:probe,frame})
if(!manual){const start=performance.now();renderer.setAnimationLoop(()=>frame((performance.now()-start)/1000))}
