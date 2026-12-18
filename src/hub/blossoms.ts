import { T, green, materials, scene } from './kit.ts'

function flower() {
  const xyz:number[]=[],rgb:number[]=[],ix:number[]=[]
  for(let i=0;i<5;i++){
    const angle=i*Math.PI*.4
    const petal=(u:number,v:number,y:number,tint:number)=>{
      xyz.push(u*Math.cos(angle)-v*Math.sin(angle),y+.05*Math.sin(3*i)*u,v*Math.cos(angle)+u*Math.sin(angle))
      rgb.push(1,.4+.6*tint,.32+.67*tint)
      return xyz.length/3-1
    }
    const root=petal(0,0,.03,0)
    const fold=petal(.6,0,.08,.54)
    const notch=petal(.91,0,.24,1)
    for(const side of [-1,1]){
      const lip=petal(.43,side*.26,.19,.39)
      const flare=petal(.74,side*.34,.31,.75)
      const tip=petal(.96,side*.18,.3,1)
      if(side===1)ix.push(root,lip,fold, fold,lip,flare, fold,flare,tip, fold,tip,notch)
      else ix.push(root,fold,lip, fold,flare,lip, fold,tip,flare, fold,notch,tip)
    }
    ix.push(petal(0,0,.23,.14),petal(.18,.131,.11,-.26),petal(.18,-.131,.11,-.26))
  }
  const geometry=new T.BufferGeometry()
  geometry.setIndex(ix)
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  geometry.setAttribute('uv1',new T.Float32BufferAttribute(new Float32Array(xyz.length/3*2).fill(-1),2))
  geometry.computeVertexNormals()
  return geometry
}

type Crown={matrix:T.Matrix4;radius:number;color:T.Color;center:T.Vector3}
export function blossomLayer(crowns:Crown[]){
  const blooms=crowns.filter(c=>c.color.r>c.color.g*1.3&&c.color.r>.43&&c.center.y>0)
  const cluster=new T.InstancedMesh(flower(),materials[green]!,blooms.length*4)
  const up=new T.Vector3(0,1,0)
  const stem=new T.Object3D(),offset=new T.Vector3()
  const accents=blooms.map(({matrix,radius,color,center},index)=>{
    const transforms=[]
    const shrub=radius<.28&&center.y<1.38
    for(let i=0;i<4;i++){
      const phi=index*31.61+i*2.39996
      const y=.92-.21*i
      offset.set(Math.sin(phi)*Math.sqrt(1-y*y),y,Math.cos(phi)*Math.sqrt(1-y*y))
      stem.position.copy(offset).multiplyScalar(shrub ? .62 : .67).applyMatrix4(matrix)
      stem.quaternion.setFromUnitVectors(up,offset.transformDirection(matrix))
      stem.scale.setScalar(Math.min(.073,radius*(.183+.04*Math.cos(phi*5))))
      stem.updateMatrix()
      transforms.push(stem.matrix.clone())
    }
    const tint=color.b>.21?0xffd9dd:0xffc478
    return {center,radius,transforms,tone:color.clone().lerp(new T.Color(tint),.87)}
  })
  cluster.name='Coastal flowers'
  cluster.frustumCulled=false
  cluster.receiveShadow=true
  cluster.setColorAt(0,new T.Color())
  scene.add(cluster)
  const bounds=new T.Sphere()
  return (eye:T.Vector3,frustum:T.Frustum,reflected:boolean)=>{
    let n=0
    for(const {center,radius,transforms,tone} of accents){
      const dist=eye.distanceToSquared(center)
      if(dist>20**2)continue
      bounds.set(center,radius+.16)
      if(!frustum.intersectsSphere(bounds)){
        bounds.center.y=.036-center.y
        if(!reflected||!frustum.intersectsSphere(bounds))continue
      }
      const count=dist<8**2?3:dist<14**2?2:1
      for(let i=0;i<count;i++){
        cluster.setMatrixAt(n,transforms[i]!)
        cluster.setColorAt(n++,tone)
      }
    }
    cluster.count=n
    cluster.visible=n>0
    cluster.instanceMatrix.needsUpdate=true
    cluster.instanceColor!.needsUpdate=true
  }
}
