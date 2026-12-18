import config from '../data/sanctuary_environment.json' with {type:'json'}
import {T,plan,scene} from './kit.ts'
import {artisan,type District} from './artisan.ts'
import type { HarborVisibility } from './visibility.ts'

interface Cell {
  id:District
  center:T.Vector3
  radius:number
  wanted:boolean
  node?:T.Group
  pending?:Promise<void>
  retry:number
  bounds:T.Box3
}

// Only the small, non-structural dressing is disposable. The player never
// loses a stair, collision, light, shadow caster or fast-travel target.
export function streamDistricts(visibility:HarborVisibility,refresh:()=>void,load=fetch) {
  let released=0,read=0,errors=0,hidden=0,disposed=false
  const cells:Cell[]=config.cells.map(row=>{
    const id=row.site as District,site=plan[id]
    return {id,center:new T.Vector3(site.x,row.height,site.z),radius:row.radius,
      wanted:false,bounds:new T.Box3(),retry:0}
  })
  const clip=new T.Matrix4(),frustum=new T.Frustum(),reflected=new T.Box3()
  function release(c:Cell){
    if(!c.node)return
    c.node.removeFromParent()
    c.node.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose()})
    c.node=undefined
    released++
    refresh()
  }
  function planLoads(...eyes: T.Vector3[]){
    if(disposed)return
    for(const c of cells){
      const threshold=c.radius+(c.wanted?27:21)
      c.wanted=c.id==='plaza'||eyes.some(e=>c.center.distanceToSquared(e)<threshold*threshold)
      if(!c.wanted){release(c);continue}
      if(c.node||c.pending||performance.now()<c.retry)continue
      c.pending=load('./districts/'+c.id+'.json?v=1').then(async r=>{
        if(!r.ok)throw Error('District response '+r.status)
        const recipe=await r.json()
        if(!c.wanted||disposed)return
        if(recipe.site!==c.id)throw Error('Mismatched district')
        c.node=artisan(recipe,scene)
        c.bounds.setFromObject(c.node)
        read++
        refresh()
      }).catch(()=>{errors++;c.retry=performance.now()+30000}).finally(()=>{c.pending=undefined})
    }
  }
  return {
    async prepare(...eyes:T.Vector3[]){
      planLoads(...eyes)
      await Promise.all(cells.map(c=>c.pending))
    },
    update(camera:T.PerspectiveCamera,mirrors:boolean,...extras:T.Vector3[]){
      planLoads(camera.position,...extras)
      camera.updateMatrixWorld()
      frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      hidden=0
      for(const c of cells){
        if(!c.node)continue
        const box=c.bounds
        const direct=frustum.intersectsBox(box)&&!visibility.hidden(box)
        // Always retain reflected detail when it could project into the basin
        // or a puddle. Both use the same y=.018 mirrored camera.
        reflected.copy(box)
        reflected.min.y=.036-box.max.y
        reflected.max.y=.036-box.min.y
        c.node.visible=direct||(mirrors&&frustum.intersectsBox(reflected))
        if(!c.node.visible)hidden++
      }
    },
    report:()=>({sites:cells.filter(c=>c.node).map(c=>c.id),read,released,errors,hidden,depthReads:visibility.reads}),
    dispose(){disposed=true;for(const c of cells)release(c)}
  }
}
