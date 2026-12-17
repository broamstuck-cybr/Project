import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { haze,ledge,pineLine } from './valley.ts'

const noise = `
float h(vec2 p) {
  vec3 q=fract(vec3(p.xyx)*.1031);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float n(vec2 p){
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);
}
float fb(vec2 p){
 return n(p)*.53+n(p*2.1)*.25+n(p*4.3)*.13+n(p*8.6)*.06+n(p*16.9)*.03;
}`
const vertexShader=`
varying vec3 wp;
void main(){
  wp=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`

export function sky(scene:T.Scene, random:()=>number,rock:T.MeshStandardMaterial) {
  const dome=new T.Mesh(new T.SphereGeometry(200,48,24), new T.ShaderMaterial({
    side:T.BackSide, depthWrite:false, vertexShader,fragmentShader:noise+`
    varying vec3 wp;
    void main(){
      vec3 v=normalize(wp-cameraPosition);
      float d=distance(v,normalize(vec3(.018,.298,-1.)));
      vec2 q=v.xz/max(.085,v.y+.07);
      float f=fb(q*vec2(1.77,4.)+1.42*fb(q*vec2(1.8,2.6)));
      f+=.21*(fb(v.xy*25.+v.zz*12.)-.5);
      vec3 air=mix(vec3(.072,.17,.28),vec3(.011,.022,.053),smoothstep(-.045,.40,v.y));
      float clouds=smoothstep(.38,.72,f);
      vec3 c=air+vec3(.042,.12,.24)*clouds*(.23+.43*exp(-max(0.,v.y)*4.));
      c+=vec3(.27,.39,.61)*(.21+clouds*.93)*exp(-d*5.3);
      c+=vec3(.09,.14,.24)*exp(-abs(f-.57)*28.)*exp(-3.6*d);
      c+=vec3(.28,.45,.72)*pow(max(0.,1.-abs(d-.076)*6.),8.);
      float disk=1.-smoothstep(.074,.076,d);
      float crater=fb(v.xy*42.)*.6+fb(v.xy*153.)*.4;
      c=mix(c,vec3(.89,1.04,1.43)*(.147+3.55*crater*crater+.76*smoothstep(.067,.076,d)),disk);
      c+=step(.9994,h(floor(vec2(atan(v.x,v.z),asin(v.y))*666.)))*.24*smoothstep(.13,.42,v.y);
      gl_FragColor=vec4(c,1.);
    }`}))
  dome.renderOrder=-100
  scene.add(dome)

  // Displaced rings of triangular ridges surround the camera, including the reverse view.
  for(let layer=0;layer<4;layer++){
    const xyz:number[]=[], index:number[]=[],uv:number[]=[]
    const line:T.Vector3[]=[]
    const N=440, M=24, radius=32+layer*21
    const peaks=Array.from({length:46},()=>random()**2)
    for(let i=0;i<=N;i++){
      const a=2*Math.PI*i/N
      const t=(i%N)*peaks.length/N
      const p=Math.floor(t)
      const ridge=T.MathUtils.lerp(peaks[p]!,peaks[(p+1)%peaks.length]!,t-p)
      const profile=.052+layer*.035+ridge*.142+random()*.014
      const top=ledge(layer,i/N,profile)*radius
      const r=radius*(1+.06*Math.cos(17*a)+.1*Math.sin(9*a))
      for(let j=0;j<=M;j++){
        const u=j/M, rr=r-(.19+.04*Math.sin(71*a))*radius*u+random()*.013*radius
        const h=top*(1-u)-u*11+(random()-.5)*radius*(layer<2?.005:.018)
        const v=i===N?new T.Vector3().fromArray(xyz,j*3):new T.Vector3(Math.sin(a)*rr,h,Math.cos(a)*rr)
        if(j===0)line.push(v)
        xyz.push(v.x,v.y,v.z)
        uv.push(i/N*Math.round(2*Math.PI*radius/5.8),v.y/6.3+u*.59)
        if(i*j){ const k=i*(M+1)+j;index.push(k,k-1,k-M-2,k,k-M-2,k-M-1) }
      }
    }
    const geo=new T.BufferGeometry()
    if(layer<2)pineLine(scene,layer,line)
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setIndex(index)
    geo.computeVertexNormals()
    const mat=rock.clone()
    mat.color.setHex(0x64778a)
    mat.normalScale.setScalar(1.42)
    mat.side=T.DoubleSide
    // Keep the profiled mountain rings truly three-dimensional and let
    // the same CC0 mossy-rock PBR maps receive actual grazing illumination.
    haze(mat)
    scene.add(new T.Mesh(geo,mat))
  }
}

export function rainwater(scene:T.Scene,z=0,elevation=0) {
  const water=new Reflector(new T.PlaneGeometry(10,z?.44:28),{textureWidth:z?512:1024, textureHeight:z?288:576, clipBias:.0003,multisample:0,
    shader:{name:'Rainwater',uniforms:{color:{value:null},textureMatrix:{value:null},tDiffuse:{value:null}},
    vertexShader:`uniform mat4 textureMatrix;varying vec4 screen;varying vec3 wp;
    void main(){screen=textureMatrix*vec4(position,1.);wp=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
    fragmentShader:noise+`
      uniform float wind;uniform sampler2D tDiffuse;varying vec4 screen;varying vec3 wp;
      void main(){
        vec2 p=wp.xz;
        float edge=fb(p*vec2(.72,1.17))+.075*n(p*15.)+.04*n(p*44.);
        float pool=length((p-vec2(-2.62,-2.65))*vec2(.73,1.22));
        float wet=max((wp.y>.1?.482:.524)-edge, .69-pool*.59+.64*(.49-edge));
        if(wet<=0. || abs(p.x)>4.55 || (p.y>6.76&&wp.y<.1)) discard;
        vec3 v=normalize(cameraPosition-wp);
        float fresnel=.035+.965*pow(1.-max(v.y,0.),5.);
        float rings=length(p-vec2(.48,-3.5));
        float wave=sin(rings*103.-wind*3.)*.002*exp(-rings*3.);
        vec2 jitter=(vec2(n(p*13.+wind*.8),n(p*vec2(20.,66.)-wind*.67))-.5)*.0017+wave;
        vec3 r=texture2D(tDiffuse,screen.xy/screen.w+jitter).rgb;
        gl_FragColor=vec4(r*.91+vec3(.007,.016,.026),smoothstep(.0,.026,wet)*(.65+.31*fresnel));
      }`}})
  water.rotation.x=-Math.PI/2
  water.position.set(0,elevation+.017,z)
  const shader=water.material as T.ShaderMaterial
  shader.uniforms.wind={value:0}
  shader.transparent=true
  shader.depthWrite=false
  water.renderOrder=2
  scene.add(water)
  return water
}
