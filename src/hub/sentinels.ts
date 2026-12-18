import { pipe, turn } from './ironwork.ts'
import { relief } from './tracery.ts'
import { T, Kit, bronze, light, pi, tau, sin, cos, type P } from './kit.ts'

const pearl = new T.SphereGeometry(1,10,8)
const cuirass = turn([[.18,.88],[.172,.99],[.211,1.074],[.268,1.173],[.322,1.291],[.325,1.337],
  [.284,1.383],[.241,1.411],[.183,1.432],[.149,1.454]],20)
const gorget = turn([[.147,1.371],[.241,1.403],[.266,1.465],[.254,1.493],[.166,1.476],[.061,1.492]],16)
const pauldron = turn([[.202,-.076],[.223,-.049],[.212,.021],[.154,.107],[.104,.132],[.029,.147],[0,.148]],14)
const helm = turn([[.087,1.431],[.153,1.517],[.203,1.599],[.21,1.757],[.195,1.833],[.158,1.882],[.099,1.926],[0,1.935]],18)
const cowl = turn([[.222,1.617],[.246,1.783],[.192,1.886],[.103,1.96],[.035,2.014],[0,2.056]],20,-2.17,4.34).rotateY(pi)
const skirt = (hem:number) => {
  const fabric=turn([[.356,hem],[.342,hem+.035],[.312,.712],[.217,.862],[.188,.946]],48)
  const p=fabric.getAttribute('position')
  for(let j=0;j<p.count;j++){
    const x=p.getX(j),y=p.getY(j),z=p.getZ(j)
    const fold=Math.cos(Math.atan2(z,x)*12)*(1.-y)
    p.setXYZ(j,x*(1+.137*fold),y-.032*fold,z*(1+.137*fold))
  }
  fabric.computeVertexNormals()
  return fabric
}
const robe=skirt(.09), mail=skirt(.583)
const guard=turn([[.071,0],[.088,.117],[.091,.272],[.115,.319],[.098,.348],[.065,.371]],12)
const bossEye=new T.TorusGeometry(.201,.016,6,24)
function armour() {
  const material = new T.MeshStandardMaterial({ vertexColors: true, metalness: .38, roughness: .44 })
  const stride = new T.Vector2()
  material.userData.stride = stride
  material.onBeforeCompile = shader => {
    shader.uniforms.stride = { value:stride }
    shader.vertexShader = 'uniform vec2 stride; varying vec3 platePosition;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      platePosition=position;
      float influence = (1.-smoothstep(.02,.59,position.y))*(1.-smoothstep(.31,.41,abs(position.x)));
      transformed.y += influence * max(0., stride.y * sign(position.x));
      transformed.z += influence * stride.x * sign(position.x);
    `)
    shader.fragmentShader = 'varying vec3 platePosition;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>', `
      #include <roughnessmap_fragment>
      vec3 chip = fract(floor(platePosition*181.)*.1031);
      chip+=dot(chip,chip.yxz+33.33);
      float wear=fract((chip.x+chip.y)*chip.z);
      float hairline=smoothstep(.71,.97,wear)*(1.-smoothstep(.003,.014,length(fwidth(platePosition))));
      diffuseColor.rgb*=1.-.19*hairline;
      roughnessFactor=.326+.178*hairline+.083*sin(platePosition.y*103.);
    `).replace('#include <opaque_fragment>', `
    float rim = pow(1.-clamp(dot(normal, normalize(vViewPosition)),0.,1.), 2.4);
    vec3 lamp = mix(vec3(.28,.34,.51),vec3(.66,.52,.38),smoothstep(-.55,.83,normal.y));
    outgoingLight += diffuseColor.rgb * lamp * (.63 + .95*rim);
    outgoingLight += vec3(.12,.2,.33) * rim * .53;
    #include <opaque_fragment>
    `)
  }
  return material
}

function suit(astral: boolean, ritual: boolean, boss: boolean) {
  const k = new Kit()
  const edge = astral ? 0xb6ddf8 : 0xe5ad64
  const plate = astral ? 0x416389 : 0x8a503e
  const coat = astral ? 0x143763 : 0x6a2333
  const dark = 0x192334
  const glow = astral ? 0x79ecf5 : 0xff8747
  const gem = (x: number, y: number, z: number, r: number, h: number) => {
    k.add(pearl,x,y,z,r,h,r*.61,edge,bronze)
    k.add(pearl,x,y,z+r*.36,r*.69,h*.76,r*.442,glow,light)
  }
  k.add(cuirass,0,0,0,1,1,.879,plate,bronze)
  k.add(gorget,0,0,0,1,1,1,coat,bronze)
  k.band(0,1.463,0,.253,.025,.038,edge,bronze,-pi,pi,16)
  k.cyl(0,.904,0,.22,.119,dark,bronze,14)
  for (const y of [.843,.962])k.cyl(0,y,0,.228,.018,edge,bronze,14)
  k.add(ritual?robe:mail,0,0,0,1,1,.886,coat,bronze)
  const hem=ritual?.143:.615
  k.cyl(0,hem,0,.354,.034,edge,bronze,18,.971)
  gem(0,1.231,.245,.094,.114)
  gem(0,.901,.229,.066,.061)
  k.add(helm,0,0,0,1,1,.926,dark,bronze)
  k.add(cowl,0,0,-.033,1,1,1,ritual?coat:plate,bronze)
  if(!ritual){
    k.band(0,1.825,0,.213,.051,.051,edge,bronze,-pi,pi,16)
    k.add(pauldron,0,1.878,0,1,1,.987,plate,bronze)
  }
  gem(0,1.839,.218,.039,boss?.116:.072)
  for(const side of [-1,1]){
    const point=(x:number,y:number,z:number):P=>[x*side,y,z]
    const etch = relief(k,.208,side)
    etch([[.023,1.719,.011],[.088,1.735,.024],[.157,1.777,.007]],glow,light,.014)
    etch([[.004,1.762,.018],[.079,1.776,.029],[.167,1.823,.026],[.207,1.832,.007]],edge,bronze,.019,.01)
    etch([[.173,1.788,.016],[.154,1.619,.042],[.034,1.501,.013]],plate,bronze,.038,-.034)
    etch([[.008,1.69,.012],[.064,1.61,.034],[.014,1.508,.004]],plate,bronze,.023,-.017)
    if(!ritual&&astral){
      const plume=relief(k,-.037,side)
      plume([[.127,1.729,.052],[.191,1.852,.077],[.208,2.052,.039],[.128,2.224,.006]],edge,bronze,.034)
      plume([[.168,1.623,.047],[.317,1.807,.036],[.328,1.958,.004]],plate,bronze,.026)
    }else if(!ritual){
      const horn=relief(k,.028,side)
      horn([[.173,1.789,.07],[.298,1.899,.041],[.363,1.985,.031],[.395,2.101,.004]],edge,bronze,.058)
      horn([[.217,1.769,.023],[.329,1.832,.039],[.405,1.92,.006]],plate,bronze,.029)
    }else{
      pipe(k,[point(.014,2.011,.03),point(.149,1.906,.109),point(.187,1.755,.146),
        point(.186,1.583,.154),point(.223,1.433,.162)],.018,edge)
    }
    const chain = relief(k,.221,side)
    chain([[.009,1.069,.01],[.104,1.157,.022],[.178,1.264,.028],[.227,1.334,.008]],edge,bronze,.015)
    chain([[.019,1.359,.017],[.174,1.351,.037],[.323,1.399,.018]],edge,bronze,.023,-.048)
    chain([[.043,.858,.018],[.112,.774,.032],[.152,hem,.012]],edge,bronze,.019,.021)
    const mantle=relief(k,-.194,side)
    mantle([[.1,1.405,.107],[.162,1.083,.128],[.231,.728,.153],[.341,.463,.08],[.393,.361,.006]],coat,bronze,.047)
    mantle([[.228,1.341,.015],[.289,1.01,.018],[.384,.695,.012],[.392,.483,.005]],edge,bronze,.009,-.014)
    const elbow=point(.431,1.016,.072)
    k.beam(point(.271,1.316,0),elbow,.151,.166,dark,bronze,true)
    k.add(pearl,...elbow,.108,.119,.124,dark,bronze)
    const palm=point(.514,ritual ? 1.128 : side<0?.92:1.019,.351)
    const aim=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(...elbow).sub(new T.Vector3(...palm)).normalize())
    k.add(guard,...palm,1,1,1,plate,bronze,aim)
    k.add(pearl,...palm,.092,.1,.094,dark,bronze)
    k.add(pearl,...point(.452,palm[1]+.049,.382),.047,.047,.043,plate,bronze)
    for(let j=0;j<3;j++){
      const x=.307+.038*j,y=1.367-.087*j
      const scale=(boss?1.22:ritual?.788:1)-j*.085
      k.at(...point(x,y,0),0,()=>{
        k.add(pauldron,0,0,0,scale,.782,scale,j===0?plate:dark,bronze)
        k.cyl(0,-.043,0,.225*scale,.026,edge,bronze,14)
      },0,-.364*side)
    }
    gem(side*.358,1.306,boss?.264:.194,.046,.069)
    if(ritual){
      gem(palm[0],palm[1]+.214,palm[2],.076,.106)
      if(side>0){
        k.cyl(.514,.919,.351,.031,1.384,edge,bronze,10)
        k.add(bossEye,.514,1.745,.351,.858,.859,.858,edge,bronze)
        gem(.514,1.745,.351,.085,.105)
      }
    }else{
      k.beam(point(.114,.685,0),point(.179,.367,.023),.151,.175,dark,bronze,true)
      k.add(guard,...point(.179,.057,.038),.948,.966,1,plate,bronze)
      k.add(pearl,...point(.179,.412,.074),.103,.12,.108,plate,bronze)
      k.add(pearl,...point(.179,.071,.112),.113,.099,.194,dark,bronze)
      k.cyl(.179*side,.299,.037,.099,.026,edge,bronze,12)
    }
    if(boss){
      const plumage=relief(k,-.236,side)
      for(let j=0;j<4;j++){
        const r=1.162-.108*j, y=1.967-.199*j
        plumage([[.192,1.194,.063],[.641,y-.289,.116],[r-.134,y-.114,.084],[r,y,.006]],plate,bronze,.062)
        plumage([[.272,1.216,.017],[.661,y-.298,.019],[r-.013,y-.033,.003]],edge,bronze,.016,.063)
      }
    }
  }
  if(!ritual){
    k.at(.515,1.018,.481,-.42,()=>{
      k.add(pearl,0,0,0,.291,.358,.077,plate,bronze)
      k.add(bossEye,0,0,.02,1.37,1.69,1,edge,bronze)
      if(astral){
        for(let i=0;i<8;i++)k.at(0,0,.084,0,()=>{
          relief(k,0)([[0,.037,.028],[.029,.149,.031],[0,i%2===0?.281:.185,.003]],edge,bronze,.009)
        },0,pi*i/4)
        gem(0,0,.091,.071,.073)
      }else{
        gem(0,0,.085,.073,.12)
        for(const s of [-1,1]){
          relief(k,.074,s)([[.024,-.248,.005],[.146,-.032,.036],[.174,.126,.021],[.011,.241,.005]],edge,bronze,.018)
          for(const v of [-.123,.0,.123])k.add(pearl,s*(.244-.261*Math.abs(v)),v,.048,.014,.014,.014,edge,bronze)
        }
      }
    })
    k.at(-.511,.913,.348,0,()=>{
      k.cyl(0,0,0,.031,.412,dark,bronze,10)
      k.add(pearl,0,-.208,0,.058,.053,.061,edge,bronze)
      relief(k,0)([[-.213,.263,.007],[-.107,.192,.035],[0,.173,.042],[.174,.251,.009]],edge,bronze,.039)
      if(astral){
        relief(k,0)([[0,.183,.014],[0,.578,.064],[0,1.249,.003]],edge,bronze,.028)
        relief(k,.027)([[0,.354,.004],[0,.551,.014],[0,1.009,.003]],plate,bronze,.006)
      }else{
        relief(k,0)([[0,.174,.054],[.029,.521,.061],[.019,.923,.046],[-.047,1.118,.004]],edge,bronze,.023)
        relief(k,.024)([[0,.241,.006],[.027,.639,.014],[-.026,1.045,.002]],glow,light,.007)
      }
    },.916,.376)
  }
  return k.finish('sentinel', new T.Group())
}

function crest(astral: boolean) {
  const k = new Kit()
  const glow = astral ? 0x8ae8ff : 0xff9b3d
  const count = astral ? 8 : 6
  k.arch(0, 0, 0, .63, .055, .08, 0xffcb78, bronze, -pi, pi, 36)
  k.arch(0, 0, .043, .625, .019, .01, glow, light, -pi, pi, 36)
  for (let i = 0; i < count; i++) {
    const angle = i * tau / count
    k.at(.64 * sin(angle), .64 * cos(angle), 0, 0, () => {
      const length = i % 2 === 0 ? .43 : .22
      relief(k,0)([[0,-.052,.027],[0,.036,.092],[0,length*.442,.051],[0,length,.003]],0xffcb78,bronze,.056)
      k.ball(0, .04, .06, .04, .11, .05, glow, light)
    }, 0, -angle)
  }
  return k.finish('crown', new T.Group())
}

const templates = new Map<string, T.Group>()
export function dressSentinel(foe: T.Group, astral: boolean, caster: boolean, boss: boolean) {
  const key = [astral, caster, boss].join('-')
  let prototype = templates.get(key)
  if (!prototype) {
    prototype = suit(astral, caster, boss)
    if (boss) {
      const halo = crest(astral)
      halo.position.set(0,1.64,-.26)
      prototype.add(halo)
    }
    templates.set(key, prototype)
  }
  if (foe.userData.suit !== key) {
    foe.userData.suit = key
    const copy = prototype.clone()
    const metal = foe.userData.metal ??= armour()
    for (const part of copy.children) if (part instanceof T.Mesh && part.userData.kind === bronze) part.material = metal
    foe.clear()
    foe.add(copy)
  }
  foe.userData.caster = caster
  foe.userData.metal.userData.stride.set(0,0)
}

export function animateSentinel(foe: T.Group, t: number, moving: boolean) {
  const stride = foe.userData.metal.userData.stride as T.Vector2
  if (foe.userData.caster) {
    foe.position.y = .16 + .06 * sin(t * 3)
  } else {
    const phase = t * 9
    const step = moving ? .2 : 0
    stride.set(step * sin(phase), step * .52 * cos(phase))
    foe.rotation.z = .142*stride.x
    foe.position.y = .026 + step * .11 * Math.abs(cos(phase))
  }
}
