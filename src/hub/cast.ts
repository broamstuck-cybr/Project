import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Kit,T,G,A,D,bronze,light,scene,cos,sin,pi} from './kit.ts'
import gus from './kit/Gus.glb?url'
import roxie from './kit/Roxie.glb?url'
import data from '../data/roster.json'
export const roster=data.heroes
export const mission=data.mission
export function weapon(archer:boolean){
 const k=new Kit()
 if(archer){
 for(const s of [-1,1]){
 k.at(0,0,0,0,()=>{
 k.arch(0,0,0,.623,.054,.061,G,bronze,-1.16,1.16,24)
 k.arch(0,0,.006,.58,.018,.026,A,light,-1.14,1.14,21)
 k.beam([s*.56,.26,0],[0,.14,0],.009,.009,A,light)
 k.ball(s*.56,.26,0,.112,.036,.035,G,bronze)
 },0,pi/2)
 }
 }else{
 k.beam([0,-.9,0],[0,.08,0],.058,.036,0x96afd2,bronze)
 k.beam([0,-.871,.021],[0,.01,.021],.012,.008,A,light)
 k.beam([-.145,.075,0],[.145,.075,0],.034,.062,G,bronze)
 k.beam([0,.08,0],[0,.376,0],.048,.048,D,bronze)
 for(let i=0;i<6;i++)k.box(0,.12+i*.05,0,.052,.018,.054,G,bronze)
 }
 return k.finish('relic',new T.Group())
}
export async function actor(index:number,connect:(m:T.MeshStandardMaterial,k:number)=>void){
 const model=(await new GLTFLoader().loadAsync(index?roxie:gus)).scene
 const root=new T.Group();root.name=roster[index]!.displayName
 root.add(model);scene.add(root)
 const rig=new Map<string,{bone:T.Bone,q:T.Quaternion,basis:T.Quaternion}>()
 model.updateMatrixWorld(true)
 model.traverse(o=>{
 if(o instanceof T.Bone)rig.set(o.name,{bone:o,q:o.quaternion.clone(),basis:o.getWorldQuaternion(new T.Quaternion())})
 if(o instanceof T.SkinnedMesh){
 o.castShadow=o.receiveShadow=true;o.frustumCulled=false
 const m=o.material as T.MeshStandardMaterial
 m.side=T.DoubleSide
 if(m.name==='Rune'){m.emissive.setHex(A);m.emissiveIntensity=1.5}
 connect(m,-1)
 }
 })
 const item=weapon(!!index);model.add(item)
 const quiver=new Kit()
 quiver.arch(0,0,0,.16,.018,.026,G,bronze,-pi,pi)
 quiver.arch(0,0,0,.13,.011,.025,A,light,-pi,pi)
 quiver.ball(0,0,0,.045,.095,.035,A,light)
 const star=quiver.finish('halo',model)
 star.visible=!!index
 const spring=new Map<string,[number,number]>()
 const move=(key:string,x:number,y:number,z:number)=>{
 const r=rig.get(key)
 if(!r)return
 const rot=new T.Quaternion().setFromEuler(new T.Euler(x,y,z))
 r.bone.quaternion.copy(r.q).multiply(r.basis.clone().invert()).multiply(rot).multiply(r.basis)
 }
 let stride=0,seat=0,weaponPose=0,phase=0,last=0
 function pose(t:number,speed:number,sit:boolean,attack:number,skill:number,show:boolean,air=false){
 const dt=T.MathUtils.clamp(t-last,0,.08);last=t
 const approach=(a:number,b:number)=>T.MathUtils.damp(a,b,12,dt)
 stride=approach(stride,speed);seat=approach(seat,+sit);weaponPose=approach(weaponPose,show||attack>0?1:0)
 phase+=dt*(6+speed*4)
 const breath=sin(t*2.35+index),swing=sin(phase)*stride
 model.position.y=.011+.007*breath+Math.abs(swing)*.064-.351*seat
 move('Spine',.021*breath+stride*.2,-.13*swing+attack*.58,attack*.22)
 move('Head',-.01*breath-.08*stride,.119*sin(t*1.61+index),.032*sin(t*2))
 const eyes=rig.get('Eyes')?.bone
 if(eyes)eyes.scale.y=1-.94*Math.pow(Math.max(0,cos(t*1.98+index)),175)
 for(const s of [-1,1]){
 const key=s>0?'L':'R'
 move('Thigh'+key,-seat*1.54-s*swing*.67-.23*stride-(air?s>0?.72:.32:0),0,.061*s)
 move('Calf'+key,seat*1.57+Math.max(0,s*swing)*.72+.12*stride+(air?.66:0),0,0)
 move('Arm'+key,s*swing*.65-.46*seat-weaponPose*(s<0?1.04:.21)-attack*(.63+skill*.18),0,s*(.063+.028*breath+attack*.36))
 move('Elbow'+key,-.12-.64*stride-.54*seat-attack*.38,0,0)
 for(const name of ['Lock','Ribbon','Silk']){
 const id=name+key
 const [val,vel]=spring.get(id)||[0,0]
 const target=name==='Lock'?.048*sin(t*2.5+s):.18+stride*.52+.133*sin(3*t+s+name.length)+.11*attack
 const force=(target-val)*83-vel*14
 const nv=vel+force*dt,angle=val+dt*nv
 spring.set(id,[angle,nv]);move(id,angle,.04*s,.055*s*cos(2.48*t+name.length))
 }
 }
 star.position.set(.37,.988+.048*breath,-.174)
 star.rotation.z=t*.46
 item.position.set(-.319+weaponPose*.14,.97+weaponPose*.17,-.047+weaponPose*.59)
 item.rotation.set(index?.21:.58+attack*2,.17+attack*.96,index?-.18:-.57+attack*2)
 }
 return {root,pose,rig,item}
}
export type Actor=Awaited<ReturnType<typeof actor>>
