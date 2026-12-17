import {T,plan} from './kit.ts'

// Cross sections shared between the rain pass and the sound filter.
const roofs=[
  ['cafe',-1.92,5.87,3.85,7],
  ['forge',0,5.24,2.38,4.76],
  ['pavilion',0,7.8,3.99,10.6],
] as const
export function shelter(p:T.Vector3){
  return roofs.some(([id,offset,width,depth,height])=>{
    const m=plan[id],x=p.x-m.x,z=p.z-m.z,c=Math.cos(m.yaw),s=Math.sin(m.yaw)
    return Math.abs(c*x-s*z-offset)<width&&Math.abs(s*x+c*z)<depth&&p.y<height
  })
}
const n=(v:number)=>v.toFixed(6)
export const rainShelter=roofs.map(([id,offset,width,depth,height])=>{
  const m=plan[id],c=n(Math.cos(m.yaw)),s=n(Math.sin(m.yaw))
  return `{
    vec2 uv=mat2(${c},${s},-(${s}),${c})*(p.xz-vec2(${n(m.x)},${n(m.z)}));
    if(abs(uv.x-(${n(offset)}))<${n(width)}&&abs(uv.y)<${n(depth)}&&p.y<${n(height)})attenuation=0.;
  }`
}).join('\n')
