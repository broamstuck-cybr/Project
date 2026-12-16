import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { SelectiveBloomEffect } from 'postprocessing'
import type { Lighting } from '../world/lighting'
import slice from '../data/roster.json' with { type: 'json' }

type XYZ=[number,number,number]
type Ring=[number,number,number,number?,number?,number?]
const vec=(a:XYZ)=>new T.Vector3(...a)
export type Action='Idle'|'Run'|'Sprint'|'Dash'|'Jump'|'Fall'
export function hero(index:number,steel:T.MeshStandardMaterial,fabric:T.MeshStandardMaterial,gi:Lighting,bloom:SelectiveBloomEffect){
  const record=slice.heroes[index]!
  const archer=record.weapon==='bow'
  const root=new T.Group()
  root.name=record.displayName
  const materials:T.MeshStandardMaterial[]=[]
  function finish(color:number,metal:number,r:number,energy=0){
    const m=(metal>.1?steel:fabric).clone()
    m.metalness=metal;m.roughness=r;m.color.set(color).multiplyScalar(metal>.1?5:4)
    m.normalScale.setScalar(.29)
    m.side=T.DoubleSide
    if(energy){ m.emissive.set(color);m.emissiveIntensity=energy }
    gi.apply(m,'hero')
    materials.push(m)
    return m
  }
  const plate=finish(archer?0x65578e:0x637598,.78,.52),edge=finish(archer?0xddeeff:0xffcb78,.78,.39),
    black=finish(0x282335,.18,.88),cloth=finish(archer?0x1fbbbb:0xff1634,.02,.85),
    dark=finish(archer?0x442563:0x273650,.02,.92),glow=finish(archer?0x94fdff:0x05ddff,.7,.34,3.5)
  const group=(parent:T.Object3D,x=0,y=0,z=0)=>{
    const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g
  }
  function part(parent:T.Object3D,m:T.Material,g:T.BufferGeometry){
    const ob=new T.Mesh(g,m)
    ob.castShadow=true;ob.receiveShadow=true;parent.add(ob)
    if(m===glow)bloom.selection.add(ob)
    return ob
  }
  function surface(parent:T.Object3D,m:T.Material,rows:XYZ[][]){
    const g=new T.BufferGeometry(), points:number[]=[],uv:number[]=[],idx:number[]=[]
    const w=rows[0]!.length
    rows.forEach((row,y)=>row.forEach((p,x)=>{
      points.push(...p);uv.push(x/(w-1),y/(rows.length-1))
      const i=y*w+x
      if(x*y)idx.push(i-w-1,i-1,i,i-w-1,i,i-w)
    }))
    g.setIndex(idx);g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals()
    return part(parent,m,g)
  }
  // Tailored cross sections, progressing from the sole towards the crown.
  function loft(parent:T.Object3D,m:T.Material,rings:Ring[],n=14){
    return surface(parent,m,rings.map(([y,w,d,x=0,z=0,dip=0])=>
      Array.from({length:n+1},(_,i):XYZ=>{
        const a=i*Math.PI*2/n
        return [x+w*Math.sin(a),y-dip*Math.abs(Math.cos(a))**5,z+d*Math.cos(a)]
      })))
  }
  function fillet(parent:T.Object3D,m:T.Material,points:XYZ[],r=.005){
    part(parent,m,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(vec)),Math.max(5,points.length*2),r,5,false))
  }
  function jewel(parent:T.Object3D,x:number,y:number,z:number,w:number,h:number,m:T.Material){
    const gem=part(parent,m,new T.OctahedronGeometry(1));gem.position.set(x,y,z);gem.scale.set(w,h,w*.48)
  }
  edge.emissive.set(archer?0x9adaff:0xffbc62);edge.emissiveIntensity=.245
  cloth.emissive.set(archer?0x00969c:0xed1030);cloth.emissiveIntensity=.19
  plate.emissive.set(archer?0x4d3677:0x304166);plate.emissiveIntensity=.21
  const body=group(root,0,1.035)
  const waist=archer?.125:.15, chest=archer?.192:.24
  loft(body,black,[[-.128,.128,.105],[.01,.182,.123],[.19,waist,.099],[.413,chest,.133],[.51,.15,.11],[.59,.087,.075]])
  for(let i=0;i<4;i++){
    const y=.045+i*.085,w=waist+i*.014,d=.118+i*.009
    loft(body,plate,[[y,w,d,0,0,.059],[y+.045,w+.013,d+.005,0,0,.056],[y+.118,w+.021,d+.009,0,0,.01]])
    loft(body,edge,[[y,w+.003,d+.004,0,0,.057],[y+.009,w+.003,d+.004,0,0,.057]])
  }
  loft(body,plate,[[.32,chest*.81,.153,0,0,.081],[.408,chest,.175,0,0,.048],[.48,chest+.014,.142],[.53,.139,.112]])
  for(const f of [-1,1]){
    for(const s of [-1,1]){
      fillet(body,edge,[[0,.258,.158*f],[.102*s,.327,.144*f],[.19*s,.367,.108*f],[chest*s,.48,0]],.006)
      fillet(body,edge,[[.11*s,.508,.11*f],[.136*s,.438,.143*f],[.057*s,.379,.171*f]])
    }
    jewel(body,0,.381,.17*f,.072,.122,edge)
    jewel(body,0,.381,.19*f,.045,.082,glow)
  }
  loft(body,black,[[-.012,.187,.138],[.069,.178,.134]])
  for(let i=0;i<14;i++){
    const a=i*Math.PI/7
    const b=group(body,.183*Math.sin(a),.028,.138*Math.cos(a))
    b.rotation.y=a
    loft(b,edge,[[-.038,.037,.011],[.038,.039,.013]],8)
    jewel(b,0,.002,.013,.021,.031,plate)
  }
  jewel(body,0,.029,.163,.053,.071,edge)
  jewel(body,0,.029,.178,.023,.044,black)
  const head=group(body,0,.587)
  for(const side of [-1,1]){
    for(const f of [-1,1]) {
      fillet(body,edge,[[.021*side,.408,.18*f],[.077*side,.425,.168*f],[.17*side,.438,.133*f],[.232*side,.477,.084*f]],.0045)
      fillet(body,edge,[[0,.265,.162*f],[side*.027,.194,.144*f],[0,.085,.136*f]],.0035)
      for(let i=0;i<3;i++)jewel(body,side*(.106+.02*i),.365+i*.012,(.154-.008*i)*f,.007,.009,edge)
    }
  }
  loft(head,black,[[-.038,.067,.067],[.022,.09,.096,0,.025],[.12,.11,.111],[.194,.092,.081],[.223,.01,.02]],20)
  loft(head,plate,[[.123,.13,.143,0,0,.043],[.171,.136,.132],[.224,.093,.094],[.256,.016,.03]],12)
  loft(head,edge,[[.119,.131,.144,0,0,.043],[.126,.132,.145,0,0,.043]],20)
  jewel(head,0,.178,.133,.018,.098,edge)
  for(const s of [-1,1]){
    fillet(head,edge,[[.004*s,.098,.146],[.035*s,.171,.137],[.089*s,.208,.081],[.139*s,.246,.023]],.003)
    fillet(head,plate,[[.014*s,.079,.143],[.063*s,.106,.125],[.117*s,.16,.074],[.134*s,.202,-.025]],.011)
    fillet(head,edge,[[.004*s,.086,.147],[.069*s,.108,.127],[.127*s,.171,.063]],.004)
    jewel(head,s*.094,.134,.091,.01,.024,edge)
  }
  for(const s of [-1,1]){
    // Slit lenses under a projecting brow, articulated lames at the cheeks.
    surface(head,glow,[[[s*.013,.063,.124],[s*.064,.088,.108],[s*.094,.116,.079]],
      [[s*.013,.055,.124],[s*.066,.072,.107],[s*.094,.114,.079]]])
    for(let j=0;j<3;j++){
      const h=.012+j*.043
      loft(head,plate,[[h-.049,.011,.014,.099*s,-.001],[h+.014,.041,.094,.101*s,-.026],[h+.074,.034,.098,.108*s,-.046]],8)
    }
    loft(head,plate,[[.114,.046,.064,.099*s],[.204,.045,.053,.116*s],[.265,.026,.031,.137*s,-.02],[archer?.327:.382,.001,.001,.159*s,-.06]],8)
    fillet(head,edge,[[s*.098,.116,.088],[s*.135,.204,.052],[s*.155,.298,-.005]],.0037)
  }
  for(let i=0;i<4;i++){
    const y=.475+i*.031, w=.176-i*.008
    const fold=group(body,0,y);const c=loft(fold,cloth,[[0,w*.9,w*.84],[.03,w+.015,w],[.06,w,w*.91],[.065,.096,.077]],24)
    c.rotation.z=(i%2?1:-1)*.134
  }
  const limbs=[-1,1].map(s=>{
    const hip=group(root,.117*s,.965)
    const knee=group(hip,.048*s,-.469)
    const foot=group(knee,.063*s,-.387);foot.rotation.y=s*.11
    loft(hip,black,[[-.5,.071,.081,.036*s],[-.38,.083,.094,.032*s],[-.19,.095,.11,.018*s],[-.04,.104,.108],[.045,.077,.079]])
    for(let j=0;j<3;j++){
      const y=-.395+j*.092,w=.083+j*.009
      loft(hip,plate,[[y,w,.102,.035*s,0,.053],[y+.054,w+.01,.11,.028*s],[y+.11,w,.109,.014*s]])
    }
    loft(knee,plate,[[-.41,.057,.06,.052*s],[-.32,.06,.078,.046*s],[-.153,.084,.104,.025*s],[-.094,.083,.102,.016*s],[.016,.075,.083]])
    jewel(knee,0,0,.057,.096,.129,edge);jewel(knee,0,.005,.07,.091,.117,plate)
    for(const dir of [-1,1])fillet(knee,edge,[[dir*.079,0,.086],[0,-.091,.103],[.045*s,-.341,.077]],.004)
    loft(foot,black,[[-.109,.076,.147,0,.049],[-.075,.082,.15,0,.046],[.007,.067,.081],[.06,.058,.071]])
    loft(foot,plate,[[-.086,.081,.151,0,.055],[-.047,.074,.135,0,.062],[.007,.066,.092,0,.022]],12)
    loft(foot,edge,[[-.096,.079,.15,0,.053],[-.084,.082,.154,0,.051]])
    for(let j=0;j<2;j++) loft(foot,plate,[[j*.06,.081,.089,0,0,.036],[.066+j*.06,.055,.077]])
    const shoulder=group(body,(chest+.025)*s,.427)
    const elbow=group(shoulder,s*.079,-.304)
    const hand=group(elbow,s*.074,-.297,.049)
    loft(shoulder,black,[[-.34,.057,.061,.07*s],[-.26,.069,.072,.058*s],[-.132,.084,.088,.036*s],[.006,.093,.09],[.079,.054,.069]])
    for(let j=0;j<4;j++){
      const y=-.228+j*.077,w=.075+j*.017
      const pad=group(shoulder,(.06-.013*j)*s,y)
      pad.rotation.z=-s*.19
      loft(pad,plate,[[0,w+.024,w+.018,0,0,.039],[.063,w+.01,w+.013],[.122,w*.67,w*.72,-s*.013],[.146,.012,.015]],10)
      loft(pad,edge,[[0,w+.026,w+.019,0,0,.038],[.009,w+.026,w+.02,0,0,.038]],10)
    }
    loft(shoulder,plate,[[-.003,.087,.107,s*.05],[.078,.077,.082,s*.068],[.178,.001,.001,s*.159,-.027]],8)
    for(let i=0;i<3;i++){
      const y=.034-i*.066
      loft(shoulder,plate,[[y-.052,.065,.091,.09*s],[y-.022,.116,.109,.087*s],[y+.022,.064,.082,.061*s],[y+.125,.008,.003,.133*s]],8)
      for(const f of [-1,1])fillet(shoulder,edge,[[.008*s,y+.045,.093*f],[.084*s,y+.004,.125*f],[.198*s,y-.025,.012*f]],.004)
    }
    jewel(shoulder,.062*s,.025,.136,.026,.045,edge)
    jewel(shoulder,.062*s,.025,.147,.013,.023,plate)
    fillet(shoulder,edge,[[s*.009,.018,.11],[s*.075,.088,.08],[s*.159,.178,-.027]])
    loft(elbow,black,[[-.326,.048,.052,.074*s,.048],[-.212,.063,.061,.052*s,.035],[-.094,.078,.082,.022*s],[.058,.061,.064]])
    for(let j=0;j<3;j++){
      const y=-.269+.076*j,x=(.061-.018*j)*s,w=.055+j*.012
      loft(elbow,plate,[[y,w,.071,x,.039,.029],[y+.071,w+.019,.083,x,.025],[y+.153,.024,.034,x+.071*s,.009]])
      loft(elbow,edge,[[y,w+.006,.072,x,.039,.029],[y+.01,w+.006,.072,x,.039,.029]])
    }
    loft(hand,black,[[-.128,.036,.054],[-.092,.056,.062],[-.025,.051,.06],[.033,.043,.047]])
    for(let j=0;j<4;j++)loft(hand,plate,[[-.133,.015,.014,.001,j*.028-.036],[-.106,.022,.016,s*.03,j*.028-.037],[-.052,.024,.015,s*.031,j*.028-.037]],7)
    return {hip,knee,foot,shoulder,elbow,hand,s}
  })
  const grip=limbs[0]!.hand
  const armament=group(grip,0,-.084,0)
  if(!archer){
    armament.rotation.z=-.73
    loft(armament,black,[[-.17,.022,.022],[.144,.022,.022]])
    jewel(armament,0,.147,0,.035,.059,edge)
    loft(armament,plate,[[-.938,.001,.001],[-.333,.041,.022],[-.221,.068,.023],[-.127,.039,.022]],4)
    for(const dir of [-1,1]){
      fillet(armament,glow,[[.001,-.925,0],[.007*dir,-.33,.021*dir],[0,-.155,.027*dir]],.005)
      fillet(armament,edge,[[0,-.26,0],[dir*.043,-.156,0],[dir*.114,-.131,0],[dir*.144,-.15,0]],.014)
    }
    jewel(armament,0,-.15,0,.063,.089,edge)
    for(const d of [-1,1])jewel(armament,0,-.15,.033*d,.025,.043,glow)
  }else{
    armament.rotation.y=.42
    armament.rotation.z=-.146;armament.rotation.x=.566
    // A swept diadem and smaller shoulder profile distinguish the archer at orbit distance.
    for(const side of [-1,1]){
      for(let i=0;i<3;i++){
        const base=.084+i*.033
        const profile:XYZ[]=[[side*.09,base,.044],[side*(.162+i*.017),base+.051,-.107],[side*(.194+i*.027),base+.084+i*.023,-.264]]
        fillet(head,edge,profile,.009)
        surface(head,plate,[profile,profile.map(([x,y,z]):XYZ=>[x*.94,y-.025,z+.044])])
      }
      jewel(head,.119*side,.071,-.017,.021,.079,glow)
    }
    jewel(head,0,.172,.136,.021,.058,glow)
    for(const d of [-1,1]){
      const curve:XYZ[]=[[0,0,0],[-.13,d*.22,0],[-.124,d*.43,0],[.044,d*.66,0],[-.019,d*.796,0]]
      fillet(armament,plate,curve,.032)
      fillet(armament,glow,curve.map(([x,y,z])=>[x-.028,y,z]),.008)
      fillet(armament,edge,[[-.019,d*.79,0],[.138,0,0],[-.019,-d*.79,0]],.0021)
      jewel(armament,-.125,.36*d,0,.059,.137,edge)
    }
  }
  // Split, fitted skirt panels leave the knees free to stride.
  const panels:T.Object3D[]=[]
  for(let i=1;i<10;i++){
    const a=i*Math.PI/5, length=(archer?.38:.57)-Math.cos(a)*.135
    const pg=group(body,0,-.005)
    const rows=Array.from({length:8},(_,j)=>Array.from({length:7},(_,k):XYZ=>{
      const t=j/7,b=a+(k-3)*.109
      const r=.183+t*.174+Math.sin(k*2.08)*.011*t
      return [r*Math.sin(b),-length*t-.086*(1-Math.abs(k-3)/3)*t**6,r*.81*Math.cos(b)-.091*t*t]
    }))
    surface(pg,dark,rows);
    for(const k of [1,5])fillet(pg,edge,rows.map(row=>row[k]!),.0019)
    fillet(pg,edge,rows.map(row=>row[0]!),.0032)
    fillet(pg,edge,rows[7]!,.0035)
    if(i%2)jewel(pg,...rows[6]![3]!,.014,.047,edge)
    panels.push(pg)
  }
  const scarves=[0,1].map(j=>scarf(body,cloth,j,part))
  // Consolidate opaque rigid ornaments per animated joint. Keep cloth buffers independent.
  const joints=new Set<T.Object3D>([body,...panels,...limbs.flatMap(l=>[l.hip,l.knee,l.foot,l.shoulder,l.elbow])])
  root.updateMatrixWorld(true)
  for(const joint of joints){
    const inverse=joint.matrixWorld.clone().invert()
    const groups=new Map<T.Material,T.Mesh[]>()
    joint.traverse(o=>{
      if(!(o instanceof T.Mesh)||!o.frustumCulled)return
      let parent=o.parent
      while(parent&&!joints.has(parent))parent=parent.parent
      if(parent!==joint)return
      const list=groups.get(o.material)??[]
      list.push(o);groups.set(o.material,list)
    })
    for(const [mat,parts] of groups){
      if(parts.length<2)continue
      const pieces=parts.map(o=>{
        const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry
        return g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld))
      })
      const merged=mergeGeometries(pieces)
      if(!merged)throw new Error('Mismatched armor attributes')
      for(const o of parts){o.removeFromParent();bloom.selection.delete(o);o.geometry.dispose()}
      for(const g of pieces)g.dispose()
      part(joint,mat,merged)
    }
  }
  const weights:Record<Action,number>={Idle:1,Run:0,Sprint:0,Dash:0,Jump:0,Fall:0}
  let phase=0
  function pose(dt:number,t:number,action:Action,speed:number,reset=false){
    for(const key of Object.keys(weights) as Action[])weights[key]=T.MathUtils.damp(weights[key],Number(key===action),16,dt)
    if(reset)phase=0
    phase+=dt*speed*2.83
    const run=weights.Run+.98*weights.Sprint
    const air=weights.Jump+.63*weights.Fall
    const dash=weights.Dash
    body.rotation.x=.085*run+.15*weights.Sprint+.37*dash+.09*air
    body.rotation.y=.16*Math.sin(phase)*run
    const stride=.277*weights.Run+.36*weights.Sprint
    const drop=.026*run+.68*stride*stride*Math.sin(phase)**2
    body.position.y=1.035+.005*Math.sin(t*2)-drop
    for(const {s,hip,knee,foot,shoulder,elbow} of limbs){
      const swing=s*Math.sin(phase),lift=Math.max(0,s*Math.cos(phase))
      // Two-link sagittal IK. The planted sole stays level while the other clears the ground.
      const reachZ=stride*swing
      const reachY=.856-drop-lift*(.17*run+.094*weights.Sprint)
      const angle=Math.acos(T.MathUtils.clamp((reachY**2+reachZ**2-.469**2-.387**2)/(2*.469*.387),-1,1))
      hip.position.y=.965-drop
      hip.rotation.x=-Math.atan2(reachZ,reachY)-Math.atan2(.387*Math.sin(angle),.469+.387*Math.cos(angle))-.46*air*s-.52*dash*s
      knee.rotation.x=angle+.47*air+.35*dash
      foot.rotation.x=-knee.rotation.x-hip.rotation.x+.25*air+.18*dash
      shoulder.rotation.x=swing*.57*run-.15*air+.56*dash
      elbow.rotation.x=-.33*run-.12*air
      shoulder.rotation.z=s*(.07*run+.19*air)
    }
    panels.forEach((p,i)=>{
      const front=i===0||i===8
      p.rotation.x=(.32*run+.29*air+.36*dash)*(front?-1:1)
      p.rotation.z=Math.sign(4-i)*.21*run
    })
    for(const scarf of scarves)scarf(dt,t,speed,reset)
  }
  return {root,pose,record,materials}
}

