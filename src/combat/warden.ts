import * as T from 'three'
import type { SelectiveBloomEffect } from 'postprocessing'
import type { Lighting } from '../world/lighting'
import type { Threat } from './encounter'

// The sentinels are articulated ceremonial masks suspended in burnt ceremonial
// cloth. The paired talons, nested collar and pierced halo share no hero meshes.
type V=[number,number,number]
type Row=[y:number,radius:number,depth:number,offset?:number,lip?:number]
type Spine=[x:number,y:number,z:number,width:number,depth:number]

export function warden(boss:boolean,steel:T.MeshStandardMaterial,fabric:T.MeshStandardMaterial,gi:Lighting,bloom:SelectiveBloomEffect){
  const root=new T.Group()
  const joint=(parent:T.Object3D,x=0,y=0,z=0)=>{
    const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g
  }
  const body=joint(root,0,.94),head=joint(body,0,.38,.035),halo=joint(head,0,.09,-.28)
  const finish=(color:number,shine:number,emissive:number,intensity:number)=>{
    const mat=(shine?steel:fabric).clone()
    mat.color.setHex(color).multiplyScalar(shine?4.7:3)
    mat.roughness=shine?.58:.89;mat.metalness=shine
    mat.emissive.setHex(emissive);mat.emissiveIntensity=intensity
    mat.normalScale.setScalar(.32);mat.side=T.DoubleSide
    gi.apply(mat,'hero')
    return mat
  }
  const armor=finish(boss?0x4a2b36:0x452e3a,.72,0x701f24,.085)
  const trim=finish(boss?0xffb14e:0xb87749,.8,0xf45912,boss?.28:.14)
  const veil=finish(0x321623,0,0x70040a,.12)
  const core=finish(0xff681b,.5,0xff3209,3)
  const materials=[armor,trim,veil,core]
  type Surface={xyz:number[],index:number[],uv:number[]}
  const batches=new Map<T.Group,Map<T.MeshStandardMaterial,Surface>>()
  function skin(parent:T.Group,mat:T.MeshStandardMaterial,rows:V[][]){
    const batch=batches.get(parent)??new Map<T.MeshStandardMaterial,Surface>()
    batches.set(parent,batch)
    const surface=batch.get(mat)??{xyz:[],index:[],uv:[]}
    batch.set(mat,surface)
    const cols=rows[0]!.length
    for(const [j,row] of rows.entries())for(const [i,v] of row.entries()){
      const k=surface.xyz.length/3
      surface.xyz.push(...v);surface.uv.push(i/(cols-1),j/(rows.length-1))
      if(i*j)surface.index.push(k-cols-1,k-1,k,k-cols-1,k,k-cols)
    }
  }
  function collar(parent:T.Group,mat:T.MeshStandardMaterial,rows:Row[]){
    skin(parent,mat,rows.map(([y,w,d,z=0,lip=0])=>Array.from({length:17},(_,i):V=>{
      const a=i*Math.PI/8
      return [w*Math.sin(a),y-lip*Math.abs(Math.cos(a))**4,z+d*Math.cos(a)]
    })))
  }
  // Chisel each edge around the tangent to its own drawn profile. Profile
  // turns preserve wall thickness even at the horizontal tips of the crown.
  function crest(parent:T.Group,mat:T.MeshStandardMaterial,s:number,points:Spine[]){
    skin(parent,mat,points.map(([x,y,z,w,d],i)=>{
      const prev=points[Math.max(0,i-1)]!,next=points[Math.min(i+1,points.length-1)]!
      const a=Math.atan2(next[0]-prev[0],next[1]-prev[1])
      return Array.from({length:7},(_,k):V=>{
        const u=Math.sin(k*Math.PI/3)*w
        return [s*(x+u*Math.cos(a)),y-u*Math.sin(a),z+d*Math.cos(k*Math.PI/3)]
      })
    }))
  }
  collar(body,veil,[[-.73,.032,.031,-.08],[-.21,.162,.106],[.04,.254,.144],[.29,.36,.182],[.38,.12,.092]])
  for(let i=0;i<5;i++){
    const y=-.35+i*.13,w=.15+i*.038
    collar(body,armor,[[y,w,.13,0,.102],[y+.06,w+.037,.152,0,.071],[y+.17,w*.86,.11]])
    collar(body,trim,[[y,w+.008,.138,0,.105],[y+.019,w+.017,.143,0,.094]])
  }
  collar(body,armor,[[.21,.354,.182,0,.131],[.315,.424,.214,0,.077],[.385,.21,.17]])
  collar(body,trim,[[.266,.408,.21,0,.145],[.294,.421,.217,0,.116]])
  collar(head,veil,[[-.1,.028,.054,.115],[.086,.157,.161],[.225,.176,.164],[.298,.077,.084]])
  collar(head,armor,[[.14,.21,.195,0,.054],[.225,.202,.183],[.29,.13,.128],[.36,.025,.05]])
  crest(body,trim,1,[[0,-.205,.181,.003,.002],[0,.064,.215,.088,.047],[0,.231,.223,.003,.003]])
  crest(body,core,1,[[0,-.125,.221,.002,.002],[0,.061,.252,.051,.031],[0,.172,.236,.001,.001]])
  crest(head,trim,1,[[0,.042,.199,.001,.001],[0,.225,.192,.043,.029],[0,boss?.62:.425,.08,.001,.001]])
  crest(head,core,1,[[0,.126,.219,.001,.002],[0,.221,.22,.017,.013],[0,.301,.198,.001,.001]])
  const arms=[-1,1].map(s=>{
    for(let i=0;i<3;i++){
      const a=.035*i
      crest(head,armor,s,[[.015,-.104+a,.152,.003,.003],[.111,.02+a,.11,.067,.06],[.18,.161+a,.021,.046,.044]])
    }
    crest(head,core,s,[[.016,.054,.187,.002,.002],[.092,.106,.175,.018,.015],[.174,.165,.1,.001,.002]])
    crest(head,trim,s,[[.008,.094,.207,.002,.002],[.123,.151,.177,.016,.018],[.253,.243,.003,.006,.005]])
    crest(head,armor,s,[[.127,.11,.01,.062,.055],[.211,.244,-.016,.078,.066],[.271,.371,-.069,.043,.041],[boss?.397:.29,boss?.625:.492,-.11,.001,.001]])
    crest(head,trim,s,[[.132,.125,.086,.006,.006],[.216,.251,.052,.016,.016],[.266,.372,-.024,.011,.009],[boss?.397:.29,boss?.625:.492,-.11,.001,.001]])
    for(let i=0;i<3;i++){
      const x=.18+i*.06
      crest(body,veil,s,[[x-.073,-.83+i*.094,-.198,.001,.004],[x-.085,-.52,-.14,.068,.024],
        [x-.044,-.24,-.09,.078,.045],[x,.06,-.086,.076,.052]])
      crest(body,trim,s,[[x-.073,-.83+i*.094,-.193,.002,.003],[x-.12,-.49,-.096,.007,.008],[x-.109,-.212,-.028,.006,.006]])
    }
    const upper=joint(body,s*.32,.263),wrist=joint(upper,.191*s,-.36,.036)
    crest(upper,veil,s,[[.189,-.406,.026,.047,.058],[.113,-.207,0,.093,.1],[.013,.067,0,.09,.103]])
    for(let i=0;i<(boss?4:3);i++){
      const y=.073*i-.125,bend=.32-i*.031
      crest(upper,armor,s,[[-.056,y-.054,.006,.06,.114],[.089,y,.017,.106,.143],[.224,y+.065,-.014,.058,.098],[bend,y+.224,-.142,.001,.001]])
      crest(upper,trim,s,[[-.013,y-.113,.097,.005,.005],[.12,y-.055,.138,.012,.015],[.238,y+.042,.057,.011,.017],[bend,y+.224,-.142,.001,.001]])
    }
    crest(wrist,armor,s,[[.094,-.29,.21,.062,.07],[.036,-.163,.119,.112,.126],[.002,.04,-.031,.086,.083],[-.029,.096,-.11,.003,.003]])
    crest(wrist,trim,s,[[.107,-.271,.282,.005,.006],[.033,-.142,.253,.025,.027],[.009,.042,.048,.004,.004]])
    for(let i=0;i<3;i++){
      const x=i*.05
      crest(wrist,i===1?trim:armor,s,[[x-.094,-.51,.394,.001,.001],[x+.022,-.405,.306,.029,.037],[x+.033,-.262,.203,.037,.055]])
    }
    return {upper,wrist,s}
  })
  if(boss){
    for(const r of [.628,.692])for(const s of [-1,1]) {
      const arc=(width:number)=>Array.from({length:44},(_,k):V=>{
        const a=k/43*2.13+.051
        return [s*(r+width)*Math.sin(a),(r+width)*Math.cos(a),0]
      })
      skin(halo,trim,[arc(-.011),arc(.011)])
    }
    for(let i=-7;i<=7;i++){
      const a=i*.268
      const petal=(r:number,w:number):Spine=>[r*Math.sin(a),r*Math.cos(a),0,w,w*.52]
      crest(halo,i%2?trim:core,1,[petal(.558,.001),petal(.668,i%2?.062:.024),petal(i%2?.832:.76,.001)])
    }
  }
  for(const [parent,group] of batches)for(const [material,surface] of group){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(surface.xyz,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(surface.uv,2))
    g.setIndex(surface.index);g.computeVertexNormals()
    const mesh=new T.Mesh(g,material)
    mesh.castShadow=mesh.receiveShadow=true
    if(material===core)bloom.selection.add(mesh)
    parent.add(mesh)
  }
  root.name=boss?'Solar warden':'Cinder veil'
  const colors=materials.map(m=>m.emissive.clone())
  const intensity=materials.map(m=>m.emissiveIntensity)
  const white=new T.Color(1,.79,.56)
  function pose(f:Threat,t:number){
    const age=f.duration?1-f.left/f.duration:0
    const recoil=f.mode==='Stagger'?1-age:0
    const tell=f.mode==='Telegraph'?age:0
    const strike=f.mode==='Attack'?1-age:0
    const ash=f.mode==='Ash'?age:0
    const wave=t*2.61+f.slot*2.38
    root.visible=f.mode!=='Ash'||!!f.left
    root.position.set(f.x,0,f.z);root.rotation.y=f.yaw
    root.scale.setScalar((boss?1.48:.94)*(1-ash*ash))
    body.position.y=.97+.055*Math.sin(wave)+.11*tell-.12*strike+.7*ash
    body.rotation.x=.12+(f.mode==='Chase'?.15:0)-recoil*.43-.39*tell+.61*strike
    body.rotation.z=.044*Math.cos(wave)-recoil*.18
    head.rotation.x=-body.rotation.x*.63
    halo.rotation.z=Math.sin(t*1.8)*.072
    for(const {upper,wrist,s} of arms){
      upper.rotation.z=s*(.095+.05*Math.sin(wave+s)+tell*.96+.33*strike)
      upper.rotation.x=-.18+.128*Math.cos(wave+s)-tell*.41-strike*1.08
      wrist.rotation.x=-.24-.16*Math.sin(wave+s*.8)-.43*strike
    }
    materials.forEach((mat,i)=>{
      mat.emissive.copy(colors[i]!).lerp(white,Math.min(.82,f.flash/8))
      mat.emissiveIntensity=intensity[i]!+.44*f.flash/7+(i===3?2.1*tell:0)
    })
  }
  return {root,pose}
}
