import data from '../data/sanctuary_environment.json' with { type: 'json' }
import { T, plan, scene } from './kit.ts'
import { socketPosition, type Site } from './landmarkLayout.ts'

export function weather(name:string) {
  return data.weather[name as keyof typeof data.weather] ?? data.weather['After rain']
}
export function lanternSchedule(hour:number) {
  const h=((hour%24)+24)%24
  const i=data.clock.findIndex(key=>key.hour>h)
  const a=data.clock[i-1]!,b=data.clock[i]!
  return T.MathUtils.lerp(a.lanterns,b.lanterns,T.MathUtils.smoothstep(h,a.hour,b.hour))
}

// Static world, collision and mission state always remain resident. Only the
// local ambient effects go dormant, with a 5 m exit margin at cell boundaries.
export function createDistricts() {
  const petal=new T.BufferGeometry()
  const points=[0,-.13,0],faces:number[]=[],shade=[1,.6,.53]
  const segments=18
  for(let i=0;i<segments;i++){
    const a=2*Math.PI*i/segments
    const half=Math.sin(a)*(.52+.13*Math.cos(a))
    const z=Math.cos(a)-(i===0?.16:0)
    points.push(half,.38*half*half+.19*z*z,z)
    shade.push(1,.84+.12*z,.78+.1*z)
    faces.push(0,i+1,(i+1)%segments+1)
  }
  petal.setAttribute('position',new T.Float32BufferAttribute(points,3))
  petal.setAttribute('color',new T.Float32BufferAttribute(shade,3))
  petal.setIndex(faces)
  const cells=data.cells.map(cell=>{
    const site=plan[cell.site as Site|'plaza']
    const type=cell.layer
    const center=new T.Vector3(site.x,cell.height,site.z)
    if(type==='ember')center.fromArray(socketPosition('forge','Light'))
    const leaf=type==='petal'
    const material=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:leaf,transparent:true,depthWrite:false,forceSinglePass:true,
      color: leaf ? 0xffb9b0 : type==='spray'?0xaff4ff:type==='ember'?0xff7d32:0xffdc94,
      blending:leaf?T.NormalBlending:T.AdditiveBlending})
    const batch=new T.InstancedMesh(petal,material,cell.count)
    batch.name=cell.site+' '+type
    batch.position.copy(center)
    batch.frustumCulled=false
    const q=new T.Object3D()
    let seed=cell.seed
    const random=()=> (seed=(1664525*seed+1013904223)>>>0)/4294967296
    const particles=Array.from({length:cell.count},(_,i)=>{
      const a=random()*6.283, radius=cell.radius*Math.sqrt(random())
      let x=radius*Math.cos(a),z=radius*Math.sin(a)
      if(type==='spray'){x=(i%2?7:-7)+(random()-.5)*3;z=5.48+random()*1.68}
      if(type==='ember'){x*=.12;z*=.12}
      return {x,z,a,v:.6+random()*.8,phase:random(),size:(.53+random())*(leaf?.028:type==='spray'?.031:.019)}
    })
    scene.add(batch)
    return (eye:T.Vector3,t:number,enabled:boolean)=>{
      const range=cell.radius+(batch.visible?28:23)
      batch.visible=enabled&&(!!cell.keep||center.distanceToSquared(eye)<range*range)
      if(!batch.visible)return
      const viewer=eye.clone().sub(center)
      material.opacity=type==='spray'?.43:leaf?.9:.66
      particles.forEach(({x,z,a,v,phase,size},i)=>{
        const wave=t*v
        const u=(phase+wave*(type==='spray'?.78:leaf?.088:.22))%1
        const y=leaf ? (1-u)*5.3:type==='spray'?3.3*u*(1-u):u*3.8
        q.position.set(x+.43*Math.sin(a+wave),y,z+(type==='spray'?u:.55*Math.cos(a+wave*.54)))
        q.rotation.set(a+wave,2*a+wave*.67,wave*1.35)
        const focus=T.MathUtils.smoothstep(q.position.distanceToSquared(viewer),.23,2.1)
        q.scale.setScalar(size*focus*Math.min(1,8*u,8*(1-u)))
        q.updateMatrix()
        batch.setMatrixAt(i,q.matrix)
      })
      batch.instanceMatrix.needsUpdate=true
    }
  })
  return (eye:T.Vector3,time:number,enabled:boolean)=>cells.forEach(cell=>cell(eye,time,enabled))
}
