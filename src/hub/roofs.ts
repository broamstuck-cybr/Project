import {T,plan} from './kit.ts'

const roofs=[
  ['cafe',-1.92,0,5.87,3.85,7],
  ['forge',0,0,5.24,2.38,4.76],
  ['pavilion',0,0,7.8,3.99,10.6],
  ['garden',0,.6,5.18,2.6,4.65],
] as const
const n=(v:number)=>v.toFixed(6)
const sections=roofs.map(([id,u,v,width,depth,height])=>{
  const {x,z,yaw}=plan[id],c=Math.cos(yaw),s=Math.sin(yaw)
  const local=(point:string)=>`mat2(${n(c)},${n(s)},${n(-s)},${n(c)})*(${point}-vec2(${n(x)},${n(z)}))-vec2(${n(u)},${n(v)})`
  return {id,width,depth,height,local,point:(p:T.Vector3)=>{
    const a=p.x-x,b=p.z-z
    return Math.abs(c*a-s*b-u)<width && Math.abs(s*a+c*b-v)<depth && p.y<height
  }}
})
export function shelter(p:T.Vector3){
  return sections.some(section=>section.point(p))
}
const garden=sections.find(section=>section.id==='garden')!
const cafe=sections.find(section=>section.id==='cafe')!
export const glassHouse=garden.point
export const arcadeGLSL=`
vec2 arcadeLocal(vec2 p){return ${garden.local('p')};}
float gardenCover(vec2 p) {
  vec2 m=vec2(${n(garden.width)},${n(garden.depth)})-abs(arcadeLocal(p));
  return smoothstep(-.73,.58,min(m.x,m.y));
}
float cafeCover(vec2 p) {
  vec2 m=vec2(${n(cafe.width)},${n(cafe.depth)})-abs(${cafe.local('p')});
  return smoothstep(-.42,.65,min(m.x,m.y));
}`
export const rainShelter=sections.map(({local,width,depth,height})=>`{
  vec2 uv=${local('p.xz')};
  if(abs(uv.x)<${n(width)}&&abs(uv.y)<${n(depth)}&&p.y<${n(height)})attenuation=0.;
}`).join('\n')
