import { bollard, lifeRing, pipe, socketFoot, turn } from './ironwork.ts'
import { T, Kit, scene, type P, pi, cos, sin, circle, wood, bronze, stone, light, B, G, I, A } from './kit.ts'
import { chapters } from './campaign.ts'
import { day, wind } from './atmosphere.ts'
import { beacons, buildDeck } from './offshore-deck.ts'

const brass = 0xffd48c, iron = 0x364258, jade = 0x245669, amber = 0xffc279
const sides = [-1, 1]
const cut = turn([[0,-1],[.71,-.6],[1,-.1],[.876,.38],[.44,.774],[0,1]],10)
const shade = turn([[.58,-1.18],[.944,-.82],[1.103,-.314],[1.103,.314],[.944,.82],[.58,1.18]],12)
const crownCap = turn([[.48,0],[.565,.095],[.546,.217],[.382,.432],[.361,.862],[.548,1.014],[.583,1.144],[.371,1.298],[.146,1.377],[0,1.386]],14)
const mastCap = turn([[.217,0],[.25,.056],[.171,.127],[.083,.316],[.112,.428],[.169,.5],[.102,.613],[0,.647]],14)

function cable(k: Kit, a: P, b: P, sag: number, width: number) {
  const at = (u: number): P => [
    a[0]+(b[0]-a[0])*u, a[1]+(b[1]-a[1])*u-4*sag*u*(1-u), a[2]+(b[2]-a[2])*u,
  ]
  pipe(k,Array.from({length:7},(_,i)=>at(i/6)),width*.5,0x79553b,6,2,wood)
  return at
}

function lamp(k: Kit, x: number, y: number, z: number, r: number) {
  k.at(x,y,z,0,()=>{
    k.add(shade,0,0,0,r,r,r,amber,light)
    for(const s of sides) {
      k.cyl(0,s*1.077*r,0,r*.822,.162*r,iron,bronze,10)
      k.cyl(0,s*1.274*r,0,r*(s>0?.861:.422),.246*r,G,bronze,10,s>0?.68:1.87)
      k.cyl(0,s*1.477*r,0,r*.236,.216*r,iron,bronze,8)
    }
    circle(4,a=>k.at(0,0,0,a+.39,()=>{
      pipe(k,[[0,-1.014*r,.747*r],[0,-.6*r,1.07*r],[0,0,1.136*r],[0,.6*r,1.07*r],
        [0,1.014*r,.747*r]],r*.047,iron,5,2)
    }))
  })
}

function landing(k:Kit, rescue:boolean) {
  const rim=8.236
  for(const s of sides){
    const x=.49*s
    socketFoot(k,[x,.068,rim],1.2)
    pipe(k,[[x,.196,rim],[x,.62,rim],[x,.822,rim+.099],[x,.858,rim+.39],
      [x,.793,rim+.559],[x,.561,rim+.594],[x,-.26,rim+.594],[x,-3.42,rim+.594]],.037,G,10,4)
    for(const y of [.28,.54])k.cyl(x,y,rim,.052,.084,iron,bronze,10)
  }
  for(let i=0;i<10;i++){
    const y=.024-i*.364
    k.beam([-.49,y,rim+.594],[.49,y,rim+.594],.069,.069,iron,bronze,true)
  }
  if(rescue){
    k.beam([-.49,.692,rim],[.49,.692,rim],.041,.041,iron,bronze,true)
    lifeRing(k,[0,.399,rim-.097],pi,.736)
  }
}

function tideLine(k:Kit, angle:number, index:number){
  const span=pi/8
  const cleat = (a:number, h:number):P => [8.284*sin(a),h,8.284*cos(a)]
  const berth=index%2===1
  if(berth)k.at(0,0,0,angle,()=>landing(k,index===3||index===5))
  const delta=berth?.106:.049
  for(const side of sides){
    const edge=angle+side*delta
    const at=(t:number,h:number)=>cleat(edge+(span-delta)*side*t,h)
    const rope=Array.from({length:9},(_,j)=>at(j/8,.218+.042*j/8-.076*sin(pi*j/8)))
    pipe(k,rope,.028,0xa3764d,8,2,wood)
    const [x,y,z]=cleat(edge,.071)
    bollard(k,x,y,z,.938)
    if((index+(side>0?1:0))%3===0){
      const [x,,z]=rope[2]!
      k.ball(x,.182,z,.087,.084,.095,0xc64c39,wood)
    }
  }
}

