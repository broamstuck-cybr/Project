import * as T from 'three'

// A non-overlapping secondary UV chart per major face, offset per instance.
// Both the offline triangle exporter and the production scene call this exact mapping.
export const tile=8, width=1536, columns=width/(3*tile)
export function charts(g:T.BufferGeometry,list:T.Matrix4[],start:number) {
  const geometry=g.index?g.toNonIndexed():g.clone()
  geometry.computeBoundingBox()
  const box=geometry.boundingBox!
  const p=geometry.attributes.position!
  const uv=new Float32Array(p.count*2)
  const P=new T.Vector3(),Q=new T.Vector3(),R=new T.Vector3(),N=new T.Vector3()
  for(let i=0;i<p.count;i+=3){
    P.fromBufferAttribute(p,i);Q.fromBufferAttribute(p,i+1);R.fromBufferAttribute(p,i+2)
    N.crossVectors(Q.sub(P),R.sub(P)).normalize()
    const [x,y,z]=[Math.abs(N.x),Math.abs(N.y),Math.abs(N.z)]
    const axis=x>y&&x>z?0:y>z?1:2
    for(let j=i;j<i+3;j++){
      box.getParameter(P.fromBufferAttribute(p,j),Q)
      const u=axis===0?Q.z:Q.x,v=axis===1?Q.z:Q.y
      uv[2*j]=tile*axis+1.5+(tile-3)*u
      uv[2*j+1]=(N.getComponent(axis)>0?tile:0)+1.5+(tile-3)*v
    }
  }
  geometry.setAttribute('uv1',new T.BufferAttribute(uv,2))
  const offsets=new Float32Array(list.length*2)
  list.forEach((matrix,i)=>{
    const s=new T.Vector3().setFromMatrixScale(matrix)
    const large=Math.max(s.x*s.y,s.x*s.z,s.y*s.z)>.42
    offsets[i*2]=large?(start%columns)*3*tile:-100
    offsets[i*2+1]=large?Math.floor(start/columns)*2*tile:0
    if(large)start++
  })
  geometry.setAttribute('chartOrigin',new T.InstancedBufferAttribute(offsets,2))
  return {geometry,next:start}
}
