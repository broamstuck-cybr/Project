import {
  T,
  scene,
  ticks,
  materials,
  plan,
  pi,
  cos,
  sin,
  atlas,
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
  wind = { value: 1 },
  glint = { value: 1 }
const uniforms = { tm: clock, day, wind }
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
    fragmentShader: `varying vec3 wp; varying vec2 coord;uniform float tm,day;${noise}void main(){${frag}
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
  })
  const o = new T.Mesh(g, m)
  o.position.set(x, y, z)
  scene.add(o)
  return o
}
export function atmosphere() {
  const sky = surface(
    new T.SphereGeometry(390, 46, 24),
    `
 vec3 d=normalize(wp-cameraPosition);float h=max(.001,d.y+.017);
 vec3 sun=normalize(vec3(.76,.04+day*.19,-1.));
 float a=distance(d,sun);
 vec3 horizon=mix(vec3(.91,.36,.26),vec3(1.18,.81,.47),day);
 vec3 col=mix(horizon,mix(vec3(.068,.098,.276),vec3(.13,.48,.94),day),smoothstep(.0,.25,h));
 col=mix(col,mix(vec3(.014,.027,.096),vec3(.025,.19,.66),day),smoothstep(.11,.43,h));
 vec2 st=d.xz/(h+.09)*vec2(1.18,1.39);
 float n=clouds(st+tm*.003)+.14*noise(st*2.);
 float rim=smoothstep(.54,.66,n)*smoothstep(.02,.10,h)*(1.-smoothstep(.34,.74,h));
 vec3 puff=mix(vec3(1.,.52,.36),vec3(.038,.036,.104),smoothstep(.56,.78,n));
 col=mix(col,mix(puff,puff*.57+.64,day),rim*.34);
 col+=vec3(1.4,.59,.19)*(.83*exp(-a*6.)+3.2*exp(-a*21.)+2.*(1.-smoothstep(.017,.02,a)));
 vec2 stars=d.xy*650.;float f=hash(floor(stars));
 col+=smoothstep(.992,1.,f)*(1.-smoothstep(.0,.5,length(fract(stars)-.5)))*smoothstep(.055,.22,h)*(1.-day);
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
    new T.PlaneGeometry(590, 590, 168, 168),
    `
 vec2 p=wp.xz;vec3 d=normalize(wp-cameraPosition);
 float n=clouds(p*vec2(.33,2.1)+vec2(tm*.18,tm*.29));
 float horizon=pow(1.-max(.0,-d.y),4.);
 vec3 c=mix(vec3(.018,.151,.21),vec3(.39,.28,.39),horizon);
 float wave=pow(n,6.);c+=wave*.42;
 c+=vec3(2.2,.9,.37)*pow(max(.0,dot(normalize(d.xz),normalize(vec2(.76,-1)))),54.)*(.06+7.*wave);
 c+=smoothstep(.59,.77,n)*(1.-smoothstep(23.,30.,length(p*.89)))*.46;
 gl_FragColor=vec4(c,1.);`,
    0,
    -11.4,
    0,
    'p.z+=sin(p.x*.6+tm)*.18+sin(p.y*1.1+tm*1.42)*.28;',
  )
  sea.rotation.x = -pi / 2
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
    0,
    11,
    plan.rift.z,
    '',
    T.DoubleSide,
  )
  core.name = 'vortex'
  for (const s of [-1, 1]) {
    surface(
      new T.PlaneGeometry(2.56, 5.28, 24, 19),
      `float n=noise(vec2(coord.x*42.,coord.y*2.+tm*3.));
 float lace=pow(1.-coord.y,8.)+pow(coord.y,16.);
 gl_FragColor=vec4(vec3(.045,.27,.45)+n*.44+lace*.56,1.);`,
      7.2 * s,
      2.83,
      -19.87,
      'p.z+=sin(uv.x*52.+tm)*.1-2.29*pow(uv.y,9.);',
      T.DoubleSide,
    )
  }
  const comet = new T.Group()
  for (const sign of [1, -1]) {
    const curve = new T.CatmullRomCurve3([
      new T.Vector3(-31, 56, -103),
      new T.Vector3(3, 87 + sign * 4, -111),
      new T.Vector3(39, 115 + sign * 11, -131),
      new T.Vector3(87, 146 + sign * 13, -156),
    ])
    for (let j = 0; j < 4; j++) {
      const tail = new T.Mesh(
        new T.TubeGeometry(curve, 48, 0.12 + j * j * 0.32, 6, false),
        new T.MeshBasicMaterial({
          color: sign > 0 ? 0x21e2ff : 0xb577ff,
          transparent: true,
          blending: T.AdditiveBlending,
          depthWrite: false,
          opacity: [0.99, 0.45, 0.14, 0.048][j],
          fog: false,
        }),
      )
      comet.add(tail)
    }
    const head = new T.Mesh(
      new T.IcosahedronGeometry(0.57, 1),
      new T.MeshBasicMaterial({ color: new T.Color(1.5, 4, 6), fog: false }),
    )
    head.position.copy(curve.getPoint(0))
    comet.add(head)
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
      fragmentShader: `uniform float day; varying vec3 offset;varying vec3 eye;
    void main(){float r=length(cross(normalize(eye),offset));
    float falloff=exp(-5.3*r)*(1.-smoothstep(.8,1.25,r));
    gl_FragColor=vec4(1.45,.47,.076,falloff*(1.-day*.72));}`,
    }),
    lights.length,
  )
  lights.forEach(([x, y, z], i) => halo.setMatrixAt(i, new T.Matrix4().makeTranslation(x, y, z)))
  scene.add(halo)
  ticks.push((t) => {
    comet.position.set(1.4 * cos(t * 0.11), sin(t * 0.16), 0)
    comet.visible = day.value < 0.52
    petals.position.x = 1.9 * sin(t * 0.53)
    petals.position.y = -1.8 + 1.76 * sin(t * 0.36)
  })
  return { petals, comet, sky, sea }
}
export function mirror(sea: T.Mesh) {
  const g = new T.CircleGeometry(8.25, 96)
  const ocean = new Reflector(g, { textureWidth: 768, textureHeight: 432, clipBias: 0.001, multisample: 0 })
  ocean.rotation.x = -pi / 2
  ocean.position.y = 0.018
  const m = ocean.material as T.ShaderMaterial
  m.uniforms.tm = clock
  m.uniforms.glint = glint
  m.vertexShader = `uniform mat4 textureMatrix; varying vec4 coord; varying vec3 wp;
 void main(){coord=textureMatrix*vec4(position,1.);wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`
  m.fragmentShader = `uniform sampler2D tDiffuse;uniform float tm,glint;varying vec4 coord;varying vec3 wp;${noise}
 void main(){vec2 p=wp.xz;float r=length(p);
 float a=noise(p*vec2(4.,8.)+tm*.3);
 vec2 uv=coord.xy/coord.w+vec2(a-.5,sin(a*9.+r*6.-tm))*.0023;
 vec3 refl=texture2D(tDiffuse,uv).rgb;
 float f=pow(1.-abs(normalize(cameraPosition-wp).y),3.);
 vec3 c=mix(vec3(.009,.108,.154),refl,(.44+.51*f)*glint)+vec3(.024,.066,.071)*a;
 gl_FragColor=vec4(c,1.); }`
  scene.add(ocean)
  // Puddles reuse the basin mirror pass and project into the same world plane.
  const patch = new T.ShaderMaterial({ uniforms: m.uniforms })
  patch.vertexShader = m.vertexShader
    .replace('coord=textureMatrix*vec4(position,1.);', '')
    .replace('gl_Position=', 'coord=textureMatrix*vec4(wp.x,-wp.z,0.,1.);gl_Position=')
  patch.fragmentShader = m.fragmentShader
    .replace('float a=noise', 'if(clouds(p*.71)<.587 || r<8.55)discard;float a=noise')
    .replace(',.108,.154', ',.078,.13')
  const wet = new T.Mesh(new T.RingGeometry(8.51, 13.91, 72), patch)
  wet.position.y = 0.011
  wet.rotation.x = -pi / 2
  scene.add(wet)
  const reflect = ocean.onBeforeRender.bind(ocean)
  // Sea at -11.4 m and the substructure are below the planar clip plane.
  const submerged = [
    sea,
    ...scene.children.filter((o) => o.name === 'sea stacks'),
    ...scene.children
      .filter((o) => o.name === 'headland')
      .flatMap((o) => o.children.filter((v) => v.userData.kind !== tiles)),
  ]
  const previous = submerged.map(() => true)
  ocean.onBeforeRender = (...args) => {
    const prev = wet.visible
    wet.visible = false
    submerged.forEach((o, i) => { previous[i] = o.visible; o.visible = false })
    try {
      reflect(...args)
    } finally {
      wet.visible = prev
      submerged.forEach((o, i) => { o.visible = previous[i]! })
    }
  }
  return { ocean, wet }
}
export const sun = new T.DirectionalLight(0xffd5a2, 1.62),
  ambient = new T.HemisphereLight(0xa1b8ff, 0x796a87, 0.96)
