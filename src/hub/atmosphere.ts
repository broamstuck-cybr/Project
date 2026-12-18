import { hydrology,waveGLSL } from './tide.ts'
import { roomGLSL,specularGLSL } from './reflection-fields.ts'
import { CoastalAirPass } from './air-pass.ts'
import { lightFields, fieldGLSL, receiveGLSL } from './transport.ts'
import { loadFinishes, finishGLSL } from './finishes.ts'
import { lanternSchedule, type weather } from './climate.ts'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { wetMask, pavingGLSL } from './wet-mask.ts'
import { islands } from './world.ts'
import { shoreDistance, coastBounds, waterline, littoralRocks } from './surf.ts'
import { socketPosition } from './landmarkLayout.ts'
import { coastSampler, cliffPbr } from './coast-pbr.ts'
import coastalLight from './optics/coastal-light.glsl?raw'
import skylight from './optics/skylight.glsl?raw'
import riftLight from './optics/rift.glsl?raw'
import { skyClock, lightPeriods } from './sky-clock.ts'
import {
  T,
  scene,
  ticks,
  materials,
  plan,
  pi,
  cos,
  sin,
  light,
  lights,
  tiles,
  green,
  rand,
} from './kit.ts'
import { Reflector } from 'three/addons/objects/Reflector.js'
import {
  EffectComposer,
  RenderPass,
  EffectPass,
  BloomEffect,
  ToneMappingEffect,
  ToneMappingMode,
  SMAAEffect,
  SMAAPreset,
  Effect,
} from 'postprocessing'
export const activeFar = { value: 550 }
export const clock = { value: 0 },
  day = { value: 0 },
  bounce = { value: 1 },
  rainPools = { value: 1 },
  wind = { value: 1 },
  roomGain = {value:1},
  glint = { value: 1 }