function sunDial(k:Kit, angle:number, index:number) {
  k.at(0,.057,0,angle,()=>{
    const side=index%2?1:-1
    const dome = new T.TorusGeometry(.314,.022,6,24)
    k.add(dome,0,.348,8.276,1,1,1,brass,bronze)
    k.at(0,.348,8.276,0,()=>k.add(dome,0,0,0,1.09,.337,1,jade,bronze),0,.738*side)
    k.add(cut,.038*side,.345,8.276,.086,.105,.089,A,light)
    for(const s of sides){
      const arc=(x:number,y:number):P=>[s*x,y,8.276-x*x*.059]
      pipe(k,[arc(.31,.264),arc(.65,.187),arc(1.08,.16),arc(1.718,.288),
        arc(1.972,.296),arc(2.39,.214),arc(2.86,.176)],.024,brass,7,4)
      k.cyl(s*1.726,.169,8.09,.042,.338,iron,bronze,8)
      k.add(cut,s*1.726,.373,8.09,.061,.111,.061,brass,bronze)
      socketFoot(k,[s*1.726,.007,8.09],.806)
    }
  })
}

function bastion(k: Kit, quay: boolean) {
  k.cyl(0,-.51,0,8.46,.98,quay?0x6f4232:jade,quay?wood:stone,96)
  for(const r of [8.01,8.47]) k.band(0,-.055,0,r,.147,.078,G,bronze,-pi,pi,96)
  circle(32,a=>k.at(0,0,0,a,()=>{
    k.band(0,.026,0,8.26,.091,.289,quay?B:iron,quay?wood:bronze,-.096,.096,5)
    for(const s of sides) k.cyl(s*.577,.074,8.26,.044,.021,brass,bronze,8)
  }))
  beacons.forEach(({x,z},i)=>{
    k.cyl(x,-.34,z,.331,1.13,quay?B:jade,quay?wood:stone,14)
    k.cyl(x,.23,z,.358,.086,G,bronze,14,.91)
    k.cyl(x,.13,z,.339,.056,iron,bronze,14)
    if(quay){
      lamp(k,x,.5,z,.17)
      tideLine(k,i*pi/4,i)
      k.cyl(x,-6.12,z,.305,11.67,B,wood,10)
    }else{
      sunDial(k,i*pi/4,i)
      k.add(cut,x,.5,z,.155,.272,.155,A,light)
      k.arch(x,.51,z,.285,.037,.056,brass,bronze,-pi,pi,20)
    }
  })
}