export function lighting() {
  sun.position.set(43, 25, -25)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { near: 1, far: 136, left: -42, right: 42, top: 44, bottom: -40 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias = -0.00023
  sun.shadow.normalBias = 0.034
  sun.shadow.radius = 2
  scene.add(sun, ambient)
  scene.fog = new T.FogExp2(0x967f95, 0.0114)
  for (const [x, y, z, c, power] of [
    [0, 8, -22, 0x12dbff, 19],
    [-18, 2, 12, 0xff803a, 18],
    [0, 2, 10, 0xffac63, 2],
    [13, 3, 13, 0xffad66, 14],
  ] as const) {
    const l = new T.PointLight(c, power, 13)
    l.position.set(x, y, z)
    scene.add(l)
  }
}
export async function gi() {
  const read = async (id: string) => {
    const r = await fetch('./lighting/hub/' + id + '.bin')
    if (!r.ok) throw new Error(id)
    return new Uint16Array(await r.arrayBuffer())
  }
  const [d, b, p] = (await Promise.all(['direct', 'indirect', 'probes'].map(read))) as [
    Uint16Array,
    Uint16Array,
    Uint16Array,
  ]
  function map(data: Uint16Array) {
    const t = new T.DataTexture(data, atlas, atlas, T.RGBAFormat, T.HalfFloatType)
    t.magFilter = t.minFilter = T.LinearFilter
    t.needsUpdate = true
    return t
  }
  const direct = map(d),
    indirect = map(b),
    probes = new T.Data3DTexture(p, 15, 7, 39)
  probes.type = T.HalfFloatType
  probes.magFilter = probes.minFilter = T.LinearFilter
  probes.needsUpdate = true
  function connect(m: T.MeshStandardMaterial, k: number) {
    m.customProgramCacheKey = () => String(k)
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, {
        directAtlas: { value: direct },
        indirectAtlas: { value: indirect },
        grid: { value: probes },
        bounce,
        tm: clock,
        wind,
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
 #ifdef USE_UV1
 chart=uv1;
 #endif
 ${k === green ? 'transformed.x+=.109*wind*sin(1.5*tm+wp.y+wp.x);' : ''}
 #include <project_vertex>`,
        )
      s.fragmentShader =
        `varying vec3 wp;varying vec2 chart;uniform sampler2D directAtlas,indirectAtlas;uniform highp sampler3D grid;uniform float bounce;${noise}\n` +
        s.fragmentShader
      s.fragmentShader = s.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
 ${k === light ? 'totalEmissiveRadiance=diffuseColor.rgb*vec3(2.36,1.58,1.35)*(.71+.29*noise(wp.xy*1.4+wp.z));' : ''}
 ${
   k === tiles
     ? `vec2 xy=wp.xz*vec2(.78,1.24);xy.x+=.5*mod(floor(xy.y),2.);
 vec2 edge=abs(fract(xy)-.5);float joint=max(edge.x,edge.y);
 float wet=1.-smoothstep(.0,1.58,abs(length(wp.xz)-8.4));
 diffuseColor.rgb*=.84+.2*hash(floor(xy))-.31*smoothstep(.463,.499,joint)-.31*wet;`
     : ''
 }
 ${k === 7 ? 'diffuseColor.rgb*=.41+clouds(wp.xz*1.45+wp.y*.067)+.19*noise(wp.xz*11.+wp.y);' : ''}
 ${
   k === 5
     ? `float petal=noise((wp.xz+wp.y*.61)*18.);
 diffuseColor.rgb*=.61+.38*noise(wp.xz*8.+wp.y*3.)+.23*smoothstep(.52,.66,petal);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.64,.39),.18*smoothstep(.67,.76,petal));`
     : ''
 }
 ${[0, 2, 6, 7].includes(k) ? 'diffuseColor.rgb*=.69+.27*noise((wp.xy+wp.z*.71)*4.)+.16*noise((wp.xz+wp.y)*51.);' : ''}`,
      )
      if (k === -1)
        s.fragmentShader = s.fragmentShader.replace(
          '#include <opaque_fragment>',
          `float rim=pow(1.0-max(0.0,dot(normal,normalize(vViewPosition))),3.7);
 outgoingLight+=rim*mix(vec3(.06,.2,.32),vec3(.34,.19,.076),smoothstep(-.67,.84,normal.x))*(.73+.27*normal.y);
 #include <opaque_fragment>`,
        )
      if (k === tiles)
        s.fragmentShader = s.fragmentShader
          .replace(
            '#include <roughnessmap_fragment>',
            '#include <roughnessmap_fragment>\nroughnessFactor-=.34*wet+.09*hash(floor(xy));',
          )
          .replace(
            '#include <normal_fragment_maps>',
            `#include <normal_fragment_maps>
 normal=normalize(normal+mat3(viewMatrix)*vec3(sign(fract(xy.x)-.5)*smoothstep(.434,.484,edge.x),0.,sign(fract(xy.y)-.5)*smoothstep(.434,.484,edge.y))*.28);`,
          )
      s.fragmentShader = s.fragmentShader.replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
 vec3 indirect;
 if(chart.x>=0.){indirect=texture2D(indirectAtlas,chart).rgb;reflectedLight.indirectDiffuse+=.31*texture2D(directAtlas,chart).rgb*diffuseColor.rgb;}
 else { indirect=texture(grid,((wp-vec3(-28.,.6,-36.8))/vec3(4.,3.,1.6)+.5)/vec3(15.,7.,39.)).rgb; }
 reflectedLight.indirectDiffuse+=bounce*indirect*diffuseColor.rgb*1.8;`,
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
    luminanceThreshold: 1.32,
    luminanceSmoothing: 0.26,
    intensity: 0.39,
  })
  const sharp = new Effect(
    'Detail',
    `uniform float amount;void mainImage(const in vec4 c,const in vec2 uv,out vec4 dst){
 vec3 blur=texture2D(inputBuffer,uv+vec2(texelSize.x,0.)).rgb+texture2D(inputBuffer,uv-vec2(texelSize.x,0.)).rgb+texture2D(inputBuffer,uv+vec2(0.,texelSize.y)).rgb+texture2D(inputBuffer,uv-vec2(0.,texelSize.y)).rgb;
 vec3 rgb=max(vec3(0.),c.rgb+(4.*c.rgb-blur)*amount);
 vec2 p=uv-.5;
 rgb*=1.-.26*smoothstep(.14,.54,dot(p,p));
 dst=vec4(rgb,c.a);}`,
    { uniforms: new Map([['amount', new T.Uniform(0.08)]]) },
  )
  const aa = new EffectPass(camera, new SMAAEffect())
  composer.addPass(new RenderPass(scene, camera))
  composer.addPass(
    new EffectPass(camera, bloom, new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC })),
  )
  composer.addPass(new EffectPass(camera, sharp))
  composer.addPass(aa)
  return { composer, bloom, sharp, aa }
}
