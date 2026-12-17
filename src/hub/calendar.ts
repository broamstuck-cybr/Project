import calendar from '../data/tide_calendar.json' with { type:'json' }
import { T, scene } from './kit.ts'
import { zones } from './landmarkLayout.ts'
import { settings } from './state.ts'
import type { Game } from './game.ts'

export function visitAt(hour:number) {
  const h=(hour%24+24)%24
  return calendar.visits.find(v=>v.end>v.start?h>=v.start&&h<v.end:h>=v.start||h<v.end)!
}
export const stamps=new Set<string>()
try {
  const saved=JSON.parse(localStorage.getItem('sanctuary.stamps')??'[]')
  for(const v of calendar.visits)if(Array.isArray(saved)&&saved.includes(v.id))stamps.add(v.id)
} catch { /* Guest session. */ }

export function timetable(i:number,h:number,rain:number,t:number) {
  // Short arcs follow the gold promenade. Keep the two northern paths
  // on the plaza side of the raised planters.
  const rest=(i===3?-.085:i===4?.085:0)
  const duty=(h>=6+i*.34&&h<19+i*.59)||(i===1||i===5)
  const walking=duty&&rain<.48
  const cycle=t*(.47+.029*i)+i*2.1
  const length=(i===3||i===4?.072:.143)
  const a=.39+i*Math.PI/4+rest
  const pace=walking?Math.sin(cycle):0
  const bearing=a+length*pace
  return {x:11.92*Math.sin(bearing),z:11.92*Math.cos(bearing),
    yaw:bearing+(walking?Math.PI/2+Math.PI*(.5-.5*Math.tanh(Math.cos(cycle)*6)):Math.PI),
    present:duty&&(rain<.48||(rain<.85&&i%3===0)),
    stride:walking?Math.cos(cycle)*Math.sin(5.3*t+i):0}
}
export function residents(){
  const people=scene.children.filter(c=>c.userData.walker)
  if(!people[0])throw Error('Missing promenade residents')
  // Same tailoring and materials for the eight pedestrians. Their transforms
  // and walk phase are per instance, including in the shadow pass.
  const groups=(people[0].children as T.Mesh[]).map(source=>{
    const geom=source.geometry.clone()
    const phase=new T.InstancedBufferAttribute(new Float32Array(people.length),1)
    geom.setAttribute('stride',phase)
    const mat=source.material as T.MeshStandardMaterial
    const fabric=mat.clone()
    const animate=(src:string)=>'attribute float stride;\n'+src.replace('#include <begin_vertex>',
      `#include <begin_vertex>
      float limb=(1.-smoothstep(.12,.68,position.y))*sign(position.x);
      transformed.z+=.207*limb*stride;
      transformed.y+=.048*abs(limb*stride);`)
    fabric.defines={...mat.defines}
    fabric.customProgramCacheKey=()=>mat.customProgramCacheKey()+'pedestrian'
    fabric.onBeforeCompile=(shader,r)=>{mat.onBeforeCompile(shader,r);shader.vertexShader=animate(shader.vertexShader)}
    const o=new T.InstancedMesh(geom,fabric,people.length)
    const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
    depth.onBeforeCompile=shader=>{shader.vertexShader=animate(shader.vertexShader)}
    o.customDepthMaterial=depth
    o.castShadow=o.receiveShadow=true
    o.frustumCulled=false
    o.name='Quay walkers'
    o.setColorAt(0,new T.Color())
    scene.add(o)
    return {o,phase}
  })
  for(const old of people){old.removeFromParent();old.traverse(obj=>{if(obj instanceof T.Mesh)obj.geometry.dispose()})}
  const temp=new T.Object3D(),tone=new T.Color()
  let last=-1
  return (h:number,rain:number,t:number,eye:T.Vector3)=>{
    let n=0
    for(let i=0;i<people.length;i++){
      const w=timetable(i,h,rain,t)
      // Suppress a close obstruction before the lens crosses the pedestrian.
      if(!w.present||Math.hypot(eye.x-w.x,eye.z-w.z,eye.y-1)<2.15)continue
      temp.position.set(w.x,.007,w.z)
      temp.rotation.y=w.yaw
      temp.scale.setScalar(.955+i*.013)
      temp.updateMatrix()
      tone.setHex([0xffdad0,0xc6dcff,0xffe6c1,0xd8fff2][i%4]!)
      for(const {o,phase} of groups){
        o.setMatrixAt(n,temp.matrix);o.setColorAt(n,tone);phase.setX(n,w.stride)
      }
      n++
    }
    for(const {o,phase} of groups){
      o.count=n;o.instanceMatrix.needsUpdate=true;o.instanceColor!.needsUpdate=true;phase.needsUpdate=true
    }
    const change=n!==last
    last=n
    return {count:n,change}
  }
}

// One memory for each of four windows of the day. The postcard collection is
// independent of rewards, mission state and the player's currency.
export function harborVisits(){
  const sparks=new T.InstancedMesh(new T.OctahedronGeometry(.046),
    new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending}),56)
  const temp=new T.Object3D()
  sparks.frustumCulled=false
  scene.add(sparks)
  let last=''
  return (game:Game,t:number)=>{
    const e=visitAt(game.hour),zone=zones.find(z=>z.id===e.place)!
    const at=new T.Vector3().fromArray(zone.pos)
    if(last!==e.id){
      sparks.material.color.setHex(e.color)
      sparks.position.copy(at)
      last=e.id
      if(game.mode==='events')game.paint()
    }
    sparks.visible=game.wave<0&&game.camera.position.distanceToSquared(at)<42**2
    if(sparks.visible){
      for(let i=0;i<sparks.count;i++){
        const phase=(i/56+t*.138)%1, angle=i*2.39996+t*.31
        const radius=1+phase*.71
        temp.position.set(radius*Math.sin(angle),.16+phase*3.13,radius*Math.cos(angle))
        temp.rotation.set(.5,angle,.12)
        temp.scale.setScalar(Math.sin(phase*Math.PI)*(.44+.68*Math.sin(i*19)**2))
        temp.updateMatrix();sparks.setMatrixAt(i,temp.matrix)
      }
      sparks.instanceMatrix.needsUpdate=true
    }
    if(game.mode==='play'&&game.wave<0&&!stamps.has(e.id)&&game.player.distanceTo(at)<1.58){
      stamps.add(e.id)
      if(settings['Save progress'])try{localStorage.setItem('sanctuary.stamps',JSON.stringify([...stamps]))}catch{/* Guest */}
      game.note((settings.Language==='Tiếng Việt'?e.vi:e.en)+'  ✦  '+stamps.size+' / 4')
    }
    return e.id
  }
}
