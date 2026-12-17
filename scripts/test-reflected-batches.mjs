// CPU-only: drive the installed Three.js Reflector through its real oblique
// projection and the game's ripple guard, substituting only the GL draw sink.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import * as T from 'three'
import { buildPass } from '../src/world/pass.ts'
import { installReflectionBatches } from '../src/world/reflected-batches.ts'
import { rainwater } from '../src/world/sky.ts'
import { mirrorFootprint } from '../src/world/mirror-footprint.ts'

const scene=new T.Scene()
const pass=buildPass(scene,Array.from({length:5},()=>new T.MeshStandardMaterial()),{selection:new Set()})
const maps=scene.children.filter(m=>m.isInstancedMesh)
const bystander=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),12)
bystander.name='Moving actor outside fixed list'
bystander.userData.charted=true
for(let i=0;i<12;i++)bystander.setMatrixAt(i,new T.Matrix4().makeTranslation(i*30,1,-2))
scene.add(bystander)
const all=[...maps,bystander]
scene.updateMatrixWorld()
let beforeCalls=0
scene.onBeforeRender=()=>{beforeCalls++}
const prior=scene.onBeforeRender
const cpu={
  xr:{enabled:false},shadowMap:{autoUpdate:true,needsUpdate:false},
  state:{buffers:{depth:{setMask(){}}}},autoClear:true,
  outer:{},target:null,
  getActiveCubeFace(){return 0},getActiveMipmapLevel(){return 0},
  getRenderTarget(){return this.target},setRenderTarget(t){this.target=t},
  render(s,camera){
    s.updateMatrixWorld()
    camera.updateMatrixWorld()
    s.onBeforeRender(this,s,camera,this.target)
    this.inspect(s,camera,this.target)
  }
}
cpu.target=cpu.outer
const camera=new T.PerspectiveCamera(56,16/9,.05,250)
function shot([x,y,z,tx,ty,tz,fov],aspect=16/9,roll=0){
  camera.position.set(x,y,z);camera.lookAt(tx,ty,tz);camera.rotateZ(roll)
  camera.aspect=aspect;camera.fov=fov
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
}
function snapshot(m){
  const {instanceMatrix:matrix,instanceColor:color,geometry:g,count:n,visible}=m
  if(!g.boundingBox)g.computeBoundingBox()
  if(!m.boundingSphere)m.computeBoundingSphere()
  return {m,matrix,color,g,n,visible,chart:g.attributes.chartOrigin,
    faces:(g.index?.count??g.attributes.position.count)/3}
}
function restored(items){
  for(const {m,matrix,color,g,n,visible} of items){
    assert.ok(m.instanceMatrix===matrix&&m.instanceColor===color&&m.geometry===g&&m.count===n&&m.visible===visible,'failed to restore '+m.name)
  }
}
function fingerprint(){
  const hash=createHash('sha256')
  for(const m of all)for(const a of [m.instanceMatrix,m.instanceColor,m.geometry.attributes.chartOrigin])
    if(a)hash.update(a.array)
  return hash.digest('hex')
}
const before=fingerprint()
pass.prepareReflections()
const first=pass.water.onBeforeRender
pass.prepareReflections()
assert.equal(first,pass.water.onBeforeRender)
function draw(mirror,world=scene){
  mirror.onBeforeRender(cpu,world,camera,mirror.geometry,mirror.material,null)
}
function equalAt(a,i,b,j){
  for(let k=0;k<a.itemSize;k++)if(a.array[i*a.itemSize+k]!==b.array[j*b.itemSize+k])return false
  return true
}
const local=new T.Matrix4(),view=new T.Matrix4(),model=new T.Matrix4()
const point=new T.Vector4()
const broad=new T.Frustum()
let views=0,examined=0,retained=0,ambiguous=0,support=0,eligible=0,submitted=0,changed=0
let chartChecks=0,tintChecks=0,droppedBatches=0
// Independent homogeneous test of the oriented box of every instance, not
// just a few vertices. Dropping a box needs a common excluding clip plane;
// an edge crossing the view with no visible corner must be retained.
function inspect(items,c,target){
  const {x,y,z:w,w:h}=target.scissor
  const left=2*x/target.width-1,right=2*(x+w)/target.width-1
  const bottom=2*y/target.height-1,top=2*(y+h)/target.height-1
  assert.ok(target.scissorTest&&w>0&&h>0)
  view.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse)
  broad.setFromProjectionMatrix(view)
  views++
  for(const {m,matrix,color,g,n,visible,chart,faces} of items){
    const forbidden=m===bystander||m.userData.emitter||m.material.userData.weave||
      m.material.isShaderMaterial||m.name==='Sill ferns'||
      (m.material.vertexColors&&!m.name&&!m.userData.charted)
    if(forbidden||!visible){
      assert.ok(m.geometry===g&&m.instanceMatrix===matrix&&m.visible===visible&&m.count===n,'changed forbidden source '+m.name)
      continue
    }
    // Ignore objects the real Three projectObject() would already reject.
    if(m.frustumCulled&&!broad.intersectsObject(m))continue
    const count=m.visible?m.count:0
    if(count!==n)changed++
    if(!count)droppedBatches++
    if(m.visible&&m.geometry!==g){
      assert.equal(m.geometry.attributes.instanceMatrix,m.instanceMatrix)
      assert.equal(m.geometry.attributes.instanceColor,m.instanceColor??undefined)
      assert.ok(m.geometry.attributes.position.count===g.attributes.position.count)
    }
    const bb=g.boundingBox
    model.multiplyMatrices(view,m.matrixWorld)
    let j=0
    for(let i=0;i<n;i++){
      const kept=j<count&&equalAt(matrix,i,m.instanceMatrix,j)
      local.fromArray(matrix.array,i*16).premultiply(model)
      let common=63,hasPoint=false
      for(let k=0;k<8;k++){
        point.set((k&1?bb.max:bb.min).x,(k&2?bb.max:bb.min).y,(k&4?bb.max:bb.min).z,1).applyMatrix4(local)
        const {x:px,y:py,z:pz,w:pw}=point
        const outside=(px<left*pw?1:0)|(px>right*pw?2:0)|(py<bottom*pw?4:0)|
          (py>top*pw?8:0)|(pz< -pw?16:0)|(pz>pw?32:0)
        common&=outside
        if(!outside){support++;hasPoint=true}
      }
      if(!common&&!hasPoint)ambiguous++
      assert.ok(kept||common!==0,'discarded possibly intersecting box: '+m.name+' '+m.id+':'+i)
      if(!kept)continue
      if(color){assert.ok(equalAt(color,i,m.instanceColor,j));tintChecks++}
      if(chart){assert.ok(equalAt(chart,i,m.geometry.attributes.chartOrigin,j));chartChecks++}
      j++
    }
    assert.equal(j,count,'reordered or invented instance')
    examined+=n;retained+=count;eligible+=faces*n;submitted+=faces*count
  }
}
const shots=[
  [0,1.57,0,0,2.13,-10,56],[0,1.57,0,0,2.13,10,56],[-1,1.66,-3,7,2.24,-2,63],
  [1,1.66,-3,-7,2.24,-3,63],[-2.94,.674,-.55,-2.22,-.134,-3.11,54],
  [0,1.07,3.51,0,1,0,38],[0,1.07,-3.51,0,1,0,38],[3.55,1.16,.17,0,1,0,38],
  [.48,.53,-3.61,.1,3.11,-12,62],[-1.98,.922,-1.19,-3.49,1.22,-4.9,43],
  [0,1.6,10,0,1.3,9,48],[0,.021,-3,0,.018,-15,55]
]
function perform(){
  const z=camera.position.z
  pass.cull(z)
  pass.mirrors.forEach((m,i)=>m.visible=!i||Math.abs(z-m.position.z)<12)
  const visible=pass.mirrors.map(m=>m.visible)
  const items=all.map(snapshot)
  for(const m of pass.mirrors)if(m.visible){
    cpu.inspect=(_,c,t)=>inspect(items,c,t)
    draw(m)
    assert.equal(scene.onBeforeRender,prior)
    assert.deepEqual(pass.mirrors.map(m=>m.visible),visible)
    assert.equal(cpu.target,cpu.outer)
    assert.equal(cpu.shadowMap.autoUpdate,true)
    restored(items)
  }
}
for(const probe of shots){shot(probe);perform()}
for(let i=0;i<54;i++){
  const a=i*Math.PI/9
  shot([4.12*Math.sin(a),.12+(i%7)*.57,-12+.524*i,Math.cos(a),1.31,Math.sin(a)*3.9,39+(i%5)*7],
    [16/9,1,375/812][i%3],.19*Math.sin(2*a))
  if(i%4===0)camera.setViewOffset(1500,900,55,84,975,720)
  perform()
  camera.clearViewOffset()
}
assert.equal(beforeCalls,views)
assert.equal(fingerprint(),before)
assert.ok(views>40&&submitted/eligible<.75&&changed>100&&chartChecks>1000&&tintChecks>1000&&support>10000&&ambiguous>10)
// A failure after culling must not leak a subset into a main/shadow draw.
shot(shots[0]);pass.cull(0)
pass.mirrors.forEach(m=>m.visible=true)
const items=all.map(snapshot)
cpu.inspect=()=>{
  assert.ok(items.some(({m,n,visible})=>visible&&(!m.visible||m.count<n)))
  throw Error('injected reflection failure')
}
assert.throws(()=>draw(pass.water),/injected reflection failure/)
assert.ok(pass.mirrors.every(m=>m.visible))
assert.equal(scene.onBeforeRender,prior)
assert.equal(cpu.target,cpu.outer)
assert.equal(cpu.shadowMap.autoUpdate,true)
assert.equal(cpu.xr.enabled,false)
restored(items)
assert.equal(fingerprint(),before)
// No narrowing for pending shadow refresh, array override or a changed mesh.
cpu.inspect=()=>restored(items)
cpu.shadowMap.needsUpdate=true;draw(pass.water);cpu.shadowMap.needsUpdate=false
scene.overrideMaterial=new T.MeshDepthMaterial();draw(pass.water);scene.overrideMaterial=null
const fixture=new T.Scene()
const pond=rainwater(fixture),clip=mirrorFootprint(pond.geometry)
const render=pond.onBeforeRender
pond.onBeforeRender=(...args)=>{
  if(!clip(args[2],pond.matrixWorld,pond.getRenderTarget()))return
  render.apply(pond,args)
}
const row=()=>new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),12)
const controls=Array.from({length:8},row)
for(const m of controls){
  for(let i=0;i<m.count;i++)m.setMatrixAt(i,new T.Matrix4().makeTranslation(20*i,1,-4))
  fixture.add(m)
}
controls[0].instanceMatrix.setUsage(T.DynamicDrawUsage)
controls[1].animations.push(new T.AnimationClip('motion',1,[]))
controls[2].material.displacementMap=new T.Texture()
controls[3].material.userData.weave=true
fixture.updateMatrixWorld()
installReflectionBatches(fixture,[pond],controls)
controls[4].position.x=.2
controls[5].instanceMatrix.needsUpdate=true
controls[6].geometry.attributes.position.needsUpdate=true
fixture.updateMatrixWorld()
const unaffected=controls.slice(0,-1).map(snapshot)
let fixtureCalls=0
cpu.inspect=()=>{
  fixtureCalls++
  restored(unaffected)
  assert.equal(controls.at(-1).count,1)
}
draw(pond,fixture)
assert.equal(fixtureCalls,1)
assert.equal(controls.at(-1).count,12)
console.log(JSON.stringify({renderer:'CPU sink; real Three.js Reflector and pass',views,examined,
  retained,support,ambiguous,chartChecks,tintChecks,changed,droppedBatches,
  scopedTriangles:{before:eligible,after:submitted},motionAndRestore:'pass'},null,2))
