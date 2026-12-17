import { Kit, T, rock } from './kit.ts'

export const waterline = -11.4
export const coastBounds = 144
type Islands = ReadonlyArray<ReadonlyArray<number>>

// Slipping layers fractured along a common bedding plane. The seal below
// mean low water stays hidden at the maximum displacement of the swell.
function outcrop(seed:number, layered=false) {
  const p:number[] = [], index:number[] = []
  const sides = layered ? 15 : 9
  const profile = layered
    ? [[-.4,1.1],[.17,1.04],[.32,1.0],[.49,.90],[.56,.84],[.65,.88],[.76,.79],[.88,.70],[.94,.58],[1,.41]] as const
    : [[-.4,1.1],[.24,1],[.58,.84],[.67,.91],[.92,.76],[1,.53]] as const
  for (const [j,[y,r]] of profile.entries()) for (let i=0;i<sides;i++) {
    const angle = i*2*Math.PI/sides
    const radial = r*(.99+.18*Math.cos(angle*3+seed)+.085*Math.sin(angle*5+seed+j*.56))
    const x = radial*Math.cos(angle), z = radial*Math.sin(angle)
    p.push(x-.21*y,y+.12*x+(layered?.026*Math.sin(angle*4+seed):.052*Math.sin(i*9+seed)),z+.09*y)
    if (j) {
      const a=(j-1)*sides+i, b=(j-1)*sides+(i+1)%sides
      index.push(a,a+sides,b, b,a+sides,b+sides)
    }
  }
  const top=(profile.length-1)*sides
  for(let i=1;i<sides-1;i++) index.push(top,top+i+1,top+i)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setIndex(index)
  if(layered){g.computeVertexNormals(); return g}
  const flat=g.toNonIndexed()
  flat.computeVertexNormals()
  g.dispose()
  return flat
}

export function littoralRocks(islands:Islands) {
  const rocks = new Kit()
  const layered=new URLSearchParams(globalThis.location?.search).get('shoreDetail')==='layers'
  const blocks = [.4,3.8,7.4].map(seed=>outcrop(seed,layered))
  // Isolate the stream so adding a skerry never shifts a baked chart or tree.
  let seed=27931
  const next=()=> (seed=Math.imul(seed,48271)>>>0)/4294967296
  for(const [i,[x=0,z=0,r=0]] of islands.entries()) {
    const count=Math.floor(r*1.8)
    for(let j=0;j<count;j++) {
      const a=(j+next()*.69)*2*Math.PI/count
      const X=x+Math.sin(a)*r, Z=z+Math.cos(a)*r
      if(islands.some(([cx=0,cz=0,cr=0],k)=>k!==i && Math.hypot(X-cx,Z-cz)<cr-.25)) continue
      const tall=next()>.64, reach=next()*1.77
      rocks.at(X,waterline-.65,Z,a,()=>{
        for(let k=0;k<4;k++){
          const dx=(next()-.5)*(k===0?.7:3.7)
          const dz=1.53+reach+next()*1.3+k*.56
          const h=(k===0 && tall?3.3+next()*4.1:1.06+next()*1.87)/(1+.27*k)
          rocks.at(dx,0,dz,.32+next()*.35,()=>rocks.add(
            blocks[(j+k)%blocks.length]!,0,0,0,.65+next()*1.25,h,.49+next()*.93,
            k%2?0x666264:0x897468,rock))
        }
      })
    }
  }
  blocks.forEach(g=>g.dispose())
  const layer=rocks.finish('littoral')
  // Below the walkable deck and the GI volume, sampled through the existing
  // rock material. No new walk colliders, lightmap charts or shadow casters.
  for(const o of layer.children) o.castShadow=false
  return layer
}

// Rasterize the exact water-plane cut of indexed, transformed triangles.
// A two-pass chamfer then propagates distances out to the breakers. R16F,
// 18.75 cm per texel, computed once for both the mirror and the sky probe.
export function shoreDistance(root:T.Object3D) {
  const size=768, m=coastBounds/size, grid=new Float32Array(size*size).fill(18)
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
  const hit=new T.Vector3(), end=new T.Vector3()
  let count=0
  function stamp() {
    const x=(hit.x+coastBounds*.5)/m-.5, z=(hit.z+coastBounds*.5)/m-.5
    const dx=(end.x-hit.x)/m, dz=(end.z-hit.z)/m
    const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)*2))
    for(let i=0;i<=n;i++) {
      const u=x+dx*i/n,v=z+dz*i/n
      const ix=Math.floor(u), iz=Math.floor(v)
      if(ix<0||iz<0||ix>=size-1||iz>=size-1) continue
      for(let j=iz;j<=iz+1;j++) for(let k=ix;k<=ix+1;k++){
        const t=j*size+k
        grid[t]=Math.min(grid[t]!,m*Math.hypot(k-u,j-v))
      }
    }
  }
  function cross(p:T.Vector3,q:T.Vector3) {
    if((p.y<waterline)===(q.y<waterline)) return
    const v=count++?end:hit
    v.lerpVectors(p,q,(waterline-p.y)/(q.y-p.y))
  }
  root.updateWorldMatrix(true,true)
  root.traverse(o=>{
    if(!(o instanceof T.Mesh) || o.userData.kind!==rock ||
       !['headland','littoral','sea stacks'].includes(o.parent?.name||'')) return
    const geo=o.geometry, pos=geo.getAttribute('position')
    const load=(p:T.Vector3,i:number)=>p.fromBufferAttribute(pos,geo.index?.getX(i)??i).applyMatrix4(o.matrixWorld)
    const n=geo.index?.count??pos.count
    for(let i=0;i<n;i+=3) {
      load(a,i);load(b,i+1);load(c,i+2)
      count=0
      cross(a,b);cross(b,c);cross(c,a)
      if(count===2)stamp()
    }
  })
  for(const step of [1,-1]){
    const start=step===1?1:size-2
    for(let y=start;y>0&&y<size-1;y+=step) for(let x=start;x>0&&x<size-1;x+=step){
      const i=y*size+x, prev=i-step*size
      grid[i]=Math.min(grid[i]!,grid[i-step]!+m,grid[prev]!+m,
        Math.min(grid[prev-1]!,grid[prev+1]!)+m*Math.SQRT2)
    }
  }
  const pixels=Uint16Array.from(grid,n=>T.DataUtils.toHalfFloat(n))
  const t=new T.DataTexture(pixels,size,size,T.RedFormat,T.HalfFloatType)
  t.magFilter=t.minFilter=T.LinearFilter
  t.needsUpdate=true
  return t
}
