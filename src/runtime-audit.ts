import * as T from 'three'
import { files,url } from './maps'
import type { LoadedHeroAsset } from './character/hero-assets'
import type { HeroModels } from './character/hero'
import manifest from '../assets/manifest.json'

// Three r187 supplies a built-in, anonymous 16x16 split-sum BRDF table.
// Match its RG16F payload as well as its exact format, not a spoofable name.
function brdfTable(t:T.Texture){
  if(!(t instanceof T.DataTexture)||t.format!==T.RGFormat||t.type!==T.HalfFloatType||
    t.image.width!==16||t.image.height!==16)return false
  const pixels=t.image.data
  if(!(pixels instanceof Uint16Array)||pixels.length!==512)return false
  let hash=2166136261
  for(const v of pixels)hash=Math.imul(hash^v,16777619)
  return (hash>>>0)===4086618267
}

// Runtime allow-list: imported assets are matched by actual decoded source URL,
// never a mutable texture.name. Anonymous buffers are accepted only by identity
// from the production GI, PMREM, shadow and planar-reflection constructors.
export function runtimeAudit(renderer:T.WebGLRenderer,scene:T.Scene){
  const canonical=(path:string)=>new URL(path,document.baseURI).href
  const assets=new Set(files.map(f=>canonical(url(f.path))))
  const buffers=new Map<T.Texture,unknown>()
  // GLTFLoader decodes embedded images via blob URLs, often to ImageBitmap.
  // Trust only texture+source pairs from a digest-verified manifest declaration;
  // never allow arbitrary blobs or canvases on the strength of their names.
  const embedded=new Map<T.Texture,{image:unknown,src?:string}>()
  function registerHero(model:LoadedHeroAsset){
    const approved=Object.values((manifest as {heroModels?:HeroModels}).heroModels??{})
      .some(d=>d.path===model.path&&d.sha256===model.sha256)
    if(!approved)throw Error('Unregistered rig')
    for(const texture of model.textures){
      const image=texture.source.data
      if(typeof ImageBitmap!=='undefined'&&image instanceof ImageBitmap)embedded.set(texture,{image})
      else if(image instanceof HTMLImageElement&&image.src.startsWith('blob:'))embedded.set(texture,{image,src:image.src})
      else throw Error('Non-embedded image in rig')
    }
  }
  function register(texture:T.Texture|null|undefined){
    if(texture&&!buffers.has(texture))buffers.set(texture,texture.source.data)
  }
  function inspect(requests:string[]){
    const forbidden=new Set<string>()
    const textures=new Set<T.Texture>(),materials=new Set<T.Material>()
    const containers=new WeakSet<object>()
    let generated=0,verified=0,shaderUniforms=0,videos=0
    const reject=(key:string)=>forbidden.add(key)
    function check(path:string,kind:string){
      try{
        const full=canonical(path)
        const decoded=decodeURIComponent(full)
        if(/(^|\/)refs\/|0[1-5]_(world|ground|hero|establishing|prop|combat)/i.test(decoded))return reject(kind+' / reference')
        if(!assets.has(full))reject(kind+' / outside manifest')
      }catch{reject(kind+' / invalid URL')}
    }
    function texture(t:T.Texture){
      if(textures.has(t))return
      textures.add(t)
      const image=t.source?.data
      if((t as T.VideoTexture).isVideoTexture||image instanceof HTMLVideoElement){
        videos++;reject('video texture '+t.id);return
      }
      const bound=embedded.get(t)
      if(bound&&bound.image===image&&(!(image instanceof HTMLImageElement)||bound.src===image.src)){
        verified++
      }else if(image instanceof HTMLImageElement){
        check(image.currentSrc||image.src,'texture '+t.id)
        verified++
      }else if(buffers.has(t)&&image===buffers.get(t)&&
        (t.isRenderTargetTexture||t instanceof T.DepthTexture||t instanceof T.DataTexture||t instanceof T.Data3DTexture)){
        generated++
      }else if(brdfTable(t))generated++
      else reject('unregistered buffer '+t.id)
    }
    function images(value:unknown){
      if(value instanceof T.Texture){texture(value);return}
      if(!value||typeof value!=='object'||ArrayBuffer.isView(value)||containers.has(value))return
      containers.add(value)
      if(Array.isArray(value))value.forEach(images)
      else if(Object.getPrototypeOf(value)===Object.prototype)Object.values(value).forEach(images)
    }
    function uniforms(bank:Record<string,T.IUniform>|undefined){
      if(!bank||containers.has(bank))return
      containers.add(bank)
      for(const entry of Object.values(bank)){shaderUniforms++;images(entry?.value)}
    }
    function material(m?:T.Material){
      if(!m||materials.has(m))return
      materials.add(m)
      for(const v of Object.values(m))if(v instanceof T.Texture)texture(v)
      if(m instanceof T.ShaderMaterial)uniforms(m.uniforms)
      // Three r187 stores the post-onBeforeCompile sampler bank here. This
      // includes custom mineral samples and indirect-light atlases. Fail closed
      // if a later renderer stops exposing the active program.
      if(renderer.properties.has(m)){
        const state=renderer.properties.get(m) as {currentProgram?:unknown;uniforms?:Record<string,T.IUniform>}
        if(state.currentProgram&&!state.uniforms)reject('unobservable compiled material '+m.id)
        uniforms(state.uniforms)
      }
    }
    scene.traverse(o=>{
      if(o instanceof T.Mesh||o instanceof T.Sprite||o instanceof T.Line||o instanceof T.Points){
        if(Array.isArray(o.material))o.material.forEach(material)
        else material(o.material)
        material(o.customDepthMaterial);material(o.customDistanceMaterial)
      }
    })
    images(scene.background);images(scene.environment)
    for(const el of document.images)if(el.currentSrc||el.src)check(el.currentSrc||el.src,'UI')
    for(const path of requests){
      try{
        const u=new URL(path,document.baseURI)
        const decoded=decodeURIComponent(u.pathname)
        if(/(^|\/)refs\/|0[1-5]_(world|ground|hero|establishing|prop|combat)/i.test(decoded))reject('request / reference')
        if(/\.(?:png|jpe?g|webp|avif|svg|gif|exr|hdr|ktx2|dds|mp4|webm|mov)$/i.test(decoded))check(path,'request')
      }catch{reject('invalid texture request')}
    }
    videos+=document.querySelectorAll('video').length
    if(videos)reject('moving image')
    if(!shaderUniforms||!generated||!verified)reject('incomplete texture inventory')
    return {noRefsLoadedAsTextures:!forbidden.size,noVideoTextures:videos===0,forbidden:[...forbidden],
      textureAudit:{textures:textures.size,materials:materials.size,shaderUniforms,generated,verified,unapproved:forbidden.size}}
  }
  return {register,registerHero,inspect}
}