// Verlet chains in torso space with fixed collars and projected collision constraints.
function scarf(parent:T.Object3D,material:T.Material,id:number,part:(p:T.Object3D,m:T.Material,g:T.BufferGeometry)=>T.Mesh){
  const length=id?1.17:1.04,N=20,ds=length/N
  const initial=(i:number)=>new T.Vector3(.067+.87*i*ds,.57-i*ds*(id?.47:.12),-.147-.38*i*ds)
  const chain=Array.from({length:N+1},(_,i)=>initial(i))
  const old=chain.map(p=>p.clone()),points=new T.Float32BufferAttribute(new Float32Array((N+1)*15),3)
  const uv:number[]=[],indices:number[]=[]
  for(let i=0;i<=N;i++)for(let j=0;j<5;j++){
    uv.push(i/N,j/4); const k=i*5+j
    if(i*j)indices.push(k-6,k-5,k,k-6,k,k-1)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',points);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices)
  const mesh=part(parent,material,g);mesh.frustumCulled=false
  const obstacles=[[0,.27,0,.35],[.297,.423,0,.227],[-.297,.423,0,.227],[0,.67,0,.16]]
  const delta=new T.Vector3()
  return (dt:number,t:number,speed:number,reset:boolean)=>{
    if(reset)chain.forEach((p,i)=>{p.copy(initial(i));old[i]!.copy(p)})
    const step=Math.min(dt,1/30)
    for(let i=1;i<=N;i++){
      const p=chain[i]!,prev=old[i]!
      delta.subVectors(p,prev).multiplyScalar(Math.exp(-6*step))
      prev.copy(p);p.add(delta).addScaledVector(new T.Vector3(9,-2-id*3+4*Math.sin(4*t-i*.39),-4-speed*1.9+2*Math.sin(t*3+i*.61)),step*step)
    }
    for(let iteration=0;iteration<8;iteration++)for(let i=1;i<=N;i++){
      const p=chain[i]!,a=chain[i-1]!
      delta.subVectors(p,a)
      delta.multiplyScalar(1-ds/Math.max(.00001,delta.length()))
      p.addScaledVector(delta,i===1?-1:-.5)
      if(i>1)a.addScaledVector(delta,.5)
      for(const [x=0,y=0,z=0,r=0] of obstacles){
        delta.set(p.x-x,p.y-y,p.z-z)
        const d=delta.length()
        if(d<r)p.addScaledVector(delta,r/d-1)
      }
      p.z=Math.min(p.z,-.147-.14*Math.min(1,i/6))
    }
    chain.forEach((p,i)=>{
      for(let j=0;j<5;j++){
        const a=(j-2)/2,w=(id?.064:.077)*(1-.53*(i/N)**6)
        points.setXYZ(5*i+j,p.x+.031*a+(i===N&&j%2?.096:0),p.y+a*w+.054*Math.sin(i*.42+2*t+id)*i/N,p.z+.016*Math.sin(i*.55+t*3+j*1.4))
      }
    })
    points.needsUpdate=true;g.computeVertexNormals()
  }
}