// WHY: Keep the batten edges fixed while the intervening cloth fills in a gust.
function flotilla(group:T.Group,k:Kit) {
  const positions:number[]=[],uv:number[]=[],indices:number[]=[],signal:number[]=[]
  let sailIndex=0
  const beat={value:0}
  function sail(x:number,h:number,w:number,sign:number) {
    k.at(x,-1.62,0,0,()=>{
      k.cyl(0,h*.33,0,.174,h*1.65,B,wood,10,.47)
      k.cyl(0,h*1.094,0,.172,.22,G,bronze,8)
      k.ball(0,h*1.162,0,.171,.37,.171,amber,light)
      for(const s of sides) cable(k,[0,h*1.035,0],[s*w*.84,-2.04,0],.43,.051)
      const panel=(u:number,v:number):P=>{
        const breadth=w*(.91+.24*sin(v*pi)-.21*v)
        return [sign*((u-.5)*breadth-.08*w*v),h*(v+.102*u-.065*sin(u*pi)),.19+.71*sin(pi*u)]
      }
      const base=positions.length/3
      for(let j=0;j<=30;j++){
        const v=j/30
        for(let i=0;i<=16;i++){
          const u=i/16
          positions.push(...k.point(...panel(u,v)))
          uv.push(u,v)
          signal.push(sailIndex)
          if(i>0&&j>0){
            const idx=base+j*17+i
            indices.push(idx-18,idx-17,idx,idx-18,idx,idx-1)
          }
        }
        if(j%5===0)pipe(k,Array.from({length:17},(_,i)=>panel(i/16,v)),.044,B,7,1,wood)
      }
      sailIndex++
    })
  }
  function profile(n:number,h:number):P {
    const u=n/10.5-1, taper=1.-Math.max(0.,-h)*.056
    return [u*(10.46+.32*(h-1.56)),-2.79+1.65*u**4+h,(1-u**4)*2.56*taper]
  }
  const hull=new T.BufferGeometry()
  const skin:number[]=[],facets:number[]=[]
  for(let i=0;i<=21;i++){
    for(const h of [-11,-4,0,1.56]){
      const [x,y,z]=profile(i,h)
      skin.push(x,y,z,x,y,-z)
    }
    if(!i)continue
    const n=8*i
    for(let j=0;j<6;j+=2){
      const m=n+j
      facets.push(m-8,m,m+2,m-8,m+2,m-6,m-7,m+3,m+1,m-7,m-5,m+3)
    }
    facets.push(n-2,n+6,n+7,n-2,n+7,n-1)
  }
  hull.setAttribute('position',new T.Float32BufferAttribute(skin,3))
  hull.setIndex(facets)
  hull.computeVertexNormals()
  for(const [x,z,yaw,sign] of [[-13,-18.7,-.48,1],[16.9,-15,.68,-1],[-15,19,2.22,-1]] as const) {
    k.at(x,0,z,yaw,()=>{
      k.add(hull,0,0,0,1,1,1,0x713432,wood)
      for(const [y,rad,tint] of [[.87,.087,iron],[1.56,.112,G],[1.94,.049,iron]] as const)
        pipe(k,Array.from({length:22},(_,j)=>profile(j,y)),rad,tint,8,2)
      for(let j=0;j<=21;j++){
        k.beam(profile(j,1.6),profile(j,j%3===1?2.19:1.964),.088,.088,iron,bronze,true)
        if(j%3===1)lamp(k,...profile(j,2.45),.19)
      }
      sail(2.36*sign,11.6,6.4,sign)
      sail(-4.12*sign,8.78,4.91,sign)
    })
  }
  const cloth=new T.BufferGeometry()
  cloth.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  cloth.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  cloth.setAttribute('signal',new T.Float32BufferAttribute(signal,1))
  cloth.setIndex(indices)
  cloth.computeVertexNormals()
  const silk=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.76})
  silk.onBeforeCompile=shader=>{
    shader.uniforms.breeze=beat
    shader.vertexShader='uniform float breeze; attribute float signal; varying float flag; varying vec2 weave;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
      weave=uv;
      flag=signal;
      float billow=sin(uv.y*18.84956)*sin(uv.x*3.14159);
      transformed.z+=billow*billow*(.23+.115*sin(breeze+uv.x*3.+position.x));
      `,
    )
    shader.fragmentShader='varying vec2 weave; varying float flag;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`
      vec2 trim=min(weave,1.-weave);
      vec2 polar=(weave-vec2(.5,.56))*vec2(.58,1.);
      float phi=atan(polar.x,polar.y+.00001);
      float petal=length(polar)-.032*cos(phi*(6.+2.*mod(flag,2.)));
      float mark=max(1.-smoothstep(.006,.012,abs(petal-.137)),1.-smoothstep(.043,.052,petal));
      if(mod(flag,3.)>1.5){
        float crescent=max(length(polar)-.176,.164-length(polar-vec2(.044,.039)));
        mark=max(1.-smoothstep(.001,.006,crescent),1.-smoothstep(.032,.039,length(polar-.055)));
      }else if(mod(flag,3.)>.5){
        float swell=polar.y+.061*sin(26.*abs(polar.x))-.05*abs(polar.x);
        mark=(1.-smoothstep(.013,.02,abs(abs(swell)-.057)))*(1.-smoothstep(.15,.192,abs(polar.x)));
      }
      float border=1.-smoothstep(.005,.011,abs(trim.x-.052));
      border=max(border,1.-smoothstep(.002,.007,abs(trim.y-.036)));
      vec3 dye=mix(vec3(.39,.021,.015),vec3(.94,.169,.038),sin(weave.x*3.14159));
      if(flag>3.5)dye=mix(vec3(.026,.144,.146),vec3(.072,.354,.354),sin(weave.x*3.14159));
      else if(flag>1.5)dye=mix(vec3(.218,.018,.015),vec3(.563,.081,.034),sin(weave.x*3.14159));
      dye*=.73+.27*abs(sin(18.84956*weave.y));
      float thread=weave.x*84.+sin(weave.y*14.)*.86;
      dye*=.89+.09*sin(thread)+.072*sin(1.36*thread);
      dye*=.92+.08*smoothstep(.026,.085,fract(weave.x*7.));
      dye=mix(dye,vec3(.92,.5,.136),max(mark,border));
      diffuseColor.rgb=dye;
      totalEmissiveRadiance+=dye*(.18+.24*weave.y);
      `,
    )
  }
  const sails=new T.Mesh(cloth,silk)
  group.add(sails)
  return (t:number)=>{beat.value=wind.value*t*1.9}
}

function quay(group:T.Group,k:Kit,glow:P[]) {
  const update=flotilla(group,k)
  const poles:P[]=[[-17.8,8.4,1.1],[-8.1,6.73,-15.9],[8.9,6.73,-15.9],[17.8,8.4,1.1],
    [10.1,5.35,15.2],[-10.1,5.35,15.2]]
  poles.forEach(([x,h,z],i)=>{
    k.cyl(x,(h-12)/2,z,.264,h+12,B,wood,12,.73)
    for(const dy of [-1.91,-1.68,-.63,-.27,-.12])k.cyl(x,h+dy,z,.235,.098,G,bronze,12)
    k.add(mastCap,x,h,z,1,1,1,brass,bronze)
    const line=cable(k,[x,h-.41,z],poles[(i+1)%poles.length]!,i===1?1.56:2.12,.044)
    for(let j=0;j<11;j++){
      const [u,v,w]=line((j+.5)/11)
      const drop=.45+.21*(j%2)
      k.cyl(u,v-drop*.5,w,.019,drop,iron,bronze,5)
      lamp(k,u,v-drop-.25,w,j%2?.213:.153)
      glow.push([u,v-drop-.25,w])
      if(j%2===1)k.cyl(u,v-drop-.82,w,.045,.45,0xd6481c,wood,6,.57)
    }
  })
  return update
}

function armillary(group:T.Group,k:Kit) {
  const height=3.33,z=-21.1
  k.cyl(0,-6.93,z,4.18,10.49,iron,stone,24,.74)
  k.cyl(0,-1.53,z,3.3,.28,G,bronze,24,1.18)
  for(const side of sides){
    const a=side>0?pi/6:-.86*pi, b=side>0?.86*pi:-pi/6
    k.arch(0,height,z,5.52,.277,.43,iron,bronze,a,b,44)
    k.arch(0,height,z,5.35,.058,.56,brass,bronze,a,b,44)
    k.cyl(side*6.8,-6.68,z,1.23,10.99,jade,stone,12)
    k.cyl(side*6.8,-1.08,z,1.42,.32,G,bronze,12)
    k.beam([side*5.45,height,z],[side*6.8,-1,z],.38,.58,G,bronze)
    k.beam([side*5.45,height,z],[side*6.7,-1,z],.19,.72,I,stone)
    k.beam([side*5.45,height,z],[side*7.58,-1,z],.108,.16,G,bronze)
    k.add(cut,side*5.45,height,z+.22,.35,.72,.29,A,light)
  }
  const core=new T.Mesh(new T.SphereGeometry(1.04,40,24),new T.ShaderMaterial({
    vertexShader:`varying vec3 axis; varying float facing;
      void main(){
        axis=normal;
        vec4 view=modelViewMatrix*vec4(position,1.);
        facing=max(0.,dot(normalMatrix*normal,normalize(-view.xyz)));
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`varying vec3 axis; varying float facing;
      void main(){
        float band=sin(axis.y*32.+sin(5.*axis.x+2.*axis.z)*2.3);
        float field=.5+.33*band+.13*sin(axis.y*61.+axis.z*17.);
        vec3 ice=mix(vec3(.017,.242,.36),vec3(.24,1.27,1.97),field);
        ice+=vec3(.46,1.61,2.38)*(pow(1.-facing,1.66)+.48*pow(facing,12.));
        gl_FragColor=vec4(ice,1.);
      }`,
  }))
  core.position.set(0,height,z)
  core.rotation.z=-.42
  group.add(core)
  circle(16,(a,i)=>k.at(0,height,z,0,()=>{
    k.add(cut,0,1.34,0,.089,i%4?.27:.64,.073,brass,bronze)
  },0,a))
  const rings=[4.83,3.93,2.97].map((r,j)=>{
    const b=new Kit()
    b.band(0,0,0,r,.21,.131,G,bronze,-pi,pi,80)
    for(const s of sides)b.band(0,.102*s,0,r,.04,.177,brass,bronze,-pi,pi,80)
    circle(48,(a,i)=>b.at(0,0,0,a,()=>{
      b.box(0,0,r+.07,i%4?.046:.083,.159,.047,i%4?iron:A,i%4?bronze:light)
      if(i%12===0) {
        const size=i===0?.24:.14
        b.add(cut,0,0,r,size,size*2,size,i%24?amber:A,light)
      }
    }))
    const wheel=b.finish('Meridian '+j,group)
    wheel.position.set(0,height,z)
    return wheel
  })
  return (t:number)=>{
    core.rotation.y=t*.23
    rings.forEach((wheel,i)=>{
      const rate=(i===1?-.15:.117)*t+i*2.13
      wheel.rotation.set(i===0?1.35:.43+i*.36, .42*sin(rate), .62*i+rate, 'ZXY')
    })
  }
}

