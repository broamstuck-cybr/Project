import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { rainwater, sky } from './sky.ts'
import { charts } from './charts.ts'
import { traces,type Course } from './traces.ts'
import { roofs,type Tower } from './valley.ts'
import { alloy } from './finishes.ts'
import { textiles, ivyLeaf, grate, type PropMaps } from './dressings.ts'
import { hearth } from './hearth.ts'
import { chisel,drum } from './chisel.ts'
import { bankMoss,bankRush } from './understory.ts'
import { installReflectionBatches } from './reflected-batches.ts'
import { mirrorFootprint } from './mirror-footprint.ts'
import { flanks,type FlankTrace } from './flanks.ts'
import type { SelectiveBloomEffect } from 'postprocessing'

type M=T.MeshStandardMaterial
export type Solid=[number,number,number,number,number,number]
export function buildPass(scene:T.Scene, maps:M[], _bloom:SelectiveBloomEffect, carving?:T.Texture,props?:PropMaps) {
  let seed=771
  function rnd(){ seed=(seed*16807)%2147483647; return seed/2147483647 }
  const solids:Solid[]=[]
  const tau=2*Math.PI
  const mat=(i:number,color:number,roughness:number,repeat=1)=>{
    const m=maps[i]!.clone()
    m.userData.layer=i; m.color.setHex(color); m.roughness=roughness
    for(const k of ['map','normalMap','roughnessMap','aoMap','metalnessMap'] as const){
      if(!m[k]) continue
      const t=m[k]!.clone(); t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.setScalar(repeat);t.anisotropy=4;t.needsUpdate=true
      m[k]=t
    }
    m.normalScale.setScalar(1.1)
    m.onBeforeCompile=s=>{
      s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',T.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;',`
        vec3 fine=texture2D(normalMap,vNormalMapUv*5.23).xyz*2.-1.;
        fine=normalize(vec3(fine.xy*.42,fine.z));
        vec3 b=mapN+vec3(0.,0.,1.),u=fine*vec3(-1.,-1.,1.);
        mapN=normalize(b*dot(b,u)/max(.0001,b.z)-u);
        mapN.xy *= normalScale;`))
        .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor*=.8+.26*texture2D(roughnessMap, vRoughnessMapUv*4.7).g;`)
    }
    return m
  }
  const stone=mat(1,0x8797ac,.79),trim=mat(1,0xb0bac4,.74),rock=mat(2,0x7a8894,.91),
    floor=mat(2,0xa3b3c8,.58,1),wood=mat(4,0xe6ae74,.82),gold=alloy(maps[3]!.clone(),0x8a6f42,.85,.38),
    moss=mat(2,0x455122,.88),paver=mat(0,0x8092aa,.65)
  if(carving){
    carving.wrapS=carving.wrapT=T.RepeatWrapping;carving.anisotropy=4
    floor.map=carving;floor.userData.carved=true
  }
  const clock={value:0}
  const {banner,ivy,shadow}=textiles(props,clock)
  const leaf=ivyLeaf(),foliage=moss.clone()
  foliage.side=T.DoubleSide
  const vineSeats:[number,number,number,number,number][]=[]
  const square=new T.BoxGeometry(),cut=new RoundedBoxGeometry(1,1,1,1,.042)
  const variants=[0,1,2,3]
  const blocks=variants.map(i=>chisel(i,'base'))
  const stones=variants.map(i=>chisel(i,'voussoir'))
  const treads=variants.map(i=>chisel(i,'step'))
  const drums=variants.map(i=>drum(i))
  const rail=chisel(1,'rail')
  const shard=new T.DodecahedronGeometry(.55,0),spire=new T.ConeGeometry(.5,1,7,12),post=new T.CylinderGeometry(.5,.51,1,12)
  const pile=new Map<string,{g:T.BufferGeometry,m:T.Material,list:T.Matrix4[],colors:T.Color[]}>()
  const dummy=new T.Object3D()
  function add(g:T.BufferGeometry,m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number,rz=0,ry=0,rx=0){
    const key=g.id+'-'+m.id
    if(!pile.has(key))pile.set(key,{g,m,list:[],colors:[]})
    const batch=pile.get(key)!
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(rx,ry,rz,'YXZ')
    dummy.updateMatrix();batch.list.push(dummy.matrix.clone())
    batch.colors.push(new T.Color().setScalar(.74+rnd()*.39))
  }
  function box(m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number,collide=false){
    add(w+h+d>2?cut:square,m,x,y,z,w,h,d)
    if(collide)solids.push([x,y,z,w,h,d])
  }
  sky(scene,rnd,rock)
  const water=rainwater(scene)
  const steps=[4,8].map(i=>rainwater(scene,7+.55*i,.157*(i+1)))
  const mirrors=[water,...steps]
  for(const mirror of mirrors){
    const draw=mirror.onBeforeRender.bind(mirror)
    const footprint=mirrorFootprint(mirror.geometry as T.PlaneGeometry)
    mirror.onBeforeRender=(...args)=>{
      if(!footprint(args[2],mirror.matrixWorld,mirror.getRenderTarget()))return
      const visible=mirrors.map(m=>m.visible)
      mirrors.forEach(m=>{if(m!==mirror)m.visible=false})
      try{draw(...args)}finally{mirrors.forEach((m,i)=>m.visible=visible[i]!)}
    }
  }
  // Unequal, staggered slate courses with loose chips at the joints.
  const courses:Course[]=[]
  box(paver,0,-.24,-3,12,.36,33)
  solids.push([0,-.2,-6,11.4,.4,25.6])
  for(let row=0;row<24;row++){
    const z=6.35-row*.99
    let x=-5.78
    while(x<5.6){
      const w=Math.min(5.82-x,.85+rnd()*1.13)
      const cx=x+w/2
      const y=-rnd()*.009
      courses.push({x:cx,y,z,width:w})
      add(cut,floor,cx,y-.1,z,w-.016,.2,.978,0,rnd()>.5?Math.PI:0)
      if(Math.abs(cx)>1.5&&rnd()<.55){
        for(const side of [-1,1]) box(gold,cx,.0008,z+side*.413,w-.14,.003,.011)
      }
      x+=w
    }
  }
  for(const s of [-1,1]){
    box(gold,s*.061,.002,-3,.017,.004,19)
    for(let i=0;i<64;i++)box(gold,s*.022,.003,6-i*.285,.023,.004,.042)
  }
  for(const z of [-3.5,-11,3.5]){
    for(const r of [.61,.65,.86])add(new T.TorusGeometry(r,.012,4,48),gold,0,.006,z,1,1,1,0,0,Math.PI/2)
    for(let i=0;i<8;i++){
      const a=i*tau/8
      for(const s of [-1,1])add(square,gold,Math.sin(a)*.48+s*.078*Math.cos(a),.006,z+Math.cos(a)*.48-s*.078*Math.sin(a),.019,.01,.86,0,a+s*.204)
    }
  }
  for(let i=0;i<9;i++){
    const z=7+i*.55, h=(i+1)*.157
    solids.push([0,h/2-.05,z,11,h+.1,.55])
    for(let j=-3;j<=3;j++){
      add(blocks[(i+j+4)%4]!,paver,j*1.57,h/2-.055,z,1.559,h+.1,.549)
      add(treads[(i*3+j+4)%4]!,floor,j*1.57,h-.04,z-.018,1.557,.08,.594)
    }
  }
  box(stone,0,.657,15.685,11,1.51,8,true)
  for(const s of [-1,1]){
    box(stone,s*5.65,0,-3.5,.77,1,30,true)
    box(stone,s*5.65,1,15.5,.77,1,9,true)
    for(let i=-17;i<19;i++){
      const y=T.MathUtils.clamp((i-6.5)*.29,0,1.41)
      add(blocks[(i+19)%4]!,trim,s*5.42,y+.27,i,.69,.56,.986)
      if(i%4!==0){
        add(rail,stone,s*5.42,y+.84,i,.32,.69,.25)
        add(rail,trim,s*5.42,y+1.18,i,.45,.135,.993)
        for(const sign of [-1,1]){
          add(rail,trim,s*5.42,y+.974,i+sign*.207,.238,.397,.087,0,0,-sign*.87)
          add(rail,stone,s*5.42,y+.624,i+sign*.095,.287,.13,.163)
        }
      }
    }
  }
  solids.push([0,.35,-16.8,11,.70,.38],[0,1.83,19,11,.84,.38])
  // Keep jumps inside the bridge perimeter, even when clearing a low parapet.
  for(const side of [-1,1])solids.push([5.3*side,3,1,.12,9,40])
  solids.push([0,3,-16.69,11,9,.12],[0,3,18.93,11,9,.12])
  for(const [z,y] of [[-16.8,0],[19,1.41]] as const)
    for(let i=-5;i<=5;i++)add(blocks[(i+5)%4]!,stone,i,y+.36,z,.98,.71,.51)
  function pillar(x:number,z:number,base:number,H:number,D:number){
    const w=D*1.32
    if(Math.abs(x)<6.15&&z<20)solids.push([x,base+H*.5,z,w,H,w])
    const central=Math.abs(x)<8&&Math.abs(z)<=22
    const sections=central?Math.max(3,Math.round(H/.79)):1
    for(let k=0;k<sections;k++){
      const taper=1.025-.054*k/sections
      const profile=drums[(k+Math.floor(Math.abs(x+z)*7))%4]!
      add(central?profile:post,stone,x,base+(k+.5)*H/sections,z,D*taper,H/sections-.006,D*taper)
    }
    for(let i=0;i<8;i++){
      const a=i*tau/8
      add(post,trim,x+.454*D*Math.cos(a),base+H/2,z+.454*D*Math.sin(a),D*.156,H*.86,D*.156)
    }
    for(const [f,k,l] of [[.043,1.46,.09],[.12,1.24,.08],[.17,1.15,.04],[.85,1.12,.053],[.93,1.26,.1],[.99,1.39,.038]] as const){
      add(central?blocks[Math.floor(f*17)%4]!:rail,trim,x,base+H*f,z,D*k,H*l,D*k)
      box(gold,x,base+H*(f+l*.39),z,D*k+.022,.038,D*k+.022)
    }
    for(let i=0;i<6;i++) add(shard,moss,x+(rnd()-.5)*D*1.4,base+.12,z+(rnd()-.5)*D*1.4,.57,.38,.41,rnd(),rnd())
  }
  function arch(x:number,z:number,base:number,H:number,R:number,w:number,cutoff=1,side=false){
    for(const s of [-1,1]) pillar(x+(side?0:s*R),z+(side?s*R:0),base,H,w*1.15)
    const main=x===0&&z===-12
    const offset=main?R*.25:0
    const N=main?23:19
    const arc=Math.acos(offset/(R+offset))
    for(let i=0;i<N;i++){
      if(cutoff<1&&i/N>cutoff*.55&&i<N-3)continue
      const sign=i<N/2?1:-1
      const key=i===(N-1)/2
      const angle=key?Math.PI*.5:(Math.min(i,N-i-1)+.5)*2*arc/N
      const a=sign===1?angle:Math.PI-angle
      const slab=(r:number,height:number,depth:number,m:M)=>{
        const radial=r+offset
        const dx=key?0:Math.cos(a)*radial-sign*offset
        const dy=key?Math.sqrt(radial*radial-offset*offset):Math.sin(a)*radial
        const profile=m===stone?stones[(i*3+Math.floor(Math.abs(x)))%4]!:rail
        add(profile,m,x+(side?0:dx),base+H+dy,z+(side?dx:0),
          radial*(2*arc/N)*(m===stone?1.016:.979),height,depth,a-Math.PI/2,side?-Math.PI/2:0)
      }
      slab(R,key?w*1.29:w,w*(1.1+.051*Math.sin(i*3.64)),stone)
      slab(R+w*.43,w*.145,w*1.23,trim)
      slab(R-w*.38,w*.117,w*1.24,trim)
      // Plant in the actual raised band of intact arch stones only. The
      // first row is embedded; the strip curls free just below the lip.
      if((main||side||z===21)&&!key&&[2,3,7,12,15,18,20].includes(i)){
        const radial=R+w*.43+offset
        const dx=Math.cos(a)*radial-sign*offset
        const face=side?-Math.sign(x):-Math.sign(z)
        const size=w*(.93+.27*Math.cos(i*7.3+z+x))
        vineSeats.push([x+(side?face*.577*w:dx),base+H+Math.sin(a)*radial,
          z+(side?dx:face*.577*w),size,side?face*Math.PI/2:face>0?0:Math.PI])
      }
      if(main||Math.abs(x)<10)slab(R+w*.14,w*.034,w*1.17,gold)
      if(i<5||i>15)for(let j=0;j<3;j++){
        const v=R+w*.48
        const dx=Math.cos(a)*(v+offset)-sign*offset
        add(shard,moss,x+(side?0:dx),H+base+Math.sin(a)*(v+offset),z+(side?dx:0)+(rnd()-.5)*w*.43,.32,.22,.43,rnd(),rnd())
      }
    }
  }
  arch(0,-12,0,3.36,4.32,1.16)
  // The north abutments and their progressively exposed broken courses
  // physically carry the pointed archivolt, not a silhouette on the sky.
  for(const side of [-1,1]){
    for(let course=0;course<12;course++){
      const y=.336+.63*course
      const steps=course<5?4:Math.max(1,5-Math.floor(course*.38))
      for(let i=0;i<steps;i++){
        const dx=side*(5.226+i*1.08-((course+i)%2)*.157)
        if(course>9&&i===0&&side>0)continue
        const seam=1+.082*Math.cos(1.79*course+i)
        add(blocks[(course+3*i)%4]!,stone,dx,y,-12.67,1.129*seam,.627,1.453+.26*Math.cos(course+i))
      }
      if(course<8){
        const reach=2.75-course*.206
        add(blocks[(course+1)%4]!,trim,side*5.8,y,-12.38+.51*reach,1.12,.621,reach)
      }
    }
    for(const z of [-10.68,-13.075]){
      add(rail,stone,side*5.61,.423,z,1.684,.824,1.01)
      add(rail,trim,side*5.61,.89,z,1.74,.16,1.05)
    }
  }
  arch(-6.14,-6.6,0,3.93,2.95,.78,.52,true)
  arch(6.14,3.7,0,4.7,2.92,.91,1,true)
  arch(-6.24,6.5,0,4.18,2.9,.86,.69,true)
  const flankTrace:Record<-1|1,FlankTrace[]>={[-1]:[],[1]:[]}
  for(const s of [-1,1] as const) {
    pillar(s*5.05,-.14,0,s>0?3.67:5.5,1.38)
    pillar(s*4.89,10,1.12,3.42,.97)
    for(let i=0;i<14;i++){
      const z=i*3.4-21
      const ht=4+8*rnd()
      // Keep the existing layout seed. The same weather chain now grades
      // the actual printed strata rather than colouring discarded polygon hulls.
      const inward=10+rnd()*6,span=5+rnd()*6,back=4+rnd()*4,tilt=rnd()*3,grain=.74+rnd()*.39
      flankTrace[s].push({z,shade:(grain-.935)*.36+(inward-13)*.012+(span-8)*.008,
        roll:(back-6)*.06+(tilt-1.5)*.08+(ht-8)*.015})
      if(i%4===2)arch(s*11,z,-1,6,3.55,.92,.6)
    }
    for(let i=0;i<6;i++){
      const z=5*i-14
      add(shard,rock,s*(6.9+rnd()),.16,z,3,3+rnd()*2,4,rnd(),rnd())
    }
  }
  for(let j=-1;j<=1;j++)arch(j*6.55,21,2.29,3.93,3.275,.86)
  box(stone,0,-.6,22.35,24,6,6)
  for(const s of [-1,1])for(let j=0;j<4;j++)arch(s*(14+j*6),22,-5,8,3,.67)
  const windowLight=new T.MeshBasicMaterial({color:new T.Color(1.42,.446,.098)})
  const slateWindow=new T.MeshBasicMaterial({color:0x1f2530})
  const keep:Tower[]=[]
  function tower(x:number,z:number,H:number,D:number,pointed=false){
    if(pointed)keep.push({x,z,h:H,d:D})
    // Corseted stone keeps. Recesses and narrow lights sit in three-quarter
    // depth, rather than a bright repeating stripe pasted onto every tower.
    const height=H+7.5
    const stack=Math.max(3,Math.round(height/2.3))
    for(let j=0;j<stack;j++){
      const w=D*(1+.092*(1-(j+1)/stack))
      add(rail,stone,x,(j+.5)*height/stack-7.5,z,w,height/stack,w)
    }
    for(const f of [.34,.68,.963])add(rail,trim,x,H*f,z,D*1.132,.21,D*1.132)
    for(const sx of [-1,1])for(const sz of [-1,1]){
      add(rail,stone,x+D*.466*sx,H*.5-2,z+D*.466*sz,.16*D,H+4.72,.16*D)
      add(rail,trim,x+D*.466*sx,H+.4,z+D*.466*sz,.22*D,.171,.22*D)
    }
    for(let i=-1;i<=1;i++)for(const s of [-1,1]){
      if(!pointed)add(rail,stone,x+i*D*.38,H+.145,z+s*D*.467,D*.187,.493,D*.17)
      const w=D*.061,y=H*.81
      const slot=(dx:number,dz:number,angle:number)=>{
        const lit=Math.sin(x*2.87+z+3.1*dx+dz*1.07)>.13
        const m=lit?windowLight:slateWindow
        add(square,m,x+dx,y,z+dz,w,.30+H*.071,.084,0,angle)
        add(square,trim,x+dx,y-.18-H*.036,z+dz,w*1.55,.057,.126,0,angle)
        for(const e of [-1,1]){
          add(square,trim,x+dx+e*.65*w*Math.cos(angle),y,z+dz-e*.65*w*Math.sin(angle),
            w*.23,.36+H*.071,.117,0,angle)
        }
      }
      slot(i*D*.225,s*D*.517,0)
      slot(s*D*.517,i*D*.225,Math.PI*.5)
    }
  }
  tower(-12.1,20,12,4.2); tower(10,26,8.2,3.6)
  for(let i=0;i<17;i++){
    const a=tau*(i+.41)/17
    const x=Math.cos(a)*33,z=Math.sin(a)*33
    const h=4+rnd()*9,d=2+rnd()*2
    if(z< -23&&Math.abs(x)<11)continue
    tower(x,z,h,d,i%4===0)
  }
  // Broken processional route across the ravine, biased to one side so
  // the moon stays framed by negative space instead of twin cartoon roofs.
  tower(8.21,-34,7.96,2.76)
  tower(10.85,-36,10.96,3.56,true)
  tower(13.61,-34.3,9.11,2.5)
  tower(-10.67,-30.3,5.54,2.3,true)
  tower(-13.56,-32.5,5.88,3.33)
  for(let j=0;j<5;j++){
    const x=6.1+j*3.76,z=-30-j*.61,H=2.46+.41*j
    add(rail,stone,x,H*.5-3,z,.72,H+6,.9)
    add(rail,trim,x,H+.29,z,.92,.29,1.14)
    if(!j)continue
    const span=1.925
    for(let k=0;k<11;k++){
      const a=(k+.5)*Math.PI/11
      add(stones[1]!,stone,x-1.88+span*Math.cos(a),H+.13+span*Math.sin(a),z+.305-.31*Math.cos(a),
        .569,.341,.93,a-1.57,.16)
    }
    add(rail,trim,x-1.9,H+2.26,z+.305,3.82,.36,.98,.107,.16)
  }
  // Broken pennants with folds and uneven, split hems.
  for(const s of [-1,1])for(const z of [-7.6,5.8,14.8]){
    const x=s*4.55,y=z>8?6.6:4.39
    box(wood,x+s*.6,y,z,2.75,.082,.097)
    // Reuse the previous 19 x 21 cloth samples to grade fabric lengths
    // without moving any downstream seeded coals, rubble or grass.
    let grain=0
    for(let i=0;i<19*21;i++)grain+=rnd()-.5
    const length=2.63+.135*Math.tanh(grain*.18)
    add(banner.g,banner.m,x,y,z,1,length,1)
    for(const dx of [-.48,-.16,.16,.48])
      add(square,gold,x+dx,y-.018,z,.042,.144,.122)
    const anchor=s*5.93
    box(stone,anchor,y-.56,z,.41,1.35,.46)
    const foot=z>8?1.41:0
    box(stone,anchor,(y+foot)/2,z,.72,y-foot,.74)
    for(const k of [foot+.22,y-1.09,y-.13])box(trim,anchor,k,z,.95,.18,.94)
    box(gold,anchor,y-.26,z,.96,.047,.96)
  }
  const core=new T.MeshBasicMaterial({color:new T.Color(3.3,.52,.031)})
  const source:T.Vector3[]=[],embers:number[]=[],lights:T.PointLight[]=[]
  core.onBeforeCompile=shader=>{
    shader.uniforms.time=clock
    shader.fragmentShader='uniform float time;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight*=.8+.14*sin(4.*time)+.06*sin(13.7*time);
      #include <opaque_fragment>`)
  }
  for(const s of [-1,1])for(const z of [-4.87,5.32]){
    const x=s*3.57
    solids.push([x,.51,z,1.05,1.02,1.05])
    for(const [h,d,w] of [[.15,.3,1.23],[.33,.08,1.1],[.59,.48,.89],[.85,.07,1.04],[.96,.18,.78]] as const){
      box(stone,x,h,z,w,d,w)
      box(gold,x,h+d*.46,z,w+.014,.034,w+.014)
    }
    add(new T.CylinderGeometry(.69,.36,.3,12),gold,x,1.18,z,1,1,1)
    add(post,gold,x,1.32,z,1.45,.08,1.45)
    add(post,core,x,1.37,z,1.1,.04,1.1)
    // Glowing coals are real emitter geometry for the offline bake. The
    // flame volume, upward sparks and smoke are evaluated at run time.
    source.push(new T.Vector3(x,1.345,z))
    for(let i=0;i<31;i++){
      const a=rnd()*tau,r=.476*rnd(),h=.031+rnd()*.079
      add(shard,core,x+Math.cos(a)*r,1.373+h*.35,z+Math.sin(a)*r,.075+rnd()*.14,h,.103,rnd()*.61-.25,a)
    }
    for(let i=0;i<48;i++){
      const a=rnd()*tau,r=.087+.35*rnd()
      embers.push(x+Math.sin(a)*r,1.37+rnd()*.24,z+Math.cos(a)*r+.041*rnd())
    }
    const light=new T.PointLight(0xff8126,21,7,1.82)
    light.position.set(x,1.88,z)
    lights.push(light)
    scene.add(light)
  }
  hearth(scene,clock,source,embers,props?.brazier_flame_sheet)
  grate(scene,source,alloy(maps[3]!.clone(),0x4a3c30,.79,.48))
  // Spatial batches follow the camera frustum, with a separate far limit for small debris.
  const chip=new T.IcosahedronGeometry(.58,0)
  const {geometry:blade,finish:rush}=bankRush(clock)
  bankMoss(scene,rock)
  const cells=new Map<number,T.Object3D[]>()
  for(let i=0;i<1680;i++){
    const x=(rnd()<.5?-1:1)*(1.1+rnd()**.3*4.24), z=rnd()*33-15
    const base=z<6.725?0:Math.min(9,1+Math.floor((z-6.725)/.55))*.157
    const size=.03+rnd()**3*(Math.abs(x)>4?.38:.092)
    add(chip,rock,x,base+.09*size,z,size,.65*size,size*.78,rnd()*.6,rnd()*6)
    if(Math.abs(x)>3.65&&rnd()>.5)for(let k=0;k<4;k++){
      const h=.025+rnd()**2*.186
      add(blade,rush,x+.093*rnd(),base-.006,z,.014,h,.013,(rnd()-.5)*.55,rnd()*6)
    }
  }
  // Architectural inlays, hanging ivy, and distant flanking spires.
  const jewel=new T.OctahedronGeometry(.5)
  for(const s of [-1,1]){
    for(const z of [-4.87,5.32]){
      for(let j=0;j<12;j++){
        const a=tau*j/12
        add(jewel,gold,3.57*s+.566*Math.sin(a),1.205,z+.566*Math.cos(a),.21,.32,.1,0,a)
      }
      for(let j=-1;j<=1;j++)for(const d of [-1,1]){
        const zz=z-Math.sign(z)*.458
        add(square,gold,3.57*s+j*.276+d*.067,.606,zz,.024,.282,.028,d*.50)
        add(jewel,gold,3.57*s+j*.276,.527,zz,.066,.126,.071)
      }
    }
    for(let i=0;i<22;i++){
      const xx=s*(4.32+(i%2?1:-1)*(.41+rnd()*.36))
      for(let j=0;j<5+11*rnd();j++){
        const angle=rnd(),curl=rnd()
        add(leaf,foliage,xx+.047*Math.sin(j*1.8),3.35-j*.066,
          -11.098+.107*Math.min(j,2)*.5+.022*Math.sin(j),.095,.117,.081,
          angle*1.13-.54,curl*1.6-.8)
      }
    }
    for(let k=0;k<11;k++){
      const x=s*(9.7+k*1.58),z=-23.8-rnd()*5,ht=1.82+rnd()**2*3.14
      add(rail,rock,x,ht/2-3,z,1.63,ht+6,1.84,.079,rnd()*.2)
      add(rail,trim,x,ht,z,1.74,.15,1.95)
    }
  }
  // Scatter charcoal, ash, and discarded decorative blades on the banks.
  const ash=new T.TetrahedronGeometry(.64)
  for(let i=0;i<570;i++){
    const s=rnd()>.5?1:-1
    const x=s*(2.32+rnd()*2.41),z=(rnd()-.49)*11
    add(ash,i%3?rock:trim,x,.009,z,.03+rnd()*.076,.018,.052,rnd()*.2,rnd()*6)
  }
  for(const [x,z,angle] of [[3.51,-2.43,1.16],[-3.49,3.45,-.65],[3.4,-9.1,-.28]] as const){
    add(jewel,trim,x,.054,z,.135,.083,1.12,0,angle)
    add(square,gold,x+.4*Math.sin(angle),.056,z+.4*Math.cos(angle),.34,.064,.066,0,angle)
    add(square,wood,x+.55*Math.sin(angle),.046,z+.55*Math.cos(angle),.075,.069,.263,0,angle)
  }
  // Eroded keystones, bronze fillets, drooping ivy and remnants of the south viaduct.
  const crest=new T.TorusGeometry(.34,.029,5,28)
  for(const s of [-1,1]){
    const x=s*4.32
    add(crest,gold,x,3.13,-11.033,1,1,1)
    for(let i=0;i<8;i++){
      const a=i*tau/8
      add(jewel,gold,x+.34*Math.sin(a),3.13+.34*Math.cos(a),-11.015,.117,.39,.117,-a)
    }
    for(const offset of [-.39,.39]){
      box(gold,x+offset,1.68,-11.31,.021,2.02,.04)
      for(let j=0;j<4;j++)add(jewel,gold,x+offset,1.21+j*.29,-11.27,.096,.21,.074)
    }
    for(let j=0;j<9;j++){
      const z=7+j*.55,h=(j+1)*.157
      box(gold,s*1.53,h+.002,z,.022,.004,.49)
      box(gold,s*1.70,h-.042,z-.319,.33,.016,.016)
      for(let i=0;i<36;i++){
        const u=rnd()
        add(chip,moss,s*(3.2+u*1.86),h+.017,z+.16-rnd()*.41,.06+u*.19,.074,.13,rnd(),rnd())
      }
    }
    for(let i=0;i<6;i++){
      const z=-13.7+i*2.8
      box(stone,s*5.44,.92,z,.59,1.83,.61)
      box(trim,s*5.44,1.82,z,.76,.14,.77)
      add(spire,stone,s*5.44,2.19,z,.64,.64,.65)
    }
    for(const [cx,y,z,r,w] of [[0,3.36,-12,4.32,1.16],[0,6.22,21,3.275,.86],[s*6.55,6.22,21,3.275,.86]] as const){
      for(let k=0;k<35;k++){
        const off=z===-12?r*.25:0
        const a=rnd()*Math.acos(off/(r+off))
        const x=cx+s*(Math.cos(a)*(r+.4*w+off)-off), top=y+Math.sin(a)*(r+.42*w+off)
        const len=3+Math.floor(13*rnd()**3)
        for(let i=0;i<len;i++){
          const drape=Math.min(1,i/2)
          const width=.136+rnd()*.07,turn=rnd()*1.37-.64,tilt=rnd()*1.62-.81
          add(leaf,foliage,x+.045*Math.sin(i*2.2),top-i*.092,z-Math.sign(z)*(.55+.109*drape)*w,
            width,.195,.138,turn,(z>0?Math.PI:0)+tilt)
        }
      }
    }
  }
  for(let i=-5;i<=5;i++){
    const x=i*1.77,H=3.2+rnd()*.51
    box(rock,x,H/2,22,1.69,H,1.6)
    for(let j=0;j<2;j++)box(windowLight,x+.33-j*.66,H-.42,21.183,.067,.46,.04)
    box(trim,x,H,22,1.79,.15,1.79)
  }
  for(const {g,m} of flanks(rock,flankTrace))add(g,m,0,0,0,1,1,1)
  const fixed:T.InstancedMesh[]=[]
  const rigid=new Set<T.Material>([stone,trim,rock,floor,wood,gold,paver])
  for(const s of [-1,1])for(const side of [-1,1]){
    vineSeats.push([s*(4.32+side*.593),3.38,-11.122,1.36+.17*s*side,0])
  }
  for(const [x,y,z,size,angle] of vineSeats)
    add(ivy.g,ivy.m,x,y,z,size,size,Math.max(.79,size),0,angle)
  let chart=0
  for(const {g,m,list,colors} of pile.values()){
    const tiny=g===leaf||g===chip||g===blade||g===ash||g===jewel||m===banner.m||m===ivy.m
    const groups=new Map<number,number[]>()
    list.forEach((matrix,i)=>{
      const key=tiny?Math.floor(matrix.elements[14]/6):0
      if(!groups.has(key))groups.set(key,[])
      groups.get(key)!.push(i)
    })
    for(const [key,ids] of groups){
      const baked=!tiny && m instanceof T.MeshStandardMaterial && m!==moss
      const charted=baked?charts(g,ids.map(i=>list[i]!),chart):null
      if(charted)chart=charted.next
      const mesh=new T.InstancedMesh(charted?.geometry??g,m,ids.length)
      if(rigid.has(m))fixed.push(mesh)
      if(m.userData.strata)mesh.name=g.name
      mesh.userData.charted=baked
      mesh.userData.emitter=m===core
      if(mesh.userData.emitter)mesh.name='Hearth / coals'
      ids.forEach((i,j)=>{mesh.setMatrixAt(j,list[i]!);mesh.setColorAt(j,colors[i]!)})
      mesh.receiveShadow=!(m instanceof T.MeshBasicMaterial);mesh.castShadow=mesh.receiveShadow&&!tiny
      shadow(mesh)
      scene.add(mesh)
      if(tiny){if(!cells.has(key))cells.set(key,[]);cells.get(key)!.push(mesh)}
    }
  }
  const detail=traces(scene,courses,maps[3]!)
  roofs(scene,keep,stone)
  let installed=false
  function prepareReflections(){
    if(installed)return
    installReflectionBatches(scene,mirrors,[...fixed,...detail.fixed])
    installed=true
  }
  return {solids,water,mirrors,clock,chart,detail:detail.stats,prepareReflections,cull(z:number){
    for(const [i,lamp] of lights.entries()){
      const t=clock.value+i*1.47
      lamp.intensity=21*(1+.052*Math.sin(t*8.1)+.026*Math.sin(t*13.3)+.016*Math.cos(t*19.1))
    }
    detail.cull(z)
    for(const [key,list] of cells)for(const mesh of list)mesh.visible=Math.abs(key*6+3-z)<(mesh instanceof T.InstancedMesh && mesh.geometry===chip?14:21)
  }}
}
