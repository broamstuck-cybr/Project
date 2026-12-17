import * as T from 'three'

// A mason's block is the intersection of the stock and a short list of
// tool planes. This produces physical facets with shared cut lines rather
// than rounding every edge or perturbing duplicate vertices independently.
type Cut=[number,number,number,number]
type V=T.Vector3
const axes=[new T.Vector3(1,0,0),new T.Vector3(0,1,0),new T.Vector3(0,0,1)]

function dressed(planes:Cut[],displace?:(v:V)=>void) {
  const xyz:number[]=[],uv:number[]=[]
  const raw=planes.map(([a,b,c,d])=>new T.Plane(new T.Vector3(a,b,c),-d).normalize())
  const temp=new T.Vector3(),cross=new T.Vector3()
  for(const plane of raw){
    const n=plane.normal
    const side=Math.abs(n.y)>.87?axes[0]!:axes[1]!
    const u=temp.crossVectors(side,n).normalize().clone()
    const v=cross.crossVectors(n,u).normalize().clone()
    const origin=n.clone().multiplyScalar(-plane.constant)
    let face=[[-2,-2],[2,-2],[2,2],[-2,2]].map(([a,b])=>origin.clone().addScaledVector(u,a!).addScaledVector(v,b!))
    for(const clip of raw){
      if(plane===clip)continue
      const f:V[]=[]
      for(let j=0;j<face.length;j++){
        const a=face[j]!,b=face[(j+1)%face.length]!
        const da=clip.distanceToPoint(a),db=clip.distanceToPoint(b)
        if(da<=1e-8)f.push(a)
        if((da>1e-8&&db< -1e-8)||(db>1e-8&&da< -1e-8))f.push(a.clone().lerp(b,da/(da-db)))
      }
      face=f
      if(face.length<3)break
    }
    if(face.length<3)continue
    // Keep all coincident positions identical in both draw & bake meshes.
    const axis=Math.abs(n.y)>.68?1:Math.abs(n.x)>Math.abs(n.z)?0:2
    for(const p of face){
      displace?.(p)
      p.set(...p.toArray().map(t=>Math.round(1e6*t)/1e6) as [number,number,number])
    }
    for(let i=2;i<face.length;i++){
      const p=face[0]!,q=face[i-1]!,r=face[i]!
      if(cross.crossVectors(temp.subVectors(q,p),v.subVectors(r,p)).lengthSq()<1e-14)continue
      for(const a of [p,q,r]){
        xyz.push(a.x,a.y,a.z)
        uv.push((axis===0?a.z:a.x)+.5,(axis===1?a.z:a.y)+.5)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.computeVertexNormals()
  return g
}

export function chisel(variant:number,style:'voussoir'|'step'|'base'|'rail') {
  const u=variant%2?1:-1,v=variant%3?1:-1
  const step=style==='step'
  const width=step?.008:style==='rail'?.022:.034
  const height=step?.127:.046
  const depth=step?.016:width
  const planes:Cut[]=[]
  for(const s of [-1,1]){
    planes.push([s,0,0,.5],[0,s,0,.5],[0,0,s,.5])
    for(const t of [-1,1]){
      planes.push([s/width,0,t/depth,.5/width+.5/depth-1])
      planes.push([s/width,t/height,0,.5/width+.5/height-1])
      planes.push([0,s/height,t/depth,.5/height+.5/depth-1])
    }
  }
  // Concentrated spalls chip the exposed front arris without lifting the
  // tread. Different hammer directions keep the fallen corners asymmetric.
  if(step){
    planes.push([u,.24,-.69,.5*(1+.24+.69)-.09-.013*variant])
    planes.push([-.43*u,.137,-.88,.5*(.43+.137+.88)-.032-.006*variant])
  }else{
    planes.push([u,.4*v,.61,.5*2.01-(.092+.018*variant)])
    planes.push([-.44*u,.72,-1,.5*2.16-(.07+.028*variant)])
    planes.push([.38*u,-.7,-1,.5*2.08-(.12+.02*variant)])
  }
  // World arch placement rotates local Y into the radial direction.
  // A true wedge fits the ring with a narrow radial mortar joint.
  return dressed(planes,style==='voussoir'?p=>{
    p.x*=.973+p.y*.269
    p.z+=Math.sign(p.z)*(.003+.011*variant)*Math.abs(p.x+.12)
  }:undefined)
}

export function drum(variant:number){
  const sides=14,planes:Cut[]=[[0,1,0,.5],[0,-1,0,.5]]
  for(let j=0;j<sides;j++){
    const a=(j+variant*.24)*Math.PI*2/sides,x=Math.sin(a),z=Math.cos(a)
    const radius=.492-.008*Math.cos(j*4.17+variant*.8)
    planes.push([x,0,z,radius],[x,.56,z,radius+.254],[x,-.56,z,radius+.251])
    if(j%4===variant%4)planes.push([x,.21,z,radius+.067])
  }
  return dressed(planes)
}
