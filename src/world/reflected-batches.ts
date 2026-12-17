import * as T from 'three'
import type { Reflector } from 'three/addons/objects/Reflector.js'

// Only the author's fixed masonry, metalwork and grit. No scene-wide inference:
// a StandardMaterial can still move its vertices in onBeforeCompile (e.g. rushes).
function prepare(mesh:T.InstancedMesh){
  const {geometry,material,instanceMatrix,instanceColor,count}=mesh
  const position=geometry.attributes.position
  const origin=geometry.attributes.chartOrigin
  if(count<4||!(material instanceof T.MeshStandardMaterial)||material.transparent||
    material.displacementMap||material.userData.weave||mesh.morphTexture||
    mesh.children.length||mesh.animations.length||geometry.morphAttributes.position||
    !(position instanceof T.BufferAttribute)||instanceMatrix.usage!==T.StaticDrawUsage||
    (origin&&!(origin instanceof T.InstancedBufferAttribute)))return
  for(const [name,a] of Object.entries(geometry.attributes)){
    if(a instanceof T.InstancedBufferAttribute&&name!=='chartOrigin')return
    if(a instanceof T.InterleavedBufferAttribute)return
  }
  mesh.updateWorldMatrix(true,false)
  // Keep the original full sphere, including its sort centre, through both passes.
  if(!mesh.boundingSphere)mesh.computeBoundingSphere()
  if(!geometry.boundingBox)geometry.computeBoundingBox()
  const world=mesh.matrixWorld.clone(),matrix=new T.Matrix4()
  const boxes=Array.from({length:count},(_,i)=>{
    mesh.getMatrixAt(i,matrix)
    return geometry.boundingBox!.clone().applyMatrix4(matrix.premultiply(world)).expandByScalar(.002)
  })
  // A private reflected VAO keeps the outer renderer's draw list, colors and
  // baked atlas intact. Preserve input order and the original mesh ID.
  const reduced=geometry.clone()
  const pairs:[T.InstancedBufferAttribute,T.InstancedBufferAttribute,number][]=[]
  function allocate(name:string,a:T.InstancedBufferAttribute){
    const copy=new T.InstancedBufferAttribute(new Float32Array(a.array.length),a.itemSize)
    copy.setUsage(T.DynamicDrawUsage)
    // Attaching all three buffers also releases them with reduced.dispose().
    reduced.setAttribute(name,copy)
    pairs.push([a,copy,a.version])
    return copy
  }
  const matrices=allocate('instanceMatrix',instanceMatrix)
  const colors=instanceColor?allocate('instanceColor',instanceColor):null
  if(origin)allocate('chartOrigin',origin)
  const positionVersion=position.version
  const kept=new Int32Array(count)
  let last=-1,swapped=false,disposed=false
  mesh.addEventListener('dispose',()=>{disposed=true;reduced.dispose()})
  return {
    select(frustum:T.Frustum){
      // A changed transform, invalidated buffer or animated replacement must
      // fall back to its ordinary, complete draw rather than use stale bounds.
      if(disposed||!mesh.visible||mesh.geometry!==geometry||mesh.material!==material||
        mesh.count!==count||mesh.instanceMatrix!==instanceMatrix||mesh.instanceColor!==instanceColor||
        !mesh.matrixWorld.equals(world)||mesh.children.length||mesh.animations.length||mesh.morphTexture||
        material.displacementMap||geometry.attributes.position!==position||position.version!==positionVersion||
        geometry.attributes.chartOrigin!==origin||pairs.some(([a,,version])=>a.version!==version))return
      let n=0,changed=false
      for(let i=0;i<count;i++){
        if(!frustum.intersectsBox(boxes[i]!))continue
        if(kept[n]!==i){kept[n]=i;changed=true}
        n++
      }
      if(n===count){last=-1;return}
      if(n===0){mesh.visible=false;swapped=true;return}
      if(changed||n!==last){
        for(const [source,dest] of pairs){
          for(let i=0;i<n;i++)dest.copyAt(i,source,kept[i]!)
          dest.clearUpdateRanges()
          dest.addUpdateRange(0,n*dest.itemSize)
          dest.needsUpdate=true
        }
        last=n
      }
      swapped=true
      mesh.geometry=reduced
      mesh.instanceMatrix=matrices
      mesh.instanceColor=colors
      mesh.count=n
    },
    restore(){
      if(!swapped)return
      swapped=false
      mesh.visible=true
      mesh.geometry=geometry
      mesh.instanceMatrix=instanceMatrix
      mesh.instanceColor=instanceColor
      mesh.count=count
    }
  }
}

// Reflector constructs its oblique projection inside its own draw. Only narrow
// batches once that exact camera and the ripple-padded target scissor are known.
export function installReflectionBatches(scene:T.Scene,mirrors:Reflector[],fixed:T.InstancedMesh[]){
  const batches=fixed.map(prepare).filter(b=>b!==undefined)
  const vp=new T.Matrix4(),frustum=new T.Frustum()
  for(const mirror of mirrors){
    const draw=mirror.onBeforeRender
    mirror.onBeforeRender=(...args)=>{
      const [renderer,s,camera]=args
      if(s!==scene||scene.overrideMaterial||renderer.xr.enabled||renderer.shadowMap.needsUpdate)
        return draw.apply(mirror,args)
      const reflected=mirror.getReflectionCamera(camera),target=mirror.getRenderTarget()
      const previous=scene.onBeforeRender,outerTarget=renderer.getRenderTarget()
      const face=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel()
      const shadows=renderer.shadowMap.autoUpdate
      scene.onBeforeRender=(...nested)=>{
        previous.apply(scene,nested)
        if(nested[2]!==reflected||renderer.getRenderTarget()!==target||!target.scissorTest)return
        const {x,y,z:w,w:h}=target.scissor
        if(w<=0||h<=0)return
        const W=target.width,H=target.height
        vp.set(W/w,0,0,(W-2*x-w)/w,
          0,H/h,0,(H-2*y-h)/h,
          0,0,1,0, 0,0,0,1)
        vp.multiply(reflected.projectionMatrix).multiply(reflected.matrixWorldInverse)
        frustum.setFromProjectionMatrix(vp,T.WebGLCoordinateSystem,reflected.reversedDepth)
        for(const batch of batches)batch.select(frustum)
      }
      try{draw.apply(mirror,args)}
      catch(error){
        // The addon's normal return restores these, but its throw path does not.
        renderer.shadowMap.autoUpdate=shadows
        renderer.setRenderTarget(outerTarget,face,level)
        throw error
      }finally{
        scene.onBeforeRender=previous
        for(const batch of batches)batch.restore()
      }
    }
  }
}