const night = { value: 0 }
const solar = { value: new T.Vector4(0.76, 0.343, -0.91, 0.2) }
const skyTone = { value: new T.Vector2() }
const nocturneOptIn = new URLSearchParams(globalThis.location?.search).get('lightProfile') !== 'stock'
const nocturne = { value: 0 }
const solarBounce={value:new T.Color()}
const probeGain = { value: new T.Vector3(1, 1, 1) }
const lampPower={value:1}, cloudCover={value:.48}
const flash={value:0}, weatherWarmth={value:0}, weatherGlow={value:0}
const periods = { value: new T.Vector4() }
const uniforms = { periods, flash, tm: clock, day, night, wind, solar, skyTone, cloudCover, lampPower, weatherWarmth, weatherGlow }
const noise = `float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float clouds(vec2 p){return noise(p)*.5+noise(p*2.34)*.26+noise(p*5.24)*.14+noise(p*11.1)*.065+noise(p*21.)*.035;}
`
function surface(
  g: T.BufferGeometry,
  frag: string,
  x: number,
  y: number,
  z: number,
  vert = '',
  side: T.Side = T.FrontSide,
) {
  const m = new T.ShaderMaterial({
    uniforms,
    side,
    vertexShader: `varying vec3 wp; varying vec2 coord;uniform float tm;void main(){
 vec3 p=position;coord=uv;${vert}wp=(modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
    fragmentShader: `varying vec3 wp; varying vec2 coord; uniform float tm,day,night,cloudCover,flash,weatherWarmth,weatherGlow; uniform vec4 solar,periods; uniform vec2 skyTone; uniform sampler2D shore;${noise}
${coastalLight}
void main(){${frag}
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
  })
  const o = new T.Mesh(g, m)
  o.position.set(x, y, z)
  scene.add(o)
  return o
}
// Same world extent and identical near-water shader. Spend vertices around
// shore rather than every 3.5 m in the distant open ocean.
function seaGrid() {
  const grid=new T.PlaneGeometry(590,590,72,72)
  const pos=grid.getAttribute('position')
  const waveGrid=(v: number) => {
    const w=Math.abs(v)/295
    return Math.sign(v)*(w <= .75 ? w*93.3333333 : 70+225*((w-.75)/.25)**1.5)
  }
  for(let i=0;i<pos.count;i++)pos.setXY(i,waveGrid(pos.getX(i)),waveGrid(pos.getY(i)))
  grid.computeBoundingSphere()
  return grid
}
export function atmosphere() {
  const sky = surface(
    new T.SphereGeometry(390, 46, 24),
    skylight,
    0,
    0,
    0,
    '',
    T.BackSide,
  )
  sky.material.depthWrite = false
  sky.renderOrder = 20
  sky.frustumCulled = false
  ticks.push(() => {
    sky.scale.setScalar(Math.min(1, (activeFar.value - 0.5) / 390))
  })
  littoralRocks(islands)
  const sea = surface(
    seaGrid(),
    `
 vec2 p=wp.xz; vec3 V=normalize(cameraPosition-wp);
 float a=dot(p,vec2(.31,.42))-tm*1.34;
 float b=dot(p,vec2(.73,-.29))-tm*1.81;
 float q=dot(p,vec2(-.24,1.62))-tm*2.44+.52*sin(a);
 float rough=noise(p*vec2(.57,.72)+vec2(tm*.048,-tm*.073))+.27*sin(q);
 float ripple=sin(dot(p,vec2(3.48,-1.37))+sin(b)*1.28+3.14*rough-tm*3.67);
 float swirl=sin(dot(p,vec2(-2.44,3.91))+cos(a)*1.61+4.2*rough-tm*2.27);
 vec2 slope=cos(a+rough)*vec2(.041,.056)+cos(b+rough*1.72)*vec2(.062,-.024)+
   cos(q)*vec2(-.029,.073)+vec2(ripple,swirl)*.047;
 vec3 N=normalize(vec3(-slope.x,1.,-slope.y));
 float ndv=max(0.,dot(V,N));
 vec3 R=reflect(-V,N);
 vec3 key=normalize(vec3(mix(solar.x,solar.z,night),mix(solar.y,solar.w,night),-1.));
 float reflectedSky=smoothstep(.0,.47,R.y);
 vec3 horizon=mix(vec3(.64,.36,.38),vec3(.68,.81,.94),day);
 horizon=mix(horizon,vec3(.048,.075,.136),night);
 vec3 skyTint=mix(horizon,mix(vec3(.084,.138,.268),vec3(.14,.34,.57),day),reflectedSky);
 vec3 depth=mix(vec3(.012,.073,.105),vec3(.026,.156,.19),day*.7);
 depth*=mix(vec3(1.),vec3(.37,.53,.75),night);
 float coast=texture2D(shore,p/${coastBounds.toFixed(1)}+.5).r;
 coast=mix(coast,18.,smoothstep(60.,71.,max(abs(p.x),abs(p.y))));
 float shelf=exp(-coast*.33);
 depth+=shelf*vec3(.012,.031,.026)*(1.-night*.75);
 float f=.024+.976*pow(1.-ndv,5.);
 float spec=pow(max(0.,dot(R,key)),92.)+.31*pow(max(0.,dot(R,key)),14.);
 spec+=3.8*pow(max(0.,dot(R,key)),930.)*(.27+.73*noise(p*3.4+tm*.19));
 vec3 tint=mix(vec3(1.13,.54,.32),vec3(.31,.47,.82),night);
 vec3 color=mix(depth,skyTint,f)+tint*spec*.48;
 // Wave fronts break against the *cut* of the 3D coast, including small skerries.
 float lace=clouds(p*1.62+vec2(.15,-.18)*tm+vec2(ripple,swirl)*.095);
 float surge=.38*sin(a+.35*b)+.23*sin(b+q)+.14*sin(tm*.83+p.x);
 float reach=max(0.,coast-.7*surge+.66*(lace-.5));
 float footprint=max(.04,fwidth(reach)*.55);
 float crest=abs(reach-(1.12+surge+.37*rough));
 float rimFoam=1.-smoothstep(.058,.25+footprint,crest);
 float foam=exp(-reach*1.83)*(.57+.5*lace)+rimFoam*smoothstep(.32,.65,lace);
 foam+=exp(-reach*.79)*smoothstep(.50,.68,lace+.11*swirl)*.73;
 foam=clamp(foam,0.,1.);
 float sunCrest=waterGlint(N,V,key,.53,238.);
 float spindrift=noise(p*vec2(1.73,2.32)+vec2(.35,-.24)*tm);
 float under=coastalShadow(dot(N,key),.46+.19*rough,.77,.44);
 float rim=smoothstep(.21,.92,rough)*(.2+.8*spindrift);
 color+=tint*sunCrest*(.17+.75*spindrift)*(1.-.61*night);
 color+=vec3(.006,.072,.087)*under*rim*(1.-night);
 color+=foam*vec3(.46,.62,.64)*(1.-night*.72)*(.52+.64*spindrift);
 float dist=length(cameraPosition-wp);
 color=mix(color,depth, .22*(1.-smoothstep(24.,96.,dist)));
 float shallows=exp(-max(0.,coast)*.28);
 float ghost=noise(p*.19+vec2(.06*tm,0.));
 color+=vec3(.009,.212,.171)*shallows*ghost*(.23+.77*day);
 float curling=pow(.5+.5*cos(coast*3.3+tm*1.8+ghost*6.),5.);
 color+=vec3(.19,.35,.34)*curling*shallows*smoothstep(.32,.68,rough)*(.33+.65*day);
 // Shoreline shelf and submerged rock shadow interrupt the repeated breakers.
 float shoal=noise(p*.58+2.4*ghost);
 float aerated=smoothstep(.52,.88,spindrift+.23*shoal)*shallows;
 color*=1.-.44*exp(-coast*.81)*(.76+.35*shoal)*(1.-foam);
 color+=vec3(.112,.255,.278)*aerated*under*(1.-night);
 float haze=1.-exp(-dist*.0055);
 color=mix(color,horizon,haze*.56);
 gl_FragColor=vec4(color,1.);`,
    0, waterline, 0,
    'p.z+=sin(p.x*.14+p.y*.28+tm*1.13)*.19+sin(p.y*.37-p.x*.09+tm*1.38)*.092;',
  )
  sea.rotation.x = -pi / 2
  sea.renderOrder = 18
  sea.material.uniforms = { ...uniforms, shore: { value: shoreDistance(scene) } }
  const core = surface(
    new T.RingGeometry(0, 4.12, 112, 36),
    riftLight,
    ...socketPosition('rift','Vortex'),
    `float r=length(p.xy)/4.12;
     float hollow=1.-smoothstep(.0,1.,r);
     p.z-=hollow*(1.38+.06*sin(10.*r-tm*1.17));`,
    T.DoubleSide,
  )
  core.name = 'vortex'
  // Thin elliptical jets have a wet return on the back and a real side silhouette.
  // Advance water by its free-fall time rather than scrolling a uniform UV strip.
  for (const s of [-1, 1]) {
    const [x,y,z]=socketPosition('rift',s < 0 ? 'WaterfallL' : 'WaterfallR')
    // Source at z=-23.45, y=4.96. Both lips begin inside the measured rock
    // bed. The lower end remains submerged below y=.255 in the catching pool.
    const chute=surface(
      new T.CylinderGeometry(1,1,4.77,80,64,true),
      `float h=clamp(coord.y,0.,1.);
 float drop=sqrt(1.69+93.59*(1.-h));
 float age=(drop-1.3)/9.81-tm;
 float u=wp.x+.017*sin(wp.x*21.+age*13.);
 float ribbon=noise(vec2(u*5.4,age*3.2));
 float film=noise(vec2(u*23.,age*9.+ribbon));
 float strand=noise(vec2(97.*u+film*1.3,age*21.));
 float impact=pow(1.-h,6.);
 float spray=.86*impact+.41*pow(h,10.)+.44*ribbon+.29*film+.18*strand;
 float foam=smoothstep(.515,.902,spray);
 vec3 water=mix(vec3(.008,.083,.123),vec3(.14,.43,.51),.28*film+.52*ribbon+.2*strand);
 vec3 V=normalize(cameraPosition-wp);
 vec3 N=normalize(cross(dFdx(wp),dFdy(wp)));
 float sheen=pow(1.-abs(dot(N,V)),3.);
 vec3 sky=mix(vec3(.12,.27,.61),vec3(.57,.83,.98),day);
 vec3 mist=mix(vec3(.27,.57,.79),vec3(.84,.94,.98),.7*day+.25*strand);
 vec3 key=normalize(vec3(mix(solar.xy,solar.zw,night),-1.));
 vec3 jet=normalize(N+vec3((strand-.5)*.45,(film-.5)*.51,(ribbon-.5)*.22));
 float edge=coastalShadow(dot(jet,key),.31+.41*film,.69,.38);
 float fleck=waterGlint(jet,V,key,.47,92.);
 water*=mix(vec3(.49,.62,.85),vec3(1.,1.09,1.05),edge);
 vec3 c=mix(water,mist,foam)+.41*sheen*sky+vec3(.18,.32,.36)*pow(film,9.);
 c+=vec3(.74,.79,.85)*(.44*fleck+.22*edge*strand*strand)*(.42+.58*film);
 gl_FragColor=vec4(c*(.79+.39*day-.35*night),1.);`,x,y-.255,z,
      `float h=1.-uv.y;
 float age=(sqrt(1.69+93.59*h)-1.3)/9.81;
 float wave=sin(position.x*23.+tm*2.8-age*19.);
 p.x*=1.29-.15*sin(h*3.14)+.073*wave+.17*pow(h,6.);
 p.z*=.165+.063*wave+.31*pow(h,8.);
 p.z+=-3.58*exp(-age*4.9)+.045*sin(41.*position.x+tm)+.19*h;`,
      T.DoubleSide,
    )
    chute.geometry.boundingSphere=new T.Sphere(new T.Vector3(0,0,-.7),4.3)
    // A low radially displaced surface carries white water into the stone basin.
    const pool=surface(new T.RingGeometry(.008,2.91,96,22),
      `vec2 delta=wp.xz-vec2(${x.toFixed(3)},${(z+.12).toFixed(3)});
 float r=length(delta/vec2(1.86,1.15));
 float tex=noise(wp.xz*9.1+tm*.69);
 float froth=tex+.55*noise(wp.xz*24.-tm);
 float front=r+.14*froth+.035*sin(r*25.-tm*6.);
 float rings=pow(.5+.5*cos(27.*r+3.*tex-tm*6.+2.8*noise(3.*wp.xz+tm*.2)),5.);
 rings*=smoothstep(.17,.82,froth)*(.56+.44*sin(delta.x*5.+tex*4.));
 float bubbles=1.-smoothstep(.38,1.23,front);
 bubbles+=.45*smoothstep(.85,1.28,froth)*exp(-abs(1.-front)*2.5);
 vec3 V=normalize(cameraPosition-wp);
 float graze=pow(1.-clamp(V.y,0.,1.),4.);
 vec3 bed=mix(vec3(.009,.049,.077),vec3(.014,.16,.19),.28+.63*day);
 vec3 sky=mix(vec3(.23,.105,.21),vec3(.41,.64,.84),day);
 vec3 c=mix(bed,sky,.46*graze+.11*froth)+vec3(.18,.32,.34)*rings/(.7+r*r);
 c=mix(c,vec3(.69,.89,.94),min(1.,bubbles*(.49+froth*.52)));
 gl_FragColor=vec4(c*(.78+.43*day-.43*night),1.);`,plan.rift.x+s*7,.263,plan.rift.z+5.38,
      `float r=length((position.xy-vec2(${(s*.2).toFixed(2)},.87))/vec2(1.86,1.15));
 float chop=sin(17.*p.x+tm*5.)*sin(37.*p.y-tm*7.);
 float lift=max(0.,1.-r)*(.163+.098*chop+.046*sin(28.*r-5.*tm));
 p=vec3(p.x,.008*sin(28.*r-5.*tm)+lift,p.y);`,
      T.DoubleSide)
    pool.geometry.boundingSphere=new T.Sphere(new T.Vector3(),3.)
  }
  const comet = new T.Group()
  const burn={value:1}
  for (const sign of [1, -1]) {
    const curve = new T.CatmullRomCurve3([
      new T.Vector3(-33, 53, -103),
      new T.Vector3(4, 79 + sign * 4.9, -114),
      new T.Vector3(41, 99 + sign * 11.8, -133),
      new T.Vector3(87, 111 + sign * 16.8, -155),
    ])
    const layers: T.BufferGeometry[] = []
    for (let j = 0; j < 4; j++) {
      const segments=64, radial=7
      const g = new T.TubeGeometry(curve,segments,.198+j*j*.46,radial,false)
      const pos=g.getAttribute('position')
      const p=new T.Vector3()
      for(let i=0;i<=segments;i++){
        const u=i/segments, centre=curve.getPointAt(u)
        const thickness=(.29+.71*Math.sin(Math.PI*(u*.93+.05)))*(1-.78*u*u)
        for(let k=0;k<=radial;k++){
          const n=i*(radial+1)+k
          p.fromBufferAttribute(pos,n).sub(centre).multiplyScalar(thickness).add(centre)
          pos.setXYZ(n,p.x,p.y,p.z)
        }
      }
      g.setAttribute('tailGain',new T.Float32BufferAttribute(new Float32Array(pos.count).fill([1.48,.57,.165,.052][j]!),1))
      layers.push(g)
    }
    // Additive light is commutative. Draw the exact same four translucent
    // volumes in one batch, instead of charging four calls to every view.
    const tail = new T.Mesh(mergeGeometries(layers)!,new T.ShaderMaterial({
      uniforms: { tint:{value:new T.Color(sign>0 ? 0x22cef8 : 0xc078ff)}, tm:clock, burn },
      transparent:true, depthWrite:false, blending:T.AdditiveBlending,
      vertexShader:`attribute float tailGain; varying vec2 st; varying float gain;
        void main(){st=uv;gain=tailGain;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 st; varying float gain; uniform vec3 tint; uniform float tm,burn;
        void main(){float taper=(1.-smoothstep(.54,1.,st.x))*(.80+.20*sin(38.*st.x-2.7*tm+6.28318*st.y));
        gl_FragColor=vec4(tint,gain*taper*burn);}`,
    }))
    layers.forEach(g=>g.dispose())
    comet.add(tail)
    if(sign>0) {
      const head = new T.Mesh(
        new T.IcosahedronGeometry(.55,2),
        new T.MeshBasicMaterial({color:new T.Color(2.4,5.3,6.2),fog:false}),
      )
      head.position.copy(curve.getPoint(0))
      comet.add(head)
    }
    const sparks = []
    for (let j = 0; j < 300; j++) {
      const u = rand() ** 2 * 0.58,
        v = curve.getPoint(u)
      sparks.push(v.x + (rand() - 0.5) * (1.6 + u * 15), v.y + (rand() - 0.5) * (1.8 + u * 12), v.z + rand())
    }
    const trail = new T.BufferGeometry()
    trail.setAttribute('position', new T.Float32BufferAttribute(sparks, 3))
    comet.add(
      new T.Points(
        trail,
        new T.PointsMaterial({
          color: sign === 1 ? 0xa9fcff : 0xffbcfc,
          size: 0.31,
          depthWrite: false,
          transparent: true,
          opacity: 0.62,
          blending: T.AdditiveBlending,
          fog: false,
        }),
      ),
    )
  }
  scene.add(comet)
  const particles = new T.BufferGeometry(),
    p = new Float32Array(520 * 3)
  for (let i = 0; i < p.length; i += 3) {
    p[i] = rand() * 44 - 22
    p[i + 1] = rand() * 11
    p[i + 2] = rand() * 36 - 20
  }
  particles.setAttribute('position', new T.BufferAttribute(p, 3))
  const petals = new T.Points(particles, new T.PointsMaterial({ color: 0xffc193, size: 0.036 }))
  petals.material.onBeforeCompile = (s) => {
    s.vertexShader=s.vertexShader.replace('#include <logdepthbuf_vertex>',
      'gl_PointSize=min(gl_PointSize,7.);\n #include <logdepthbuf_vertex>')
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `vec2 leaf=gl_PointCoord-.5;
      if(dot(leaf,leaf*vec2(1.,2.4))>.22)discard;
      #include <opaque_fragment>`,
    )
  }
  scene.add(petals)
  // Integrate the radial scattering profile on the near shell of each lantern.
  const halo = new T.InstancedMesh(
    new T.IcosahedronGeometry(1.35, 1),
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `varying vec3 offset; varying vec3 eye;
    void main(){vec4 pos=modelViewMatrix*instanceMatrix*vec4(position,1.);
    eye=-pos.xyz;offset=mat3(modelViewMatrix)*position;
    gl_Position=projectionMatrix*pos;}`,
      fragmentShader: `uniform float day,lampPower; varying vec3 offset;varying vec3 eye;
    void main(){float r=length(cross(normalize(eye),offset));
    float falloff=exp(-4.6*r)*(1.-smoothstep(.42,1.13,r));
    gl_FragColor=vec4(1.23,.57,.17,falloff*lampPower*.73);}`,
    }),
    lights.length,
  )
  lights.forEach(([x, y, z], i) => halo.setMatrixAt(i, new T.Matrix4().makeTranslation(x, y, z)))
  scene.add(halo)
  ticks.push((t) => {
    comet.position.set(1.24 * cos(t * 0.11), .55*sin(t*.16), 0)
    burn.value = Math.min(1.35, (1 - T.MathUtils.smoothstep(day.value,.02,.52)*.82) *
      (1 - .97*T.MathUtils.smoothstep(cloudCover.value,.55,1.18)) * (1 + weatherGlow.value * .65))
    comet.visible = burn.value > .004
    for (const child of comet.children) {
      if (child instanceof T.Points) child.material.opacity = .56 * burn.value
      if (child instanceof T.Mesh && child.material.isMeshBasicMaterial)
        child.scale.setScalar(Math.sqrt(burn.value))
    }
    petals.position.x = 1.9 * sin(t * 0.53)
    petals.position.y = -1.8 + 1.76 * sin(t * 0.36)
  })
  return { petals, comet, sky, sea }
}
let bedSky:T.Texture
const pavingRelief = {value:null as T.Texture|null}
export function mirror(sea: T.Mesh) {
  const g = new T.CircleGeometry(8.25, 96)
  const ocean = new Reflector(g, { textureWidth: 1280, textureHeight: 720, clipBias: 0.001, multisample: 0 })
  ocean.rotation.x = -pi / 2
  ocean.position.y = 0.018
  ocean.renderOrder = -1
  const m = ocean.material as T.ShaderMaterial
  Object.assign(m.uniforms,hydrology,{bedSky:{value:bedSky}})
  m.uniforms.tm = clock
  m.uniforms.glint = glint
  m.uniforms.day=day
  m.uniforms.night=night
  m.uniforms.rainPools=rainPools
  m.uniforms.wind=wind
  const reflection=ocean.getRenderTarget()
  reflection.texture.generateMipmaps=true
  reflection.texture.minFilter=T.LinearMipmapLinearFilter
  m.uniforms.wetMask = {value:wetMask()}
  m.uniforms.relief = pavingRelief
  m.vertexShader = `uniform mat4 textureMatrix; varying vec4 coord; varying vec3 wp;
 void main(){coord=textureMatrix*vec4(position,1.);wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`
  const mirrorFragment = (puddle: boolean) => `uniform sampler2D tDiffuse, wetMask;uniform float tm,glint,day,night,rainPools,wind;varying vec4 coord;varying vec3 wp;${noise}
 ${waveGLSL}
 ${puddle ? 'uniform sampler2D relief;'+pavingGLSL+coastalLight : ''}
 void main(){vec2 p=wp.xz;float r=length(p);
 ${puddle ? `
 if(wp.y<-.07 || r<8.5 || r>24.1)discard;
 float pool=waterField(p);
 if(pool<.18)discard;
 vec2 tex=vec2(p.x,-p.y)*.46;
 vec4 stone=texture2D(relief,tex);
 vec4 micro=texture2D(relief,mat2(.8,.6,-.6,.8)*tex*5.3);
 float variation;
 vec2 bevel;
 vec2 seam=joints(p,micro.a,variation,bevel);
 float film=smoothstep(.31,.55,pool+.16*(stone.a-.5)+.074*(micro.a-.5));
 float edge=smoothstep(.464,.611,pool+.078*(stone.a-.5)+.051*(variation-.5));
 if(film<.002)discard;
 ` : ''}
 vec3 V=normalize(cameraPosition-wp);
 float t=tm*wind;
 float fade=1.-smoothstep(8.,26.,length(cameraPosition-wp));
 vec2 flow=vec2(.076,-.05)*t;
 float swell=noise(p*1.08+flow);
 float wave=dot(p,vec2(2.3,5.8))+.9*t+5.*swell;
 float crossWave=dot(p,vec2(-8.1,2.5))-.72*t+3.*swell;
 vec2 slope=vec2(cos(wave)+.37*cos(crossWave),sin(crossWave)+.48*sin(wave));
 slope+=.45*vec2(noise(p*21.-flow),noise(p.yx*27.+flow))-.225;
 ${puddle ? `
 vec2 tooth=(stone.xy-.502)*2.+(micro.xy-.502)*.51;
 slope=mix(tooth*2.86+bevel*.48,slope*.15,edge);
 float dampRough=clamp((1.-edge)*(.56+.44*stone.b),0.,1.);
 ` : ''}
 float strength=${puddle ? '.019' : '.010'};
 vec3 ripple=fade>.01&&rainPools>.01?drops(p,tm)*fade:vec3(0.);
 slope+=ripple.xy*6.;
 vec3 N=normalize(vec3(strength*slope.x,1.,strength*slope.y));
 vec2 uv=coord.xy/coord.w+vec2(slope.x,slope.y*1.73)*strength*(.072+.071*fade);
 ${puddle ? `
 vec2 reliefShift=(tooth*.0036*(1.-.68*edge)+bevel*.0058*(1.-.38*edge))*fade;
 uv=clamp(uv+reliefShift,.002,.998);
 ` : ''}
 float fresnel=.022+.978*pow(1.-max(0.,dot(V,N)),5.);
 float lod=${puddle ? '.08+.22*swell+dampRough*(1.32+.78*stone.b)' : '.11+.33*swell'};
 ${puddle ? `
 vec3 refl;
 if(dampRough<.08 || fade<.05){
   refl=textureLod(tDiffuse,uv,lod).rgb;
 }else{
   float grazeBias=1.+1.78*(1.-clamp(V.y,0.,1.));
   float sy=.0165*dampRough*grazeBias;
   refl=.46*textureLod(tDiffuse,uv,lod).rgb
     +.27*textureLod(tDiffuse,clamp(uv+vec2(0.,sy),.002,.998),lod).rgb
     +.27*textureLod(tDiffuse,clamp(uv-vec2(0.,sy),.002,.998),lod).rgb;
 }
 ` : `
 vec3 refl=textureLod(tDiffuse,clamp(uv,.002,.998),lod).rgb;
 `}
 float spec=pow(max(0.,dot(reflect(-V,N),sunRay)),620.);
 vec3 c;float coverage;
 ${puddle ? `
 float sheen=waterGlint(N,V,sunRay,.43+.15*edge,260.);
 float grazing=mix(.047,.39,edge)+.54*fresnel*mix(.58,1.,edge);
 float highlights=smoothstep(.42,1.85,max(refl.r,max(refl.g,refl.b)));
 float surface=mix(.02,1.,seam.y)*(1.-.93*seam.x);
 coverage=film*rainPools*surface*min(.95,grazing+.24*highlights);
 c=refl+vec3(.36,.196,.1)*sheen*waterPower*(1.-night);
 ` : `
 vec3 lake=tessera(p,V,N,t,day,night,swell);
 float rim=smoothstep(8.01,8.26,r);
 float mixLight=mix(.12,.985,fresnel)*glint;
 c=mix(lake,refl,mixLight)+rim*lake*.42;
 coverage=1.;`}
 c+=mix(vec3(1.23,.55,.24),vec3(.24,.33,.54),night)*spec*waterPower*1.8;
 c+=ripple.z*vec3(.24,.31,.36)*(.37+day);
 gl_FragColor=vec4(c,coverage); }`
  m.fragmentShader = mirrorFragment(false)
  scene.add(ocean)
  const deck=scene.getObjectByName('headland '+tiles) as T.Mesh
  // WHY: The overlapping quays have different heights. Only shade the actual visible paving.
  const patch = new T.ShaderMaterial({
    uniforms:m.uniforms, transparent:true, depthWrite:false, depthFunc:T.EqualDepth,
    vertexShader:`uniform mat4 textureMatrix; varying vec4 coord; varying vec3 wp;
      void main(){
        wp=(modelMatrix*vec4(position,1.)).xyz;
        coord=textureMatrix*vec4(wp.x,-wp.z,wp.y-.018,1.);
        gl_Position=projectionMatrix*(modelViewMatrix*vec4(position,1.));
      }`,
    fragmentShader:mirrorFragment(true),
  })
  const wet = new T.Mesh(deck.geometry,patch)
  wet.name='Rain on the promenade'
  scene.add(wet)
  const reflect = ocean.onBeforeRender.bind(ocean)
  // Keep a single real mirror pass shared by the basin and the puddles. A
  // puddle visible without the basin must not sample a stale camera transform.
  const submerged = [
    sea,
    ...scene.children.filter(o=>o.name === 'headland').flatMap(group =>
      group.children.filter(o => new T.Box3().setFromObject(o).max.y < ocean.position.y - .02),
    ),
  ]
  let frameCamera: T.PerspectiveCamera | undefined
  let ran = false, lastRefresh = -Infinity, refreshes = 0
  const lastPose = new T.Matrix4(), lastLens = new T.Matrix4()
  let time = 0
  // WHY: Projective UVs stay fixed on the water plane between captures. Waves,
  // footfalls and highlights animate at the presentation rate independently.
  function reflectionLifetime(camera:T.Camera) {
    const a = camera.matrixWorld.elements, b = lastPose.elements
    const translation = Math.hypot(a[12] - b[12], a[13] - b[13], a[14] - b[14])
    const rotation = Math.hypot(a[8]-b[8], a[9]-b[9], a[10]-b[10])
    const lens = camera.projectionMatrix.elements, prev = lastLens.elements
    if (Math.abs(lens[0]-prev[0])+Math.abs(lens[5]-prev[5])>.01) return 0
    if (translation < .003 && rotation < .001) return .25
    if (translation < Math.min(.75, a[13] * .32) && rotation < .055) return .17
    return .16
  }
  function updateMirror(renderer: T.WebGLRenderer, target: T.Scene, camera: T.Camera, geometry: T.BufferGeometry,
    material: T.Material, group: T.Group) {
    if (ran || camera !== frameCamera) return
    ran = true
    if (time >= lastRefresh && time - lastRefresh < reflectionLifetime(camera)) return
    lastRefresh=time
    lastPose.copy(camera.matrixWorld)
    lastLens.copy(camera.projectionMatrix)
    refreshes++
    const prev = wet.visible
    const flowersMesh = target.getObjectByName('Coastal flowers')
    const flowersPrev = flowersMesh?.visible ?? false
    const visible = submerged.map(o=>o.visible)
    wet.visible = false
    if (flowersMesh) flowersMesh.visible = false
    submerged.forEach(o=>{o.visible=false})
    try { reflect(renderer,target,camera,geometry,material,group) }
    finally {
      wet.visible = prev
      if (flowersMesh) flowersMesh.visible = flowersPrev
      submerged.forEach((o,i)=>{o.visible=visible[i]!})
    }
  }
  ocean.onBeforeRender = updateMirror
  wet.onBeforeRender = updateMirror
  return {
    ocean, wet,
    stats: () => ({ refreshes, width:ocean.getRenderTarget().width, height:ocean.getRenderTarget().height }),
    invalidate: () => { lastRefresh=-Infinity },
    resize(w:number,h:number,high:boolean){
      const scale=Math.min(high?.34:.30,1280/w,720/h)
      reflection.setSize(Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)))
      lastRefresh=-Infinity
    },
    beginFrame(camera: T.PerspectiveCamera, seconds: number) { frameCamera=camera; time=seconds; ran=false },
  }
}
export const sun = new T.DirectionalLight(0xffd5a2, 1.62),
  ambient = new T.HemisphereLight(0xa1b8ff, 0x796a87, 0.96)
