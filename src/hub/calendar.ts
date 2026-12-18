import calendar from '../data/tide_calendar.json' with { type:'json' }
import { T, scene } from './kit.ts'
import { courierFlock } from './heron.ts'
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
  const rate=.47+.029*i
  const cycle=t*rate+i*2.1
  const length=(i===3||i===4?.072:.143)
  const a=.39+i*Math.PI/4+rest
  const pace=walking?Math.sin(cycle):0
  const bearing=a+length*pace
  return {x:11.92*Math.sin(bearing),z:11.92*Math.cos(bearing),
    yaw:bearing+(walking?Math.PI/2+Math.PI*(.5-.5*Math.tanh(Math.cos(cycle)*6)):Math.PI),
    present:duty&&(rain<.48||(rain<.85&&i%3===0)),
    speed:walking?11.92*length*rate*Math.abs(Math.cos(cycle)):0}
}

function step(t:number){
  return t<.5 ? 1.-4.*t : 2.*T.MathUtils.smoothstep(t,.5,1)-1.
}

export function residents(connect:(m:T.MeshStandardMaterial,k:number)=>void){
  const count=8
  const {flock,stride,sway}=courierFlock(count,connect)
  scene.add(flock)
  const temp=new T.Object3D(),tone=new T.Color()
  let last=-1,shadowTick=-1
  return (h:number,rain:number,t:number,eye:T.Vector3)=>{
    let n=0,mask=0,near=false
    for(let i=0;i<count;i++){
      const w=timetable(i,h,rain,t)
      const dist=Math.hypot(eye.x-w.x,eye.z-w.z,eye.y-1)
      if(!w.present||dist<1.36)continue
      mask|=1<<i
      if(dist<6&&w.speed>.05)near=true
      temp.position.set(w.x,.004,w.z)
      temp.rotation.y=w.yaw
      const scale=.91+i*.024
      temp.scale.setScalar(scale)
      temp.updateMatrix()
      tone.setHex([0xffe6d2,0xc4e2ff,0xfff3db,0xd2f7eb][i%4]!)
      flock.setMatrixAt(n,temp.matrix)
      flock.setColorAt(n,tone)

      const rate=1.04+.052*i
      const phi=(t*rate+i*.27)%1, opposite=(phi+.5)%1
      const reach=w.speed/(4*rate*scale)
      const lift=.54*reach*Math.sin(2*Math.PI*phi)**2
      stride.setXYZW(n,step(phi)*reach,phi>.5?lift:0,step(opposite)*reach,opposite>.5?lift:0)
      const breath=settings['Reduced motion']?0:Math.sin(t*1.8+i*2.12)
      sway.setXY(n,.14*lift+.005*breath,.013*breath-.24*lift)
      n++
    }
    flock.count=n
    flock.visible=n>0
    flock.instanceMatrix.needsUpdate=flock.instanceColor!.needsUpdate=true
    stride.needsUpdate=sway.needsUpdate=true
    const tick=Math.floor(t*7)
    const change=mask!==last||(near&&tick!==shadowTick)
    shadowTick=tick
    last=mask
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
