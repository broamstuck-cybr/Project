import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import gallery from '../hub/kit/Astrolabe.glb?url'
import { tuneHeroMaterial } from './heroLoader.ts'

export async function astrolabe(connect:(m:T.MeshStandardMaterial,k:number)=>void) {
  const {scene}=await new GLTFLoader().loadAsync(gallery)
  const spear=scene.getObjectByName('Astrolabe')
  if (!spear) throw Error('Missing Astrolabe grip')
  spear.removeFromParent()
  spear.position.setScalar(0)
  const item=new T.Group()
  item.name='Astrolabe'
  item.add(spear)
  const surfaces=new Set<T.MeshStandardMaterial>()
  spear.traverse(node=>{
    if (!(node instanceof T.Mesh)) return
    node.castShadow=node.receiveShadow=true
    for(const material of Array.isArray(node.material)?node.material:[node.material]) surfaces.add(material)
  })
  scene.traverse(node=>{
    if (!(node instanceof T.Mesh)) return
    node.geometry.dispose()
    for(const material of Array.isArray(node.material)?node.material:[node.material]) if(!surfaces.has(material))material.dispose()
  })
  for(const material of surfaces)tuneHeroMaterial(material,connect,true)
  return item
}

// WHY: A sword take leaves the lower end of a two-metre staff inside the hip.
// Keep the grip pivot fixed and bias the long axis along the free side of the body.
export function spearBalance(item:T.Group,socket:T.Object3D,model:T.Object3D){
  const shaft=new T.Vector3(), tangent=new T.Vector3(),normal=new T.Vector3()
  const joint=new T.Quaternion(),pose=new T.Quaternion(),goal=new T.Quaternion(),basis=new T.Matrix4()
  let ready=false
  return (dt:number,stride:number,guard:number,phase:number,slot:number)=>{
    const t=phase<0?0:phase
    const effort=T.MathUtils.smoothstep(t,0,.29)*(1-T.MathUtils.smoothstep(t,.59,1))
    const angle=T.MathUtils.smoothstep(t,.18,.62)
    const heading=(slot===2 ? -1 : 1)*1.31*(2*angle-1)
    const slope=(slot===3?.98:.69)-angle*(slot===4?.69:1.06)
    const pitch=effort*slope+(1-effort)*(.71+.19*guard-.38*stride)
    const yaw=effort*heading-(1-effort)*(.24+.07*guard)
    shaft.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
    tangent.set(Math.cos(yaw),0,-Math.sin(yaw))
    normal.crossVectors(tangent,shaft)
    goal.setFromRotationMatrix(basis.makeBasis(tangent,shaft,normal))
    if(!ready)pose.copy(goal)
    else pose.slerp(goal,1-Math.exp(-(effort>0?48:17)*dt))
    ready=true
    socket.getWorldQuaternion(joint).invert()
    item.quaternion.copy(joint).multiply(model.getWorldQuaternion(goal)).multiply(pose)
  }
}