function crown(group:T.Group,k:Kit) {
  k.cyl(0,-6.41,0,5.72,11.39,iron,stone,24,1.33)
  const step=pi/10
  for(let j=0;j<20;j++){
    if(j===9||j===10)continue
    const angle=(j+.5)*step
    k.at(0,0,0,angle,()=>{
      const y=j%5===2?5.25:3.85
      const radius=18.6
      k.cyl(0,-7,radius,1.51,11.5,jade,stone,12,1.08)
      k.cyl(0,-1.47,radius,1.77,.24,G,bronze,12)
      k.cyl(0,-1.25,radius,1.64,.17,I,stone,12,.86)
      k.column(0,-1.16,radius,y+1.16,1.1)
      k.cyl(0,-.61,radius,.72,.11,G,bronze,12)
      for(const dx of sides)k.beam([.34*dx,1.3,radius],[1.22*dx,-1.17,radius],.105,.19,G,bronze)
      k.cyl(0,y+.09,radius,.68,.18,G,bronze,12)
      k.add(crownCap,0,y+.18,radius,1,1,1,I,stone)
      k.cyl(0,y+1.296,radius,.598,.116,jade,bronze,16,.966)
      k.add(cut,0,y+1.934,radius,.352,.516,.352,G,bronze)
      k.add(cut,0,y+.646,radius-.534,.138,.343,.149,A,light)
      for(const s of sides)pipe(k,[[0,y+1.345,radius],[s*.456,y+1.616,radius],[s*.512,y+1.978,radius],
        [s*.321,y+2.25,radius],[0,y+2.448,radius]],.064,brass,7,3)
      if(j===8) return
      const r=radius*sin(step*.5)
      k.at(0,0,0,step*.5,()=>{
        const z=radius*cos(step*.5)
        k.arch(0,3.25,z,r,.435,.52,I,stone,-pi/2,pi/2,23)
        k.arch(0,3.25,z,r-.25,.096,.55,G,bronze,-pi/2,pi/2,23)
        k.arch(0,3.25,z,r+.26,.07,.61,G,bronze,-pi/2,pi/2,23)
        k.add(cut,0,3.25+r,z,.28,.6,.53,brass,bronze)
        k.beam([0,3.25+r,z],[0,2.05+r,z],.046,.051,G,bronze,true)
        for(const s of sides)pipe(k,[[s*2.298,3.518+r*.52,z],[s*1.718,3.007+r*.62,z],
          [s*.971,2.56+r*.877,z],[s*.44,2.738+r,z],[0,2.939+r,z]],.035,brass,7,3)
        k.add(cut,0,1.95+r,z,.157,.34,.157,A,light)
      })
    })
  }
  return armillary(group,k)
}

