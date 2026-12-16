import * as T from 'three'
import {writeFileSync} from 'node:fs'
import {buildPass} from '../../src/world/pass.ts'
import {width,tile,columns} from '../../src/world/charts.ts'
const scene=new T.Scene()
const {chart}=buildPass(scene,Array.from({length:5},()=>new T.MeshStandardMaterial()),{selection:new Set()})
const height=Math.ceil(chart/columns)*tile*2
const points=[], lamps=[]
const pos=new T.Vector3(), matrix=new T.Matrix4()
scene.updateMatrixWorld()
for(const mesh of scene.children) {
  if(mesh.isPointLight){lamps.push(...mesh.position.toArray(),...mesh.color.toArray(),mesh.intensity); continue}
  if(!mesh.isInstancedMesh || (!mesh.userData.charted&&!mesh.userData.emitter))continue
  const g=mesh.geometry
  const fire=mesh.userData.emitter
  const {position,uv1,chartOrigin}=g.attributes
  const albedo=mesh.material.color.clone().multiplyScalar(fire?1:.39)
  for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,matrix)
    const ox=fire?-100:chartOrigin.getX(i),oy=fire?0:chartOrigin.getY(i)
    if(!fire&&ox<0)continue
    const end=g.index?.count??position.count
    for(let j=0;j<end;j++){
      const k=g.index?g.index.getX(j):j
      pos.fromBufferAttribute(position,k).applyMatrix4(matrix)
      points.push(pos.x,pos.y,pos.z,fire?-1:ox+uv1.getX(k),fire?-1:oy+uv1.getY(k))
      if(j%3===2)points.push(albedo.r,albedo.g,albedo.b,Number(fire))
    }
  }
}
const output=new Float32Array([width,height,points.length/19,lamps.length/7,...lamps,...points])
writeFileSync('.cache/pass.bin',new Uint8Array(output.buffer))
console.log({chart,width,height,triangles:points.length/19,emitters:lamps.length/7})
