import { hydrology,waveGLSL } from './tide.ts'
import { roomGLSL,specularGLSL } from './reflection-fields.ts'
import { CoastalAirPass } from './air-pass.ts'
import { lightFields, fieldGLSL, receiveGLSL } from './transport.ts'
import { loadFinishes, finishGLSL } from './finishes.ts'
import { lanternSchedule, type weather } from './climate.ts'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { wetMask, wetBounds, shoreDistance, coastBounds } from './wet-mask.ts'
import { islands } from './world.ts'
import { socketPosition } from './landmarkLayout.ts'
import { coastSampler, cliffPbr } from './coast-pbr.ts'
import { skyClock } from './sky-clock.ts'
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
const probeGain = { value: new T.Vector3(1, 1, 1) }
const lampPower={value:1}, cloudCover={value:.48}
const flash={value:0}
const uniforms = { flash, tm: clock, day, night, wind, solar, skyTone, cloudCover, lampPower }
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
    fragmentShader: `varying vec3 wp; varying vec2 coord; uniform float tm,day,night,cloudCover,flash; uniform vec4 solar; uniform vec2 skyTone; uniform sampler2D shore;${noise}void main(){${frag}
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
    `
 vec3 d=normalize(wp-cameraPosition);float h=max(.001,d.y+.017);
 vec3 sun=normalize(vec3(solar.xy,-1.));
 vec3 moon=normalize(vec3(solar.zw,-1.));
 float a=distance(d,sun);
 vec3 horizon=mix(vec3(.82,.235,.132),vec3(.99,.58,.281),day);
 horizon=mix(horizon,vec3(.74,.45,.51),.58*skyTone.y);
 horizon=mix(horizon,vec3(.79,.92,1.04),.66*skyTone.x);
 vec3 col=mix(horizon,mix(vec3(.063,.102,.319),vec3(.115,.345,.74),day),smoothstep(.0,.212,h));
 col=mix(col,mix(vec3(.008,.016,.085),vec3(.025,.19,.66),day),smoothstep(.11,.43,h));
 float rim=0., envelope=smoothstep(.024,.102,h)*(1.-smoothstep(.43,.93,h));
 float solarArc=pow(max(0.,dot(d,sun)),7.);
 col=mix(col,vec3(.70,.19,.18),.47*exp(-pow(abs(h-.122)*7.,2.))*(1.-day));
 col+=vec3(1.13,.57,.21)*solarArc*(.47-.18*day);
 float glow=pow(max(dot(normalize(sun.xz),normalize(d.xz)),.0),5.);
 col+=vec3(.73,.24,.104)*glow*exp(-6.*h)*(1.-day*.7);
 if(envelope>0.){
   // Intersect two moving cloud decks in direction space, shared with the IBL capture.
   vec2 st=d.xz/(h+.061)*vec2(1.03,1.26)+vec2(tm*.003,-tm*.002);
   float humidity=(cloudCover-.48)*.4;
   st+=.168*vec2(clouds(st*1.3+.75),clouds(st*1.55+2.67));
   float n=clouds(st)+.132*noise(st*2.3)+humidity+.045*clouds(st*18.1);
   float sheet=smoothstep(.601,.774,n);
   float soft=clouds(st*vec2(.68,1.34)+vec2(.23,-.34)+tm*.001);
   float back=smoothstep(.556,.715,soft+humidity);
   float rimLight=clamp((n-clouds(st+normalize(sun.xz)*.129)-humidity)*3.6,0.,1.);
   vec3 underside=mix(vec3(.058,.032,.115),vec3(.172,.248,.475),day);
   vec3 silver=mix(vec3(.73,.252,.21),mix(vec3(1.32,.779,.436),vec3(1.23,1.08,.94),skyTone.x),day);
   vec3 puff=mix(underside,silver,.14+.55*rimLight+.28*(1.-sheet));
   col=mix(col,silver,.22*back*envelope);
   rim=sheet*envelope;
   float contour=pow(1.-abs(2.*sheet-1.),2.);
   puff+=vec3(1.16,.61,.28)*(.16+solarArc*1.03)*contour*rimLight;
   // Grazing sun leaves a bright lip above a cool cloud base.
   float cloudRidge=max(0.,clouds(st+.056*normalize(sun.xz))-.53);
   puff+=vec3(.43,.226,.14)*cloudRidge*rimLight;
   col=mix(col,puff,rim*.89);
   col+=vec3(.72,.31,.12)*solarArc*(1.-sheet)*.43;
 }
 col=mix(col,mix(vec3(.095,.126,.226),vec3(.008,.015,.057),smoothstep(.01,.3,h))+.035*rim,night);
 float moonAngle=distance(d,moon);
 col+=night*vec3(.61,.78,1.)*(.35*exp(-moonAngle*7.)+1.32*(1.-smoothstep(.023,.025,moonAngle)));
 col+=(1.-night)*mix(vec3(1.4,.59,.19),vec3(1.21,1.01,.86),skyTone.x)*(1.-.79*rim)*(.83*exp(-a*6.)+1.09*exp(-a*19.)+5.4*(1.-smoothstep(.019,.021,a)));
 vec2 stars=vec2(atan(d.z,d.x),asin(clamp(d.y,-1.,1.)))*451.;float f=hash(floor(stars));
 col+=smoothstep(.992,1.,f)*(1.-smoothstep(.0,.5,length(fract(stars)-.5)))*smoothstep(.055,.22,h)*(1.-day);
 float overcast=smoothstep(.57,1.25,cloudCover);
 col=mix(col,vec3(.27,.36,.52)*(.08+.54*day+.23*(1.-night))*(.39+.69*rim+.29*clouds(d.xz*9.)),overcast*.83);
 col+=vec3(.43,.58,.96)*flash*(.35+rim);
 gl_FragColor=vec4(col,1.);`,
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
 float shelf=exp(-max(0.,coast)*.24);
 depth+=shelf*vec3(.012,.031,.026)*(1.-night*.75);
 float f=.024+.976*pow(1.-ndv,5.);
 float spec=pow(max(0.,dot(R,key)),92.)+.31*pow(max(0.,dot(R,key)),14.);
 spec+=3.8*pow(max(0.,dot(R,key)),930.)*(.27+.73*noise(p*3.4+tm*.19));
 vec3 tint=mix(vec3(1.13,.54,.32),vec3(.31,.47,.82),night);
 vec3 color=mix(depth,skyTint,f)+tint*spec*.48;
 float foam=0.;
 if(abs(coast)<8.){
   float broken=noise(p*.31+vec2(.023*tm,-.015*tm));
   foam=exp(-pow(abs(coast+1.3*(broken-.44)),1.47)*1.3);
   float breaker=abs(coast-(1.23+.65*sin(tm*1.42+broken*2.5)+.68*broken));
   foam+=.62*exp(-breaker*3.4)*smoothstep(.38,.68,noise(p*2.36+rough*.92));
   foam*=smoothstep(.49,.79,noise(p*1.11+tm*.13)*.55+.3+.22*sin(5.3*coast-1.1*tm+b));
 }
 color+=foam*vec3(.20,.30,.31)*(1.-night*.63);
 float dist=length(cameraPosition-wp);
 color=mix(color,depth, .22*(1.-smoothstep(24.,96.,dist)));
 float shallows=exp(-max(0.,coast)*.28);
 float ghost=noise(p*.19+vec2(.06*tm,0.));
 color+=vec3(.015,.16,.14)*shallows*ghost*day;
 float curling=pow(.5+.5*cos(coast*3.3+tm*1.8+ghost*6.),5.);
 color+=vec3(.36,.53,.52)*curling*shallows*smoothstep(.32,.68,rough)*(.33+.65*day);
 float haze=1.-exp(-dist*.0055);
 color=mix(color,horizon,haze*.56);
 gl_FragColor=vec4(color,1.);`,
    0, -11.4, 0,
    'p.z+=sin(p.x*.14+p.y*.28+tm*1.13)*.19+sin(p.y*.37-p.x*.09+tm*1.38)*.092;',
  )
  sea.rotation.x = -pi / 2
  sea.material.uniforms = { ...uniforms, shore: { value: shoreDistance(islands) } }
  const core = surface(
    new T.CircleGeometry(4.12, 80),
    `vec2 p=coord*2.-1.;float r=length(p);
 float a=atan(p.y,p.x)+tm*.61+r*4.7+noise(p*8.)*.31;
 float s=clouds(vec2(cos(a),sin(a))*2.1+r*2.);
 s+=.047*sin(18.*a+6.*s+r*11.);
 vec3 c=mix(vec3(.001,.008,.047),vec3(.007,.44,.81),smoothstep(.39,.76,s));
 c+=vec3(1.,1.,.82)*pow(.5+.5*sin(a*5.+12.*s+r*6.),17.)*.14;
 c+=vec3(.8,2.,2.8)*exp(-r*10.)+vec3(.2,1.3,2.1)*smoothstep(.89,.994,r);
 gl_FragColor=vec4(c,1.);`,
    ...socketPosition('rift','Vortex'),
    '',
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
 vec3 c=mix(water,mist,foam)+.41*sheen*sky+vec3(.18,.32,.36)*pow(film,9.);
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
 float rings=pow(.5+.5*cos(31.*r+4.*tex-tm*6.),4.);
 float bubbles=1.-smoothstep(.42,1.,front);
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
  for (const sign of [1, -1]) {
    const curve = new T.CatmullRomCurve3([
      new T.Vector3(-31, 56, -103),
      new T.Vector3(4, 84 + sign * 1.4, -114),
      new T.Vector3(41, 111 + sign * 6.8, -133),
      new T.Vector3(87, 123 + sign * 13.8, -155),
    ])
    const layers: T.BufferGeometry[] = []
    for (let j = 0; j < 4; j++) {
      const segments=64, radial=7
      const g = new T.TubeGeometry(curve,segments,.16+j*j*.34,radial,false)
      const pos=g.getAttribute('position')
      const p=new T.Vector3()
      for(let i=0;i<=segments;i++){
        const u=i/segments, centre=curve.getPointAt(u)
        const thickness=(.21+.79*Math.sin(Math.PI*(u*.93+.05)))*(1-.78*u*u)
        for(let k=0;k<=radial;k++){
          const n=i*(radial+1)+k
          p.fromBufferAttribute(pos,n).sub(centre).multiplyScalar(thickness).add(centre)
          pos.setXYZ(n,p.x,p.y,p.z)
        }
      }
      g.setAttribute('tailGain',new T.Float32BufferAttribute(new Float32Array(pos.count).fill([.73,.29,.098,.035][j]!),1))
      layers.push(g)
    }
    // Additive light is commutative. Draw the exact same four translucent
    // volumes in one batch, instead of charging four calls to every view.
    const tail = new T.Mesh(mergeGeometries(layers)!,new T.ShaderMaterial({
      uniforms: { tint:{value:new T.Color(sign>0 ? 0x58d9ea : 0x9c83d9)}, tm:clock },
      transparent:true, depthWrite:false, blending:T.AdditiveBlending,
      vertexShader:`attribute float tailGain; varying vec2 st; varying float gain;
        void main(){st=uv;gain=tailGain;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 st; varying float gain; uniform vec3 tint; uniform float tm;
        void main(){float taper=(1.-smoothstep(.54,1.,st.x))*(.71+.29*sin(38.*st.x-2.7*tm+1.2*st.y));
        gl_FragColor=vec4(tint,gain*taper);}`,
    }))
    layers.forEach(g=>g.dispose())
    comet.add(tail)
    if(sign>0) {
      const head = new T.Mesh(
        new T.IcosahedronGeometry(.41,1),
        new T.MeshBasicMaterial({color:new T.Color(1.29,3.5,4.16),fog:false}),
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
          opacity: 0.82,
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
    comet.visible = day.value < 0.52
    petals.position.x = 1.9 * sin(t * 0.53)
    petals.position.y = -1.8 + 1.76 * sin(t * 0.36)
  })
  return { petals, comet, sky, sea }
}
let bedSky:T.Texture
export function mirror(sea: T.Mesh) {
  const g = new T.CircleGeometry(8.25, 96)
  const ocean = new Reflector(g, { textureWidth: 1280, textureHeight: 720, clipBias: 0.001, multisample: 0 })
  ocean.rotation.x = -pi / 2
  ocean.position.y = 0.018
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
  m.vertexShader = `uniform mat4 textureMatrix; varying vec4 coord; varying vec3 wp;
 void main(){coord=textureMatrix*vec4(position,1.);wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`
  const mirrorFragment = (puddle: boolean) => `uniform sampler2D tDiffuse, wetMask;uniform float tm,glint,day,night,rainPools,wind;varying vec4 coord;varying vec3 wp;${noise}
 ${waveGLSL}
 void main(){vec2 p=wp.xz;float r=length(p);
 ${puddle ? `float pool = texture2D(wetMask,p/${wetBounds.toFixed(1)}+.5).r; if(pool<.514 || r<8.55)discard; float edge=smoothstep(.514,.620,pool);` : 'float edge=1.;'}
 vec3 V=normalize(cameraPosition-wp);
 float t=tm*wind;
 float fade=1.-smoothstep(8.,26.,length(cameraPosition-wp));
 vec2 flow=vec2(.076,-.05)*t;
 float swell=noise(p*1.08+flow);
 float wave=dot(p,vec2(2.3,5.8))+.9*t+5.*swell;
 float crossWave=dot(p,vec2(-8.1,2.5))-.72*t+3.*swell;
 vec2 slope=vec2(cos(wave)+.37*cos(crossWave),sin(crossWave)+.48*sin(wave));
 slope+=.45*vec2(noise(p*21.-flow),noise(p.yx*27.+flow))-.225;
 float strength=${puddle ? '.004*edge' : '.010'};
 vec3 ripple=drops(p,tm)*fade;
 slope+=ripple.xy*6.;
 vec3 N=normalize(vec3(strength*slope.x,1.,strength*slope.y));
 vec2 uv=coord.xy/coord.w+vec2(slope.x,slope.y*1.73)*strength*(.072+.071*fade);
 float fresnel=.022+.978*pow(1.-max(0.,dot(V,N)),5.);
 float lod=${puddle ? '.24+1.8*(1.-edge)+.5*swell' : '.11+.33*swell'};
 vec3 refl=textureLod(tDiffuse,clamp(uv,.002,.998),lod).rgb;
 float spec=pow(max(0.,dot(reflect(-V,N),sunRay)),620.);
 vec3 c;float coverage;
 ${puddle ? 'c=refl; coverage=edge*rainPools*mix(.129,.97,fresnel);' : `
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
  // A thinner wet margin reveals the real travertine before reaching the water.
  const patch = new T.ShaderMaterial({ uniforms: m.uniforms, transparent:true, depthWrite:false })
  patch.vertexShader = m.vertexShader
    .replace('coord=textureMatrix*vec4(position,1.);', '')
    .replace('gl_Position=', 'coord=textureMatrix*vec4(wp.x,-wp.z,0.,1.);gl_Position=')
  patch.fragmentShader = mirrorFragment(true)
  const wet = new T.Mesh(new T.RingGeometry(8.51, 13.91, 72), patch)
  wet.position.y = 0.011
  wet.rotation.x = -pi / 2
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
  const stable = (a: T.Matrix4,b: T.Matrix4) => a.elements.every((v,i)=>Math.abs(v-b.elements[i]!)<1e-7)
  const cameraMotionIsSubpixel = (camera: T.Camera) => {
    const a = camera.matrixWorld.elements, b = lastPose.elements
    // The tiled landing area never has the lens below the surface. This
    // sub-texel allowance prevents idle title breathing from invalidating the
    // entire target for every sub-millimetre change.
    const translation = Math.hypot(a[12]! - b[12]!, a[13]! - b[13]!, a[14]! - b[14]!)
    const maxShift = Math.max(.0001,Math.min(.0018,(a[13]! - ocean.position.y)*.0009))
    if (translation > maxShift) return false
    return [0,1,2,4,5,6,8,9,10].every(i=>Math.abs(a[i]! - b[i]!) < .00055)
  }
  function updateMirror(renderer: T.WebGLRenderer, target: T.Scene, camera: T.Camera, geometry: T.BufferGeometry,
    material: T.Material, group: T.Group) {
    if (ran || camera !== frameCamera) return
    ran = true
    // Reuse the full-resolution reflection only with the same projection and
    // a sub-texel camera change. Visible movement/orbit refreshes every frame.
    if (time >= lastRefresh && time - lastRefresh < 1 / 31.7 &&
        cameraMotionIsSubpixel(camera) && stable(camera.projectionMatrix,lastLens)) return
    lastRefresh=time
    lastPose.copy(camera.matrixWorld)
    lastLens.copy(camera.projectionMatrix)
    refreshes++
    const prev = wet.visible
    const visible = submerged.map(o=>o.visible)
    wet.visible = false
    submerged.forEach(o=>{o.visible=false})
    try { reflect(renderer,target,camera,geometry,material,group) }
    finally {
      wet.visible = prev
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
      const scale=Math.min(high?1:.62,1920/w,1080/h)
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
export function setSkyHour(hour: number, climate:ReturnType<typeof weather> & {flash:number}) {
  flash.value=climate.flash
  cloudCover.value=climate.cloud
  lampPower.value=lanternSchedule(hour)
  const c = skyClock(hour)
  day.value = c.daylight
  night.value = c.night
  solar.value.set(c.sunX, c.sunY, c.moonX, c.moonY)
  skyTone.value.set(c.midday, c.dawn)
  probeGain.value.set(1 - .66 * c.night, 1 - .56 * c.night, 1 - .32 * c.night)
  // Same azimuth and altitude as the sky and specular lobe.
  const x=T.MathUtils.lerp(c.sunX,c.moonX,c.night)
  const y=T.MathUtils.lerp(c.sunY,c.moonY,c.night)
  sun.position.set(x, y, -1).normalize().multiplyScalar(62)
  hydrology.sunRay.value.copy(sun.position).normalize()
  hydrology.waterPower.value=climate.sun
  sun.color.setHex(0xffbf80).lerp(noon, c.midday).lerp(moon, c.night)
  sun.intensity = c.keyPower*climate.sun*(1.08+.35*c.daylight)
  sun.intensity+=climate.flash*1.2
  sun.color.lerp(moon,climate.flash)
  ambient.intensity = c.skyPower*(.57-.16*c.night)+climate.flash*.67
  const fog = scene.fog as T.FogExp2
  fog.color.setHex(0x71678b).lerp(noonFog, c.midday).lerp(nightFog, c.night)
  fog.color.lerp(noonFog,climate.rain*.29)
  scene.environmentIntensity = c.environment
  ambient.color.setHex(0x849fff).lerp(noon,c.midday*.28)
  ambient.groundColor.setHex(0x635676)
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
  sun.shadow.normalBias = 0.034
  sun.shadow.radius = 1.42
  scene.add(sun, ambient)
  scene.fog = new T.FogExp2(0x967f95, 0.0114)
  for (const [x, y, z, c, power] of [
    [...socketPosition('rift','Light'), 0x12dbff, 19],
    [...socketPosition('forge','Light'), 0xff803a, 18],
    [...plan.plaza.light as [number,number,number], 0xffac63, 2],
    [...socketPosition('pergola','Light'), 0xffad66, 14],
  ] as const) {
    const l = new T.PointLight(c, power, 13)
    l.position.set(x, y, z)
    if(c!==0x12dbff)lamps.push({source:l,intensity:power})
    scene.add(l)
  }
}
export async function gi() {
  const [fields,detail] = await Promise.all([lightFields(),loadFinishes()])
  bedSky=fields.directAtlas.value
  function connect(m: T.MeshStandardMaterial, k: number) {
    m.customProgramCacheKey = () => String(k)
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, {
        ...fields,roomGain, relief:detail(k), lampPower, day, night,
        probeGain,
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
        `varying vec3 wp;varying vec2 chart;uniform float rainPools;uniform sampler2D wetMask, relief;\n${fieldGLSL}\n${roomGLSL}\n${noise}\n` +
        s.fragmentShader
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
 vec3 source=mix(vec3(1.51,1.82,2.36),vec3(2.83,1.69,1.14)*lampPower,tintWarm);
 totalEmissiveRadiance=diffuseColor.rgb*source*(.74+.26*noise(wp.xy*1.4+wp.z))*mix(1.,shade,tintWarm);
 diffuseColor.rgb*=mix(.43,.11,tintWarm);` : ''}
 ${k===tiles ? `float poolField=texture2D(wetMask,wp.xz/${wetBounds.toFixed(1)}+.5).r;` : ''}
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
          `float rim=pow(1.0-max(0.0,dot(normal,normalize(vViewPosition))),3.7);
 outgoingLight+=rim*mix(vec3(.06,.2,.32),vec3(.34,.19,.076),smoothstep(-.67,.84,normal.x))*(.73+.27*normal.y);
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
 ${k===green ? `float transmission=clamp(.5-.5*nWorld.y,0.,1.);
 reflectedLight.indirectDiffuse+=diffuseColor.rgb*(vec3(.078,.049,.056)+
   transmission*vec3(.19,.082,.052))*(1.-.61*night);` : ''}`,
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
    levels: 5,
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
 rgb+=toe*vec3(.002,.004,.011);
 rgb=mix(vec3(luma),rgb,1.027-.08*toe);
 rgb*=vec3(1.011,1.,.986)+toe*vec3(-.07,.009,.086);
 vec2 p=uv-.5;
 rgb*=1.-.26*smoothstep(.14,.54,dot(p,p));
 dst=vec4(rgb,c.a);}`,
    { uniforms: new Map([['amount', new T.Uniform(0.08)]]) },
  )
  const aa = new EffectPass(camera, new SMAAEffect())
  composer.addPass(new RenderPass(scene, camera))
  const medium=new CoastalAirPass(camera,sun,lights,lampPower)
  composer.addPass(medium)
  composer.addPass(
    new EffectPass(camera, bloom, new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC })),
  )
  composer.addPass(new EffectPass(camera, sharp))
  composer.addPass(aa)
  return { composer, bloom, sharp, aa, medium }
}
