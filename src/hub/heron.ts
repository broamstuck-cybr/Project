import { T, Kit, stone } from './kit.ts'

type Section = [x:number,y:number,z:number,halfWidth:number,depth?:number]
const pearl=0xece9d3, mist=0xbdcbd1, slate=0x608095, ink=0x1f3344, gold=0xeab35e
const hide=0x854732, flap=0xb0653a, coral=0xaf4840

function plumage(){
  const k=new Kit()
  const sweep=(tint:number, rings:Section[], count=10)=>{
    const path=rings.map(([x,y,z])=>new T.Vector3(x,y,z))
    const p:number[]=[],rgb:number[]=[],ix:number[]=[]
    const x=new T.Vector3(1,0,0),y=new T.Vector3(),axis=new T.Vector3(),point=new T.Vector3()
    for(let i=0;i<rings.length;i++){
      const ring=rings[i]!, width=ring[3],depth=ring[4]??width
      axis.subVectors(path[Math.min(i+1,path.length-1)]!,path[Math.max(i-1,0)]!).normalize()
      if(Math.abs(axis.dot(x))>.98)x.set(0,1,0)
      y.crossVectors(axis,x).normalize()
      x.crossVectors(y,axis).normalize()
      for(let j=0;j<count;j++){
        const a=2*Math.PI*j/count
        point.copy(path[i]!).addScaledVector(x,width*Math.cos(a)).addScaledVector(y,depth*Math.sin(a))
        p.push(point.x,point.y,point.z)
        const v=.8+.15*Math.sin(a)+.05*Math.cos(a*4)
        rgb.push(v,v,v)
        if(i){
          const b=count*i+j,e=count*i+(j+1)%count
          ix.push(b-count,e-count,e, b-count,e,b)
        }
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    g.setIndex(ix)
    g.computeVertexNormals()
    k.add(g,0,0,0,1,1,1,tint,stone,undefined,true)
  }
  sweep(mist,[[0,.83,-.47,.004],[0,.806,-.27,.116,.082],[0,.773,-.12,.149,.167],
    [0,.76,.068,.152,.18],[0,.799,.176,.119,.14],[0,.842,.226,.062],[0,.863,.226,.008]],18)
  const neck=new T.CatmullRomCurve3([
    new T.Vector3(.65,.075,.084),new T.Vector3(.731,.171,.12),new T.Vector3(.84,.202,.1),
    new T.Vector3(.907,.178,.08),new T.Vector3(.994,.093,.061),new T.Vector3(1.09,.053,.053),
    new T.Vector3(1.171,.066,.051),new T.Vector3(1.229,.134,.056),new T.Vector3(1.278,.22,.068),
  ])
  sweep(pearl,neck.getPoints(24).map(v=>[0,v.x,v.y,v.z]),16)
  sweep(pearl,[[0,1.286,.147,.02],[0,1.299,.178,.052],[0,1.303,.209,.067],
    [0,1.306,.24,.074],[0,1.307,.267,.075],[0,1.304,.309,.064],[0,1.3,.346,.036],[0,1.3,.36,.014]],16)
  sweep(0xf8ad4d,[[0,1.304,.317,.042,.032],[0,1.308,.377,.032,.021],[0,1.289,.542,.014,.014],[0,1.276,.626,.001]],12)
  sweep(ink,[[0,1.29,.33,.042,.007],[0,1.296,.403,.031,.005],[0,1.276,.626,.001]],8)
  for(const s of [-1,1]) {
    sweep(ink,[[s*.056,1.315,.329,.005],[s*.072,1.319,.271,.009,.017],[s*.056,1.34,.196,.019,.018],
      [s*.043,1.357,.105,.014],[s*.041,1.361,.022,.011],[s*.076,1.32,-.124,.002]])
    k.ball(s*.076,1.32,.277,.011,.018,.018,0xffcf61)
    k.ball(s*.083,1.32,.279,.008,.011,.011,0x08101a)
    k.ball(s*.091,1.327,.282,.003,.003,.003,0xfffaf1)
    for(let i=0;i<6;i++){
      const y=.71+.039*i
      const reach=.43+.156*Math.sin(i*.47)
      sweep(i<2?ink:slate,[[s*.072,y,.091,.035],[s*.125,y,-.118,.044,.065],
        [s*.099,y-.041,-.28,.04,.04],[s*.08,y-.05,-reach+.082,.022,.031],
        [s*.059,y-.058,-reach+.019,.011,.019],[s*.045,y-.075,-reach,.002]],8)
    }
    for(let i=0;i<8;i++){
      const y=.692+.032*i,z=.057-.035*Math.cos(i*.55)
      const reach=.195+.142*Math.sin(.36*i)
      sweep(i%2?0x94aaba:0xb1c5ca,[[s*.123,y+.046,z+.092,.009],[s*.158,y+.017,z,.031,.04],
        [s*.164,y,z-.122,.026,.04],[s*.151,y-.035,z-reach*.76,.016,.028],
        [s*.128,y-.068,z-reach,.009,.021],[s*.112,y-.081,z-reach-.027,.001]],8)
    }
    for(let i=0;i<4;i++){
      const x=s*(.013+.023*i),z=.316-.012*i
      sweep(i%2?pearl:mist,[[x,.866,.25,.015],[x,.812,z-.017,.021,.015],
        [x,.751,z,.018,.012],[x,.69+i*.012,z,.011],[x,.614+.025*i,z-.031,.001]],8)
    }
    const x=.066*s
    sweep(0x6a6850,[[x,.695,.026,.027],[x,.36,-.093,.014],[x,.338,-.096,.019],
      [x,.306,-.085,.013],[x,.055,.006,.009],[x,.026,.012,.014]],8)
    sweep(gold,[[x,.218,-.059,.016],[x,.201,-.054,.015],[x,.189,-.05,.014]],8)
    for(const toe of [-1,0,1,2]){
      const tip=x+(toe===2?0:.048*toe),reach=toe===2 ? -.058 : toe ? .108 : .148
      sweep(0x97774d,[[x,.027,.013,.013],[(x+tip)*.5,.012,.5*reach,.009],[tip,.009,reach,.002]],6)
    }
    sweep(hide,[[s*.035,.958,-.05,.022],[s*.152,.912,.03,.017],[s*.166,.813,.111,.018],
      [s*.146,.706,.108,.017],[s*.062,.596,.024,.014],[0,.585,.017,.013]],8)
    k.ball(s*.155,.87,.088,.023,.026,.024,gold)
    k.at(.152*s,.865,-.114,.06*s,()=>{
      k.box(0,0,0,.105,.176,.249,hide)
      k.box(s*.027,.034,0,.074,.122,.253,flap)
      k.at(.059*s,.016,0,0,()=>{
        k.box(s*.008,.005,0,.008,.096,.174,0xffdfae)
        for(const side of [-1,1])k.beam([s*.014,.054,.086*side],[s*.014,-.003,0],.005,.005,hide,stone,true)
        k.ball(s*.017,-.005,0,.008,.018,.018,0xbf3030)
      },.084*s)
      for(const z of [-.107,.107]){
        k.box(.061*s,.006,z,.015,.167,.018,0x633b2b)
        k.ball(.069*s,.034,z,.007,.01,.01,gold)
      }
    },.072,-.24*s)
  }
  sweep(coral,[[0,.894,.187,.087],[0,.922,.161,.089],[0,.944,.144,.079]],16)
  k.at(0,.954,-.103,Math.PI*.5,()=>{
    sweep(hide,[[0,0,-.173,.004],[0,0,-.149,.05],[0,0,0,.061],[0,0,.149,.05],[0,0,.173,.004]])
    for(const z of [-.082,.082])sweep(gold,[[0,0,z-.008,.056],[0,0,z,.06],[0,0,z+.008,.056]])
  })
  const part=k.bins.get(stone)!
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(part.pos,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(part.norm,3))
  g.setAttribute('color',new T.Float32BufferAttribute(part.rgb,3))
  g.setIndex(part.ix)
  return g
}

// WHY: The depth pass needs the same foot plant and neck motion as the visible bird.
const pose=(shader:string)=>'attribute vec4 stride; attribute vec2 sway;\n'+shader.replace('#include <begin_vertex>',
  `#include <begin_vertex>
  float root=smoothstep(.04,.62,position.y);
  vec2 phase=position.x>0.?stride.xy:stride.zw;
  float ankle=1.-smoothstep(.03,.35,position.y);
  float leg=1.-smoothstep(.06,.59,position.y);
  transformed.z+=leg*phase.x-(leg-ankle)*phase.y*.96;
  transformed.y+=leg*phase.y+root*sway.x;
  float neck=smoothstep(.94,1.27,position.y);
  transformed.z+=neck*sway.y;
  transformed.y-=neck*1.5*sway.y*(position.z-.24);`)

export function courierFlock(count:number,connect:(m:T.MeshStandardMaterial,k:number)=>void){
  const g=plumage()
  const stride=new T.InstancedBufferAttribute(new Float32Array(count*4),4)
  const sway=new T.InstancedBufferAttribute(new Float32Array(count*2),2)
  g.setAttribute('stride',stride)
  g.setAttribute('sway',sway)
  const plumageMat=new T.MeshStandardMaterial({vertexColors:true, roughness:.68})
  connect(plumageMat,-1)
  const globalLight=plumageMat.onBeforeCompile
  plumageMat.customProgramCacheKey=()=> 'courier'
  plumageMat.onBeforeCompile=(shader,r)=>{
    globalLight(shader,r)
    shader.vertexShader='varying vec3 vane;\n'+pose(shader.vertexShader)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vane=position;')
    shader.fragmentShader='varying vec3 vane;\n'+shader.fragmentShader
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      float trim=smoothstep(.48,.68,diffuseColor.r)*smoothstep(.21,.33,diffuseColor.g-diffuseColor.b)*(1.-step(.3,vane.z));
      float flight=1.-smoothstep(-.36,-.238,vane.z);
      float comb=abs(fract((vane.y-.19*vane.z)*25.)-.5);
      float pitch=(vane.z+.52*vane.y-.032*comb)*87.;
      float ripple=sin(pitch*6.28318)*(1.-smoothstep(.14,.58,fwidth(pitch)));
      diffuseColor.rgb*=1.+flight*(.135*ripple-.24*comb);
      metalnessFactor=mix(.0,.86,trim);
      roughnessFactor=mix(.61,.23,trim);`)
  }
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
  depth.onBeforeCompile=shader=>{shader.vertexShader=pose(shader.vertexShader)}
  const flock=new T.InstancedMesh(g,plumageMat,count)
  flock.customDepthMaterial=depth
  flock.castShadow=flock.receiveShadow=true
  flock.boundingSphere=new T.Sphere(new T.Vector3(0,.72,0),12.94)
  flock.name='Harbor post'
  flock.setColorAt(0,new T.Color())
  return {flock,stride,sway}
}
