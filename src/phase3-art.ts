import * as T from 'three'
import type { SelectiveBloomEffect } from 'postprocessing'
import manifest from '../assets/manifest.json'
import roster from './data/roster.json'
import { loadMap,url } from './maps'

// Optional art preview. This does not simulate attacks or apply damage.
export async function phaseThreeArt(scene:T.Scene,selection:SelectiveBloomEffect['selection'],used:Set<string>) {
  const dock=document.createElement('section')
  dock.id='roster'
  dock.setAttribute('aria-label','Phase 3 art preview')
  document.body.append(dock)
  const views:HTMLDivElement[]=[]
  for(const hero of roster.heroes){
    const row=document.createElement('div')
    const id=hero.displayName.toLowerCase()
    const paths=['portrait_'+id,...[1,2,3,4].map(i=>'skills/'+id+'_s'+i)]
    for(const [index,path] of paths.entries()){
      const entry=manifest.art.find(a=>a.target==='assets/ui/'+path+'.png')!
      const icon=new Image()
      icon.alt=hero.displayName+(index?' skill '+index:'')
      icon.src=url(entry.path)
      row.append(icon)
      await icon.decode()
      if(icon.naturalWidth!==entry.width)throw Error('Bad UI image '+entry.path)
      used.add(entry.path)
    }
    dock.append(row)
    views.push(row)
  }
  const warning=manifest.art.find(a=>a.role==='telegraph')!
  const texture=await loadMap(warning)
  const mat=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,
    side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-1})
  mat.color.setScalar(2.4)
  const decal=new T.Mesh(new T.PlaneGeometry(3.8,3.8),mat)
  decal.name='Boss 2204 · warning art'
  decal.position.set(0,.031,-2.6)
  decal.rotation.x=-Math.PI/2
  decal.renderOrder=4
  scene.add(decal)
  selection.add(decal)
  // Preload the warning for instant switching. Verification also requires a real visible draw.
  if(mat.map?.image instanceof HTMLImageElement&&mat.map.image.naturalWidth===warning.width)used.add(mat.map.name)
  let shown=false,draws=0
  decal.onAfterRender=(_r,_s,c,_g,m)=>{
    if(m===mat&&c instanceof T.PerspectiveCamera){draws++;used.add(texture.name)}
  }
  function display(value:boolean){
    shown=value
    dock.hidden=!shown
    decal.visible=shown
  }
  display(new URLSearchParams(location.search).get('phase')==='3')
  return {
    texture,
    icons:views.map(row=>Array.from(row.querySelectorAll('img'),img=>img.src)),
    display,
    update(active:number){
      if(shown)for(const [i,row] of views.entries())row.classList.toggle('active',active===i)
    },
    stats:()=>({shown,draws,icons:dock.querySelectorAll('img').length})
  }
}
