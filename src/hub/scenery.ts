import { MeshoptSimplifier as simplify } from 'three/addons/libs/meshopt_simplifier.module.js'
import { T, rock, tiles, green, glass, scene, regions } from './kit.ts'

function reduced(g:T.BufferGeometry,error:number) {
  const ix=g.index!.array
  const position=g.getAttribute('position').array as Float32Array
  const [indices]=simplify.simplify(
    new Uint32Array(ix),position,3,3*Math.floor(ix.length/24),error,['ErrorAbsolute','Permissive'])
  if(indices.length>.89*ix.length)return g
  const lod=new T.BufferGeometry()
  for(const [name,attr] of Object.entries(g.attributes))lod.setAttribute(name,attr)
  lod.setIndex(new T.BufferAttribute(indices,1))
  lod.boundingBox=g.boundingBox
  lod.boundingSphere=g.boundingSphere
  return lod
}

// WHY: The sun only needs world-space positions. Share one indexed caster for
// still architecture, leaving animated and streamed objects on their own paths.
function staticShadow(parts:T.BufferGeometry[],layer:number) {
  const vertices=parts.reduce((sum,g)=>sum+g.getAttribute('position').count,0)
  const positions=new Float32Array(vertices*3)
  const triangles=new Uint32Array(parts.reduce((sum,g)=>sum+g.index!.count,0))
  let offset=0,base=0
  for(const g of parts){
    const p=g.getAttribute('position')
    positions.set(p.array,base*3)
    for(const id of g.index!.array)triangles[offset++]=base+id
    base+=p.count
  }
  const [remap,count]=simplify.compactMesh(triangles)
  const compact=new Float32Array(count*3)
  for(let i=0;i<vertices;i++){
    const to=remap[i]!
    if(to>=count)continue
    for(let a=0;a<3;a++)compact[3*to+a]=positions[3*i+a]!
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(compact,3))
  g.setIndex(new T.BufferAttribute(triangles,1))
  const caster=new T.Mesh(g,new T.MeshBasicMaterial())
  caster.name='Fixed masonry and ironwork shadows'
  caster.layers.set(layer)
  caster.castShadow=true
  scene.add(caster)
}

export async function scenery(shadowLayer:number){
  if(!simplify.supported)return ()=>{}
  await simplify.ready
  const districts=new Set([...regions,'causeway','streets','headland','sea stacks','littoral'])
  const parts:T.BufferGeometry[]=[]
  const objects:{mesh:T.Mesh;full:T.BufferGeometry;lod:T.BufferGeometry;error:number}[]=[]
  for(const group of scene.children) {
    if(!districts.has(group.name))continue
    for(const o of group.children){
      if(!(o instanceof T.Mesh)||o instanceof T.InstancedMesh)continue
      const k=o.userData.kind
      if(k===green||k===glass||k===undefined)continue
      if(k===rock)o.renderOrder=group.name==='sea stacks'?7:6
      const g=o.geometry as T.BufferGeometry
      if(!g.index)continue
      const error=group.name==='sea stacks' ? .16 : k===rock ? .032 : .015
      g.computeBoundingBox()
      g.computeBoundingSphere()
      o.intersectsFrustum=(f:T.Frustum|T.FrustumArray)=>f.intersectsBox(g.boundingBox!)
      const lod=k!==tiles&&g.index.count>1800?reduced(g,error):g
      if(lod!==g)objects.push({mesh:o,full:g,lod,error})
      if(o.castShadow) {
        const shadowLod = k !== tiles && g.index.count > 1200 ? reduced(g, Math.max(error, .042)) : lod
        parts.push(shadowLod)
        o.castShadow=false
      }
    }
  }
  if(parts.length)staticShadow(parts,shadowLayer)
  return (eye:T.PerspectiveCamera,height:number)=>{
    const scale=height*.5*eye.projectionMatrix.elements[5]
    for (const {mesh,full,lod,error} of objects){
      const limit=error*scale*(mesh.geometry===full?1:.87)
      mesh.geometry=full.boundingBox!.distanceToPoint(eye.position)>limit?lod:full
    }
  }
}

const architecture = 28, backdrop = 29

// WHY: Reuse only the opaque world at the exact same camera pose. Keeping its
// 24-bit depth preserves silhouettes, contacts, light shafts and puddle masks.
export function staticLayer(renderer:T.WebGLRenderer,camera:T.PerspectiveCamera,
  mirror:T.Camera,sun:T.DirectionalLight,sky:T.Mesh){
  const groups=new Set([...regions,'causeway','streets','headland','sea stacks','littoral'])
  const wall=new T.WebGLRenderTarget(1,1,{
    type:T.HalfFloatType,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),
    minFilter:T.NearestFilter,magFilter:T.NearestFilter,
  })
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{image:{value:wall.texture},z:{value:wall.depthTexture}},
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`uniform sampler2D image,z;
      void main(){
        ivec2 p=ivec2(gl_FragCoord.xy);
        gl_FragColor=texelFetch(image,p,0);
        gl_FragDepth=texelFetch(z,p,0).r;
      }`,
    depthFunc:T.AlwaysDepth,
  }))
  quad.name='Still architecture'
  quad.layers.set(backdrop)
  quad.renderOrder=-100
  quad.frustumCulled=false
  scene.add(quad)
  sky.layers.set(architecture)
  mirror.layers.enable(architecture)
  sun.shadow.camera.layers.enable(architecture)
  for(const group of scene.children){
    if(group instanceof T.Light)group.layers.enable(architecture)
    if(groups.has(group.name))for(const o of group.children){
      if(o instanceof T.Mesh&&!o.material.transparent&&o.userData.kind!==green&&o.userData.kind!==tiles)o.layers.set(architecture)
    }
  }
  const artisan=(e:{child:T.Object3D})=>{
    if(!e.child.name.startsWith('Artisan '))return
    for(const o of e.child.children)if(o instanceof T.Mesh&&!o.material.transparent&&o.userData.kind!==green){
      o.layers.set(architecture)
    }
    last=-Infinity
  }
  scene.addEventListener('childadded',artisan)
  scene.addEventListener('childremoved',artisan)
  const pose=new T.Matrix4(),lens=new T.Matrix4()
  let last=-Infinity
  const stable=(a:T.Matrix4,b:T.Matrix4)=>a.elements.every((v,i)=>Math.abs(v-b.elements[i]!)<.000013)
  return {
    invalidate(){last=-Infinity},
    dispose(){scene.removeEventListener('childadded',artisan);scene.removeEventListener('childremoved',artisan);wall.dispose();quad.geometry.dispose();quad.material.dispose()},
    update(t:number,active:boolean){
      if(!camera.layers.isEnabled(0)){last=-Infinity;return}
      const {width,height}=renderer.domElement
      camera.layers.enable(architecture)
      camera.layers.disable(backdrop)
      if(!active||!stable(camera.matrixWorld,pose)||!stable(camera.projectionMatrix,lens)){
        pose.copy(camera.matrixWorld)
        lens.copy(camera.projectionMatrix)
        last=-Infinity
        return
      }
      if(t<last||t-last>.32||width!==wall.width||height!==wall.height||renderer.shadowMap.needsUpdate){
        last=t
        wall.setSize(width,height)
        const mask=camera.layers.mask, rt=renderer.getRenderTarget()
        camera.layers.set(architecture)
        renderer.setRenderTarget(wall)
        if(!renderer.autoClear)renderer.clear()
        try{renderer.render(scene,camera)}
        finally{renderer.setRenderTarget(rt);camera.layers.mask=mask}
      }
      camera.layers.disable(architecture)
      camera.layers.enable(backdrop)
    },
  }
}
