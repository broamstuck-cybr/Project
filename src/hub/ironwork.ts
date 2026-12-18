import * as T from 'three'
import { bronze, wood, C, G, W, type Kit, type P } from './kit.ts'

const iron = 0x394746, brass = 0xf2be77, oxide = 0x376c66
const { cos, sin, PI } = Math

export const turn = (profile: [number,number][], segments = 12, start = 0, span = 2*PI) =>
  new T.LatheGeometry(profile.map(([r,h]) => new T.Vector2(r,h)),segments,start,span)

const socket = turn([[.107,0],[.107,.024],[.101,.031],[.078,.038],[.073,.058],[.044,.081],[.039,.137],[.047,.143],[.047,.16],[.028,.171]],8)
const column = turn([[.046,0],[.053,.08],[.054,.13],[.038,.18],[.032,.21],[.028,.64],[.034,.71],[.046,.75],[.046,.78]],8)
const band = turn([[.039,0],[.046,.018],[.046,.067],[.039,.082]],10)
const eye = new T.TorusGeometry(1,.104,6,16)
const stone = new T.SphereGeometry(1,6,4)

// WHY: Space rings by knot instead of distance, so a 12 cm elbow on a long run has as many samples as a straight section.
class PipePath extends T.CatmullRomCurve3 {
  override getPointAt(t: number, out?: T.Vector3) { return this.getPoint(t,out) }
  override getTangentAt(t: number, out?: T.Vector3) { return this.getTangent(t,out) }
}

export function pipe(k: Kit, points: P[], radius: number, color: number, sides=8, detail=3, mat=bronze) {
  const path = new PipePath(points.map(p=>new T.Vector3(...p)))
  const g = new T.TubeGeometry(path,(points.length-1)*detail,radius,sides)
  k.add(g,0,0,0,1,1,1,color,mat)
}

export function socketFoot(k: Kit, at: P, scale=1, color=iron) {
  k.add(socket,...at,scale,scale,scale,color,bronze)
}

export function railRun(k: Kit, a: P, b: P, timber: boolean, open=false) {
  const delta=new T.Vector3(...b).sub(new T.Vector3(...a))
  const len=Math.hypot(delta.x,delta.z)
  if(len < .03)return
  const point = (along:number,height:number,depth=0): P => [
    a[0]+(delta.x*along-delta.z*depth)/len,
    a[1]+height+delta.y*along/len,
    a[2]+(delta.z*along+delta.x*depth)/len,
  ]
  const slope=delta.y/len
  const step = Math.ceil(len/(timber?1.56:1.82))
  const height = open ? 1.09 : timber ? .987 : 1.244
  const railColor = timber ? 0xba7851 : open ? brass : 0xba8448
  if(!open){
    // WHY: Sills and stone copings carry precomputed light charts shared by all districts.
    k.beam(point(0,.12),point(len,.12),.16,.15,timber?W:C,timber?wood:0)
    if(!timber){
      k.beam(point(0,.98),point(len,.98),.17,.16,C,0)
      for (const side of [-1,1]) k.beam(point(0,.969,side*.088),point(len,.969,side*.088),.028,.028,oxide,bronze,true)
    }
  }
  const end = (s:number,h:number) => point(s,h+height)
  pipe(k,[
    end(.052,-.298),end(.052,-.151),end(.087,-.058),end(.178,0),end(.36,0),
    end(len-.36,0),end(len-.178,0),end(len-.087,-.058),end(len-.052,-.151),end(len-.052,-.298),
  ],timber?.043:.038,railColor,12,4,timber?wood:bronze)

  const style = open ? oxide : timber ? 0x674034 : iron
  for(let j=0;j<=step;j++){
    const x=.052+(len-.104)*j/step
    const start=open?-.048:.186, top=height-(j===0||j===step?.234:.012)
    socketFoot(k,point(x,start-.015),1,style)
    k.add(column,...point(x,start+.05),1,(top-start-.05)/.78,1,style,bronze)
    for(const y of [start+.15,top-.085])k.cyl(...point(x,y),.05,.031,brass,bronze,10)
    if(j===step)continue
    const next=.052+(len-.104)*(j+1)/step
    const mid=(next+x)*.5, rise=open?.362:.338
    const crest=open?.752:.841
    for(const side of [-1,1]){
      const X=side<0?x:next
      const mount=(u:number,y:number)=>point(X-side*u,y)
      pipe(k,[mount(0,crest),mount(.171,crest-.05),mount(.26,.595),mount(.222,.472),
        mount(.108,.442),mount(.069,.508),mount(.121,.551)],.015,style,6,2)
      k.add(stone,...mount(.121,.551),.028,.028,.028,G,bronze)
      const u=mid+side*.137
      k.beam(point(X,rise),point(u,rise),.032,.032,style,bronze,true)
      k.beam(point(u,rise),point(u,crest+.082),.026,.026,style,bronze,true)
      if(open) k.add(stone,...point(u,crest+.082),.021,.033,.021,G,bronze)
    }
    const yaw=-Math.atan2(delta.z,delta.x)
    k.at(...point(mid,.59),yaw,()=>{
      k.add(eye,0,0,0,.136,.196,.153,G,bronze)
      k.add(stone,0,0,0,.047,.066,.039,open?0x6abab6:0xbe6334,bronze)
      k.cyl(0,0,0,.009,.374,brass,bronze,6)
    },0,Math.atan(slope))
    const normal=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),delta.clone().normalize())
    k.add(band,...point(mid-.041/Math.sqrt(1+slope*slope),height),1.22,1,1.22,style,bronze,normal)
  }
}