function drift(group:T.Group,quay:boolean,glow:P[]) {
  const positions:number[]=glow.flat(), radii=glow.map(()=>2.25)
  if(!quay){
    positions.push(0,3.33,-21.1)
    radii.push(6.1)
  }
  for(let i=0;i<246;i++){
    const a=i*2.39996,r=9.4+7.3*(.5+.5*sin(11.91*i))
    positions.push(r*sin(a),4+4.26*cos(1.712*i),r*cos(a))
    radii.push(0)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('radius',new T.Float32BufferAttribute(radii,1))
  const clock={value:0},scale={value:720}
  const m=new T.ShaderMaterial({
    uniforms:{elapsed:clock,scale,daylight:day,tint:{value:new T.Color(quay?amber:A)}},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float elapsed,scale,daylight; attribute float radius; varying float power,halo;
      void main(){
        vec3 p=position;
        float phase=p.z*.67+elapsed*.83;
        halo=step(.1,radius);
        p.xy+=(1.-halo)*vec2(.42*cos(elapsed*.64+p.y),sin(phase)*.62);
        vec4 view=modelViewMatrix*vec4(p,1.);
        power=.53+.47*cos(phase*1.9);
        power=mix(power,.44*(1.-.62*daylight)*smoothstep(1.,3.,-view.z),halo);
        gl_PointSize=clamp((radius+.084)*scale/max(1.,-view.z),1.,256.);
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`uniform vec3 tint; varying float power,halo;
      void main(){
        float dist=length(gl_PointCoord-.5);
        float intensity=mix(1.-smoothstep(.09,.5,dist),exp(-dist*12.),halo);
        gl_FragColor=vec4(1.93*tint,power*intensity);
      }`,
  })
  const points=new T.Points(g,m)
  const viewport=new T.Vector4()
  points.onBeforeRender=(renderer,_,camera)=>{
    scale.value=renderer.getCurrentViewport(viewport).w*camera.projectionMatrix.elements[5]!*.5
  }
  group.add(points)
  return (t:number)=>{clock.value=t}
}

function build(stage:number) {
  const chapter=chapters[stage]!
  const group=new T.Group()
  group.name=chapter.name
  group.position.set(chapter.x,0,chapter.z)
  const k=new Kit(), pier=stage===1
  const contact=buildDeck(group,pier)
  bastion(k,pier)
  const glow=beacons.map<P>(p=>[p.x,p.y,p.z])
  const animate=pier?quay(group,k,glow):crown(group,k)
  const particles=drift(group,pier,glow)
  // WHY: The offshore props have no charts in the town bake, even on long beams.
  for(const bin of k.bins.values()){
    bin.uv.fill(-1)
    for(let i=0;i<bin.rgb.length;i++)bin.rgb[i]=Math.max(0,bin.rgb[i]!)
  }
  k.finish(chapter.id,group)
  scene.add(group)
  return {group,contact,animate,particles}
}

export function createOffshore() {
  const arenas=new Map<number,ReturnType<typeof build>>()
  return (stage:number,t:number,reduced:boolean,actors:readonly T.Object3D[] = [])=>{
    if((stage===1||stage===2)&&!arenas.has(stage)) arenas.set(stage,build(stage))
    for(const [id,arena] of arenas){
      arena.group.visible=id===stage
      if(!arena.group.visible)continue
      arena.contact(actors)
      arena.animate(reduced?0:t)
      arena.particles(reduced?0:t)
    }
  }
}
