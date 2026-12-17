import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { Kit, T, C, I, G, bronze, type P } from './kit.ts'

// Geometry is shared across modules and visible to the offline triangle exporter.
// Keep the bevel in metres instead of scaling a unit cube's bevel with the wall.
const molds = new Map<string,T.BufferGeometry>()
export function cutStone(k: Kit, at:P, size:P, color:number, radius=.026) {
  const id=[...size,radius].join('/')
  let mold=molds.get(id)
  if(!mold){
    mold=new RoundedBoxGeometry(...size,1,radius)
    molds.set(id,mold)
  }
  k.add(mold,...at,1,1,1,color)
}

// Recessed jade panels, a stepped limestone coping and a gilt compass rose.
export function planter(k: Kit, x:number, z:number, width:number, depth:number, height:number) {
  const h=height, w=width, d=depth
  k.at(x,0,z,0,()=>{
    cutStone(k,[0,h*.45,0],[w-.105,h*.88,d-.105],C)
    cutStone(k,[0,h*.075-.01,0],[w,h*.17+.08,d],0x948579)
    cutStone(k,[0,h*.19,0],[w-.037,h*.066,d-.037],I,.012)
    cutStone(k,[0,h*.83,0],[w,h*.083,d],C,.013)
    cutStone(k,[0,h*.94,0],[w+.064,h*.132,d+.064],I,.021)
    k.box(0,h*1.005,0,w-.19,.025,d-.19,0x3b302b)
    for(let i=0;i<4;i++) k.at(0,h*.505,0,i*Math.PI*.5,()=>{
      const v=(i%2?d:w)-.32, out=(i%2?w:d)/2-.047
      k.box(0,0,out,v,h*.43,.02,0x355465)
      for(const s of [-1,1]){
        k.box(0,s*h*.2,out+.018,v,.019,.018,G,bronze)
        k.box(s*(v*.5-.009),0,out+.018,.019,h*.39,.018,G,bronze)
        k.box(s*(v*.25+.084),0,out+.021,v*.5-.239,.018,.019,G,bronze)
        for(const t of [-1,1]) k.beam([s*h*.22,0,out+.025],[0,t*h*.18,out+.025],.025,.031,G,bronze)
      }
      k.ball(0,0,out+.023,.075*h,.125*h,.041,0x74b4ad,bronze)
    })
  })
}
