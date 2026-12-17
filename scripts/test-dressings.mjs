// CPU gate only. Real lighting, bloom, alpha coverage in motion and performance
// must be checked using the production entry and actual GPU.
import * as T from 'three'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { buildPass } from '../src/world/pass.ts'
import { ivyLeaf } from '../src/world/dressings.ts'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const {props}=JSON.parse(await readFile('assets/manifest.json'))
const pixels=new Map(),maps={}
for(const {id,path} of props){
  const {data,info:{width,height,channels}}=await sharp(path).raw().toBuffer({resolveWithObject:true})
  assert.equal(channels,4)
  const t=new T.Texture()
  t.name=path;t.colorSpace=T.SRGBColorSpace;maps[id]=t
  pixels.set(t,(u,v)=>data[(Math.floor((1-v)*height)*width+Math.floor(u*width))*4+3]/255)
}
const scene=new T.Scene()
const pass=buildPass(scene,Array.from({length:5},()=>new T.MeshStandardMaterial()),{selection:new Set()},undefined,maps)
scene.updateMatrixWorld()
const surfaces=scene.children.filter(m=>m.userData.charted)
const hanging=scene.children.filter(m=>m.isInstancedMesh&&(m.material.map===maps.ivy_clump||m.material.map===maps.banner_tattered))
const metal=scene.getObjectByName('Hearth / forged crown')
const heat=scene.getObjectByName('Hearth / flame')
const stats={pennants:0,vines:0,seated:0,clamps:0,staves:0,triangles:0,batches:hanging.length+1}
const p=new T.Vector3(),q=p.clone(),r=p.clone()
const matrix=new T.Matrix4()
function validate(g,n){
  const {position,normal,uv}=g.attributes
  assert(position&&normal&&uv)
  for(const a of [position,normal,uv])assert(a.array.every(Number.isFinite))
  for(let i=0;i<g.index.count;i+=3){
    p.fromBufferAttribute(position,g.index.getX(i))
    q.fromBufferAttribute(position,g.index.getX(i+1))
    r.fromBufferAttribute(position,g.index.getX(i+2))
    assert(q.sub(p).cross(r.sub(p)).lengthSq()>1e-15,'Collapsed triangle at '+i/3)
  }
  stats.triangles+=n*g.index.count/3
}
validate(ivyLeaf(),0)
for(const mesh of hanging){
  const banner=mesh.material.map===maps.banner_tattered
  stats[banner?'pennants':'vines']+=mesh.count
  const g=mesh.geometry
  assert(mesh.castShadow&&mesh.receiveShadow&&mesh.userData.mobile)
  assert(!mesh.userData.charted)
  assert(mesh.material.emissiveIntensity===0)
  assert(mesh.material.alphaTest>.3&&mesh.material.alphaTest<.5)
  validate(g,mesh.count)
  const {position,uv}=g.attributes
  const a=pixels.get(mesh.material.map)
  const [u0,v0,u1]=[uv.getX(0),uv.getY(0),uv.getX(banner?18:8)]
  const fasteners=banner?[-.48,-.16,.16,.48]:[0]
  for(const x of fasteners){
    const fraction=banner?x/1.16+.5:.465
    assert(a(u0+(u1-u0)*fraction,v0)>mesh.material.alphaTest,'Transparent anchor on '+mesh.name)
  }
  for(let v=0;v<position.count;v++){
    if(Math.abs(position.getY(v))<1e-6)assert(Math.abs(position.getZ(v))<1e-6)
    assert(uv.getX(v)>0&&uv.getX(v)<1&&uv.getY(v)>0&&uv.getY(v)<1)
  }
  for(const [material,lib] of [[mesh.material,'standard'],[mesh.customDepthMaterial,'depth'],[mesh.customDistanceMaterial,'distance']]){
    assert.equal(material.side,T.DoubleSide)
    assert.equal(material.alphaTest,mesh.material.alphaTest)
    assert.equal(material.map,mesh.material.map)
    const programs={...T.ShaderLib[lib],uniforms:{}}
    material.onBeforeCompile(programs,{})
    assert.equal(programs.uniforms.hangingTime,pass.clock)
    assert(programs.vertexShader.includes('transformed.z+=hangingOffset(position).x'))
    assert(programs.fragmentShader.includes('#include <alphatest_fragment>'))
    if(lib==='standard'&&banner)assert(programs.fragmentShader.includes('diffuseColor.a*yarn.a'))
  }
  // Shoot from the anchored top seam out through the nearest real static
  // surface. A floating vine/crossbar has no outward shell at its root.
  for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,matrix)
    const dir=new T.Vector3(0,0,1).transformDirection(matrix)
    for(const x of fasteners){
      const start=new T.Vector3(x,0,0).applyMatrix4(matrix)
      const origin=start.clone().addScaledVector(dir,.12)
      const cast=new T.Raycaster(origin,dir.clone().negate(),0,.12)
      const hit=cast.intersectObjects(surfaces,false)
      assert(hit.length,'Detached anchor at '+start.toArray().join(','))
      if(banner)stats.clamps++
      else stats.seated++
    }
  }
}
assert.equal(stats.pennants,6)
assert.equal(stats.clamps,24)
assert(stats.vines>=32&&stats.seated===stats.vines)
assert.equal(metal.count,48)
assert(metal.castShadow&&metal.receiveShadow)
validate(metal.geometry,metal.count)
for(let i=0;i<metal.count;i++){
  metal.getMatrixAt(i,matrix)
  const foot=new T.Vector3(0,.01,.686).applyMatrix4(matrix)
  const cast=new T.Raycaster(foot.clone().add(new T.Vector3(0,.1,0)),new T.Vector3(0,-1,0),0,.1)
  assert(cast.intersectObjects(surfaces,false).length,'Detached grate at '+foot.toArray().join(','))
  stats.staves++
}
assert.equal(heat.material.uniforms.emberAtlas.value,maps.brazier_flame_sheet)
assert.equal(heat.material.depthWrite,false)
assert(heat.material.depthTest&&heat.material.fragmentShader.includes('gl_FragDepth'))
assert(heat.material.fragmentShader.includes('const int samples=16'))
assert.equal(heat.count,4)
console.log('CPU only: registered cutouts / matched PCF / anchored primary surfaces / real hearth volumes',stats)