export function gallery(k: Kit, r:number, h:number, a:number, b:number, count:number) {
  const theta = b-a, n = Math.ceil(count/2)
  const spire=k.site==='spire', shore=k.site==='pergola'
  const enamel=spire?iron:shore?oxide:0x264f61
  const at = (angle:number,y:number):P => [r*sin(angle),h+y,r*cos(angle)]
  const curve = (y:number,rad:number,color:number) => {
    const points=Array.from({length:count*2+1},(_,i)=>at(a+theta*i/(count*2),y))
    pipe(k,points,rad,color,10,1)
  }
  curve(.985,.046,brass)
  curve(.815,.021,enamel)
  curve(.234,.026,enamel)
  for(let i=0;i<=n;i++){
    const turn=a+theta*i/n
    socketFoot(k,at(turn,-.036),1.3,enamel)
    k.add(column,...at(turn,.15),1.27,1.074,1.27,enamel,bronze)
    k.add(stone,...at(turn,.97),.071,.081,.071,enamel,bronze)
    if(i===n)continue
    const mid=turn+theta/(2*n)
    const ring=spire?.183:shore?.118:.13
    k.at(...at(mid,.525),mid,()=>{
      k.add(eye,0,0,0,ring,.291,.134,brass,bronze)
      k.add(stone,0,0,0,.051,.082,.046,spire?0x83c7cc:0xaf5a3e,bronze)
      k.cyl(0,0,0,.011,.578,G,bronze,6)
    })
    for(const sign of [-1,1]){
      const point=(u:number,y:number)=>at(mid+sign*u*theta/(2*n),y)
      const crown=shore?.73:.811
      pipe(k,[point(1,.393),point(.92,.536),point(.63,crown),point(.36,crown-.029),point(.23,.626),
        point(.38,.504),point(.53,.56),point(.478,.636)],.019,enamel,6,4)
      pipe(k,[point(2*ring*n/(theta*r),.526),point(.394,.354),point(.677,.236),point(1,.402)],.014,G,6,3)
      k.add(stone,...point(.474,.634),.025,.041,.025,brass,bronze)
    }
  }
}

// WHY: One filleted sweep replaces a chain of disconnected chamfered blocks; the edge normals stay continuous around the bend.
export function moulding(k: Kit, x:number, y:number, z:number, r:number, h:number, width:number,
  color:number, material:number, from=-PI, to=PI, slices=48){
  const outer=r+width/2, inner=Math.max(0,r-width/2), t=h*.5
  const d = Math.min(.054,width*.32,h*.32)
  const section:[number,number][]=[
    [inner+d,-t],[outer-d,-t],[outer-d*.28,-t+d*.28],[outer,-t+d],
    [outer,t-d],[outer-d*.28,t-d*.28],[outer-d,t],[inner+d,t],
    [inner+d*.28,t-d*.28],[inner,t-d],[inner,-t+d],[inner+d*.28,-t+d*.28],[inner+d,-t],
  ]
  const body=turn(section,slices,from,to-from)
  if(to-from<PI*2-.0001){
    const start=section.length*slices
    const faces=[]
    for(let j=1;j<section.length-2;j++){
      faces.push(0,j,j+1,start,start+j+1,start+j)
    }
    body.setIndex([...body.index!.array,...faces])
  }
  k.add(body,x,y,z,1,1,1,color,material)
}

const buoy = new T.TorusGeometry(.331,.079,10,44)
const strap = new T.TorusGeometry(.331,.082,10,4,.34)
const shackle = new T.TorusGeometry(.045,.009,6,10)
const halo = new T.TorusGeometry(.445,.011,6,36)
export function lifeRing(k:Kit, at:P, angle:number, size=1) {
  k.at(...at,angle,()=>{
    k.frame.scale(new T.Vector3(size,size,size))
    k.add(buoy,0,0,0,1,1,1,0xcc492f,wood)
    k.add(halo,0,0,0,1,1,1,0xbda06c,wood)
    for(let i=0;i<4;i++)k.at(0,0,0,0,()=>{
      k.add(strap,0,0,0,1,1,1,0xf3e0ac,wood)
      k.at(.414,.071,0,0,()=>k.add(shackle,0,0,0,1,1,1,iron,bronze),0,.17)
    },0,PI*(i*.5+.22)-.17)
    for(const s of [-1,1]){
      pipe(k,[[.11*s,.336,.09],[.11*s,.429,.021],[.11*s,.432,-.143],[.11*s,.36,-.17]],.015,brass)
      k.add(shackle,.11*s,.319,.059,1,1,1,brass,bronze)
    }
  })
}

const cleatMould=turn([[.175,-.044],[.176,.021],[.161,.041],[.102,.063],[.087,.114],[.095,.168],[.147,.204],[.161,.249],[.147,.277],[.096,.287],[0,.287]],14)
export function bollard(k: Kit, x:number, y:number, z:number, scale=1) {
  k.add(cleatMould,x,y,z,scale,scale,scale,iron,bronze)
  k.cyl(x,y+.04*scale,z,.171*scale,.029*scale,G,bronze,14,.86)
  k.cyl(x,y+.234*scale,z,.163*scale,.043*scale,brass,bronze,14,.96)
  for(const side of [-1,1])k.cyl(x+side*.126*scale,y+.063*scale,z,.018*scale,.037*scale,iron,bronze,6)
}