// Update the rendered sky, shadows, ambient key and water together. Standard
// lightmaps stay baked; scale and cool them at night instead of claiming a rebake.
const noon = new T.Color(0xfff5df), moon = new T.Color(0xa0bcf7)
const nightFog = new T.Color(0x121d3a), noonFog = new T.Color(0x96abc1)
const warmFog = new T.Color(0x8c5646), frostFog = new T.Color(0x4b5c78)
export function setSkyHour(hour: number, climate:ReturnType<typeof weather> & {flash:number}) {
  flash.value=climate.flash
  cloudCover.value=climate.cloud
  weatherWarmth.value=climate.warmth ?? 0
  weatherGlow.value=climate.glow ?? 0
  lampPower.value=lanternSchedule(hour)
  const c = skyClock(hour)
  nocturne.value=nocturneOptIn ? lampPower.value*(1.-T.MathUtils.smoothstep(c.daylight,.32,.91))*(1.-.78*climate.flash) : 0
  const light = lightPeriods(hour)
  periods.value.set(light.sunrise,light.day,light.sunset,light.night)
  day.value = c.daylight
  night.value = c.night
  solar.value.set(c.sunX, c.sunY, c.moonX, c.moonY)
  skyTone.value.set(c.midday, c.dawn)
  // Separate skylight colour from the amber lamps in the baked field.
  const blue = light.sunset * (1 - c.daylight)
  probeGain.value.set(1 - .66*c.night - .075*blue, 1 - .56*c.night + .036*blue,
                      1 - .32*c.night + .18*blue + .06*light.sunrise)
  // Same azimuth and altitude as the sky and specular lobe.
  const x=T.MathUtils.lerp(c.sunX,c.moonX,c.night)
  const y=T.MathUtils.lerp(c.sunY,c.moonY,c.night)
  sun.position.set(x, y, -1).normalize().multiplyScalar(62)
  hydrology.sunRay.value.copy(sun.position).normalize()
  hydrology.waterPower.value=climate.sun
  sun.color.setHex(0xffd198).lerp(noon, c.midday).lerp(moon, c.night)
  if ((climate.warmth ?? 0) > 0) sun.color.lerp(new T.Color(0xff9e5e), climate.warmth * .45)
  else if ((climate.warmth ?? 0) < 0) sun.color.lerp(moon, Math.min(1, -climate.warmth * .45))
  const gold=(1-c.midday*.57)*(1-c.night)*T.MathUtils.smoothstep(climate.sun,.38,1.04)
  sun.intensity = c.keyPower*climate.sun*(1.08+.35*c.daylight+gold*(1.12+.81*c.daylight))
  sun.intensity+=climate.flash*1.2
  sun.color.lerp(moon,climate.flash)
  const matchingSun=1-T.MathUtils.smoothstep(Math.abs(hour-16.5),.08,2.53)
  solarBounce.value.copy(sun.color).multiplyScalar(.45*matchingSun*sun.intensity*(1-climate.flash))
  ambient.intensity = c.skyPower*(.52-.12*c.night-.10*gold)+climate.flash*.67
  const fog = scene.fog as T.FogExp2
  fog.color.setHex(0x647692).lerp(noonFog, c.midday).lerp(nightFog, c.night)
  fog.color.lerp(noonFog,climate.rain*.29)
  if ((climate.warmth ?? 0) > 0) fog.color.lerp(warmFog, climate.warmth * .36 * (1 - c.night * .6))
  else if ((climate.warmth ?? 0) < 0) fog.color.lerp(frostFog, Math.min(1, -climate.warmth * .42))
  scene.environmentIntensity = c.environment
  ambient.color.setHex(0xa2caff).lerp(noon,c.midday*.28)
  ambient.groundColor.setHex(0x887262)
  for (const {source,intensity} of lamps)source.intensity=intensity*lampPower.value
}
const lamps:{source:T.PointLight,intensity:number}[]=[]
export function lighting() {
  sun.position.set(43, 25, -25)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { near: 1, far: 136, left: -42, right: 42, top: 44, bottom: -40 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias = -0.00023
  sun.shadow.normalBias = 0.021
  sun.shadow.radius = 1.08
  scene.add(sun, ambient)
  scene.fog = new T.FogExp2(0x967f95, 0.0114)
  for (const [x, y, z, c, power, dist] of [
    [...socketPosition('rift','Light'), 0x12dbff, 19, 13],
    [...socketPosition('forge','Light'), 0xff803a, 18, 13],
    [...plan.plaza.light as [number,number,number], 0xffac63, 2, 13],
    [...socketPosition('pergola','Light'), 0xffad66, 14, 13],
    [16.8, 2.75, 1.2, 0xff9d4a, 9.5, 9.5],
  ] as const) {
    const l = new T.PointLight(c, power, dist)
    l.position.set(x, y, z)
    if(c!==0x12dbff)lamps.push({source:l,intensity:power})
    scene.add(l)
  }
}
export async function gi() {
  const [fields,{salt,detail}] = await Promise.all([lightFields(),loadFinishes()])
  bedSky=fields.directAtlas.value
  pavingRelief.value=detail(tiles).value
  function connect(m: T.MeshStandardMaterial, k: number) {
    if(k===4)m.forceSinglePass=true
    m.customProgramCacheKey = () => String(k)
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, {
        ...fields,roomGain, salt, relief:detail(k), lampPower, day, night,
        probeGain, solarBounce, nocturne,
        bounce,
        rainPools,
        ...(k === tiles ? {wetMask:{value: wetMask()}} : {}),
        tm: clock,
        wind,
        ...(k === 7 ? coastSampler : {}),
      })
      s.vertexShader =
        'varying vec3 wp;varying vec2 chart;uniform float tm,wind;\n' +
        s.vertexShader.replace(
          '#include <project_vertex>',
          `wp=(modelMatrix*vec4(transformed,1.)).xyz;
 #ifdef USE_INSTANCING
 wp=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
 #endif
 chart=vec2(-1.);
${k >= 0 ? '#ifdef USE_UV1\n chart=uv1;\n #endif' : ''}
 ${k === green ? 'transformed.x+=.109*wind*sin(1.5*tm+wp.y+wp.x);' : ''}
 #include <project_vertex>`,
        )
      s.fragmentShader =
        `varying vec3 wp;varying vec2 chart;uniform float rainPools;uniform sampler2D wetMask, relief, salt;\n${fieldGLSL}\n${roomGLSL}\n${noise}\n${k === tiles ? pavingGLSL : ''}\n` +
        s.fragmentShader
      // WHY: Punctual lamps outside their finite radius have no direct light.
      s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>',
        T.ShaderChunk.lights_fragment_begin.replaceAll('RE_Direct( directLight,','if (directLight.visible) RE_Direct( directLight,'))
      if (k === 1 || k === green) s.fragmentShader = coastalLight + '\n' + s.fragmentShader
      if (k === 7) {
        s.fragmentShader = cliffPbr + '\n' + s.fragmentShader
        // Ensure sampleCliff can see the random function and material uniforms.
        s.fragmentShader = s.fragmentShader.replace('uniform sampler2D coastSRGB, coastNormal;',
          'float noise(vec2 p);\nuniform sampler2D coastSRGB, coastNormal;')
        s.fragmentShader = s.fragmentShader
          .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
vec3 surfaceNormal = inverseTransformDirection(normal, viewMatrix);
CliffSample cliff = sampleCliff(wp,surfaceNormal,diffuseColor.rgb);
diffuseColor.rgb = cliff.color;
roughnessFactor = cliff.roughness;
normal = normalize(mat3(viewMatrix)*cliff.normal);`)
      }
      s.fragmentShader = s.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
 ${k === light ? `float tintWarm=smoothstep(.02,.26,diffuseColor.r-diffuseColor.b);
 float shade=0.54+0.46*smoothstep(.27,.71,noise(wp.xy*.66+wp.z*.11));
 float weave=noise(wp.xz*37.+wp.y*17.);
 float glassGrain=.935+.124*weave+.09*sin(wp.y*5.+noise(wp.xz*2.));
 shade*=glassGrain;
 vec3 source=mix(vec3(1.51,1.82,2.36),vec3(2.83,1.69,1.14)*lampPower,tintWarm);
 totalEmissiveRadiance=diffuseColor.rgb*source*(.74+.26*noise(wp.xy*1.4+wp.z))*mix(1.,shade,tintWarm);
 diffuseColor.rgb*=mix(.43,.11,tintWarm);` : ''}
 ${k===tiles ? `float poolField=waterField(wp.xz);` : ''}
 ${
   k === 5
     ? `float petal=noise((wp.xz+wp.y*.61)*18.);
 diffuseColor.rgb*=.61+.38*noise(wp.xz*8.+wp.y*3.)+.23*smoothstep(.52,.66,petal);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.64,.39),.18*smoothstep(.67,.76,petal));`
     : ''
 }
 `,
      )
      const finish=finishGLSL(k)
      if(finish) s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',
        '#include <normal_fragment_maps>\n{'+finish+'}')
      if (k === -1)
        s.fragmentShader = s.fragmentShader.replace(
          '#include <opaque_fragment>',
          `vec3 heroWorldN=inverseTransformDirection(normal,viewMatrix);
 float rim=pow(1.0-max(0.0,dot(normal,normalize(vViewPosition))),3.4);
 float rimUp=smoothstep(-.25,.65,heroWorldN.y);
 float warmSide=smoothstep(-.45,.75,heroWorldN.x*.6+heroWorldN.z*.35);
 vec3 twilightRim=mix(vec3(.07,.22,.38),vec3(.42,.22,.085),warmSide);
 outgoingLight+=rim*twilightRim*(.32+.68*rimUp);
 #include <opaque_fragment>`,
        )
      if (k === 7) s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', `#include <fog_fragment>
 float distanceToLand=length(cameraPosition-wp);
 float seaMist=smoothstep(24.,139.,distanceToLand)*(1.-smoothstep(-10.4,4.5,wp.y));
 gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.31,.34,.405),seaMist*.27);`)
      s.fragmentShader = s.fragmentShader.replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
 ${receiveGLSL(k===tiles)}
 ${[0,1,2,4,6].includes(k)?specularGLSL:""}
 ${k===1 ? `
 #if NUM_DIR_LIGHTS > 0
   vec3 toLight=directionalLights[0].direction;
   vec3 halfV=normalize(normalize(vViewPosition)+toLight);
   float cosine=dot(normal,halfV);
   vec3 incident=reflectedLight.indirectSpecular+material.specularColorBlended*.13;
   vec3 edgeLight=burnishedEdge(cosine,1.-roughnessFactor,1.-access,incident);
   // Only accent actual unoccluded energy. The shadow pass still controls visibility.
   vec3 visibility=reflectedLight.directSpecular/(reflectedLight.directSpecular+vec3(.08));
   reflectedLight.directSpecular+=edgeLight*visibility*.42;
 #endif` : ''}
 ${k===green ? `float transmission=clamp(.5-.5*nWorld.y,0.,1.);
 vec3 scattered=leafBounce(diffuseColor.rgb,reflectedEnergy+.42*amber,
   (.12+.28*transmission)*(.36+.64*access),.76);
 reflectedLight.indirectDiffuse+=scattered+diffuseColor.rgb*(vec3(.078,.049,.056)+
   transmission*vec3(.19,.082,.052))*(1.-.61*night);
 #if NUM_DIR_LIGHTS > 0
  vec3 lightDir=directionalLights[0].direction;
  float back=pow(max(0.,dot(-normalize(vViewPosition),lightDir)),4.);
  float vein=coastalShadow(dot(normal,-lightDir),access,.72,.46);
  reflectedLight.indirectDiffuse+=diffuseColor.rgb*directionalLights[0].color*back*vein*.36;
 #endif` : ''}`,
      )
    }
    if (k >= 0) m.defines = { ...m.defines, USE_UV1: 1 }
  }
  materials.forEach(connect)
  return connect
}
export function post(renderer: T.WebGLRenderer, camera: T.PerspectiveCamera) {
  const composer = new EffectComposer(renderer, { frameBufferType: T.HalfFloatType })
  const bloom = new BloomEffect({
    mipmapBlur: true,
    resolutionScale: .33,
    levels: 4,
    luminanceThreshold: 1.06,
    luminanceSmoothing: 0.26,
    intensity: 0.39,
  })
  const sharp = new Effect(
    'Detail',
    `uniform float amount;void mainImage(const in vec4 c,const in vec2 uv,out vec4 dst){
 vec3 blur=texture2D(inputBuffer,uv+vec2(texelSize.x,0.)).rgb+texture2D(inputBuffer,uv-vec2(texelSize.x,0.)).rgb+texture2D(inputBuffer,uv+vec2(0.,texelSize.y)).rgb+texture2D(inputBuffer,uv-vec2(0.,texelSize.y)).rgb;
 // Bound sharpening at high-contrast silhouettes and split the tone
 // gently across the filmic toe without clipping the specular shoulder.
 vec3 edge=4.*c.rgb-blur;
 float limit=1./(1.+2.35*length(edge));
 vec3 rgb=max(vec3(0.),c.rgb+edge*amount*limit);
 float luma=dot(rgb,vec3(.2126,.7152,.0722));
 float toe=1.-smoothstep(.03,.284,luma);
 rgb*=.84+.24*smoothstep(.014,.47,luma);
 rgb+=toe*vec3(.0014,.0031,.0062);
 rgb=mix(vec3(luma),rgb,1.009-.145*toe);
 rgb*=vec3(1.011,1.,.986)+toe*vec3(-.07,.009,.086);
 vec2 p=uv-.5;
 rgb*=1.-.40*smoothstep(.115,.51,dot(p,p));
 dst=vec4(rgb,c.a);}`,
    { uniforms: new Map([['amount', new T.Uniform(0.08)]]) },
  )
  const aa = new EffectPass(camera, new SMAAEffect({ preset: SMAAPreset.LOW }))
  composer.addPass(new RenderPass(scene, camera))
  const medium=new CoastalAirPass(camera,sun,lights,lampPower,nocturne)
  composer.addPass(medium)
  composer.addPass(
    new EffectPass(camera, bloom, new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC })),
  )
  composer.addPass(new EffectPass(camera, sharp))
  composer.addPass(aa)
  return { composer, bloom, sharp, aa, medium }
}
