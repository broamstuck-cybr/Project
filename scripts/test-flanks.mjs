import * as T from 'three'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import {buildPass} from '../src/world/pass.ts'
import {flankGeometry} from '../src/world/flanks.ts'

const scene=new T.Scene()
const maps=Array.from({length:5},()=>new T.MeshStandardMaterial())
const pass=buildPass(scene,maps,{selection:new Set()})
scene.updateMatrixWorld()
const digest=o=>createHash('sha256').update(JSON.stringify(o)).digest('hex')
const oldBaked={passSHA:'f6b072c832bca4760ee682be99c0cb9ad089867e10bd610d32c72af80a9d55c0',
  chart:3271,triangles:252876,solidFingerprint:'7984bd44b5c96cd6f32dea2f8c62eae22243205f8d857349123e800a7fefa4f9'}
if(process.argv.includes('--fingerprint')){
  console.log(digest(pass.solids))
  process.exit(0)
}
assert.equal(pass.solids.length,35)
assert.equal(digest(pass.solids),oldBaked.solidFingerprint,'Changed collision volumes')
assert.equal(pass.chart,oldBaked.chart-26,'Removed 28 stale charted forms and added two true flanks')
assert.equal(pass.mirrors.length,3)
const flanks=scene.children.filter(m=>m.name.endsWith('/ slate buttress'))
assert.equal(flanks.length,2)
let bakedTri=0
for(const m of flanks){
  const {position:p,normal:n,uv,uv1,chartOrigin}=m.geometry.attributes
  assert(m.isInstancedMesh&&m.count===1&&m.userData.charted&&m.castShadow&&m.receiveShadow)
  assert(m.material.userData.strata&&m.material.emissiveIntensity===1&&m.material.emissive.getHex()===0)
  assert.equal(m.material.roughness,.91)
  assert.equal(chartOrigin.count,1);assert(chartOrigin.getX(0)>0)
  assert.equal(uv1.count,p.count)
  for(const buffer of [p,n,uv,uv1,chartOrigin])assert(buffer.array.every(Number.isFinite))
  bakedTri+=p.count/3
}
assert.equal(bakedTri,2*3740)
const stats={}
for(const s of [-1,1]){
  const g=flankGeometry(s)
  const {position:p,normal:n,uv}=g.attributes
  for(const buffer of [p,n,uv])assert(buffer.array.every(Number.isFinite))
  const v=new T.Vector3(),w=v.clone(),x=v.clone(),y=v.clone()
  for(let j=0;j<p.count;j++)assert(Math.abs(v.fromBufferAttribute(n,j).length()-1)<1e-6)
  let smallest=Number.POSITIVE_INFINITY
  for(let i=0;i<g.index.count;i+=3){
    v.fromBufferAttribute(p,g.index.getX(i));w.fromBufferAttribute(p,g.index.getX(i+1));x.fromBufferAttribute(p,g.index.getX(i+2))
    const area=w.sub(v).cross(x.sub(v)).length()*.5
    smallest=Math.min(smallest,area)
    assert(area>1e-6,'Degenerate cliff triangle')
  }
  const ncol=23
  const crosses=[]
  for(let i=1;i<p.count/ncol;i++){
    for(let j=5;j<18;j++){
      v.fromBufferAttribute(n,i*ncol+j);y.fromBufferAttribute(n,(i-1)*ncol+j)
      crosses.push(T.MathUtils.radToDeg(v.angleTo(y)))
    }
  }
  crosses.sort((a,b)=>a-b)
  const p90=crosses[Math.floor(crosses.length*.9)]
  assert(p90<38)
  stats[s]={triangles:g.index.count/3,minArea:+smallest.toFixed(5),adjacentLateralNormalDeltaP90:+p90.toFixed(2)}
}
const c=new T.PerspectiveCamera(38,1280/720,.045,270)
c.position.set(3.55,1.16,.17);c.lookAt(0,1,0);c.updateMatrixWorld()
const ray=new T.Raycaster()
const oldCoarsePixels=[[39,154],[315,172],[322,251],[427,164],[747,149],[819,176],[817,247],[1123,105],[1116,177],[1171,205],[1100,281],[405,240]]
let newFlankPixels=0
for(const [x,y] of oldCoarsePixels){
  ray.setFromCamera(new T.Vector2((x+.5)/640-1,1-(y+.5)/360),c)
  const replacement=ray.intersectObjects(scene.children,false).find(h=>h.object.material?.isMeshStandardMaterial)
  assert.notEqual(replacement?.object.geometry.type,'DodecahedronGeometry')
  if(replacement?.object.name.includes('flank / slate'))newFlankPixels++
}
assert(newFlankPixels>=9)
assert.equal(scene.children.filter(m=>m.isInstancedMesh&&m.geometry.type==='DodecahedronGeometry'&&m.material.color.getHexString()==='7a8894')
  .reduce((count,m)=>count+m.count,0),12,'Expected only the untouched small rocks')
console.log('CPU only (exact rendered/baked meshes, not an art review)',{
  oldBaked,liveChart:pass.chart,originalTriangleProbes:oldCoarsePixels.length,sectionedRockProbes:newFlankPixels,sameSolids:pass.solids.length,
  newBakedTriangles:bakedTri,banks:stats
})
