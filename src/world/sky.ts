import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'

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

export function sky(scene:T.Scene, random:()=>number) {
  const dome=new T.Mesh(new T.SphereGeometry(200,48,24), new T.ShaderMaterial({
    side:T.BackSide, depthWrite:false, vertexShader,fragmentShader:noise+`
    varying vec3 wp;
    void main(){
      vec3 v=normalize(wp-cameraPosition);
      float d=distance(v,normalize(vec3(.018,.298,-1.)));
      vec2 q=v.xz/max(.085,v.y+.07);
      float f=fb(q*vec2(2.,4.));
      vec3 air=mix(vec3(.079,.23,.42),vec3(.002,.011,.05),smoothstep(-.045,.40,v.y));
      float clouds=smoothstep(.37,.77,f);
      vec3 c=air+vec3(.042,.12,.24)*clouds*(.23+.43*exp(-max(0.,v.y)*4.));
      c+=vec3(.30,.62,1.0)*(.35+clouds*2.)*exp(-d*6.);
      c+=vec3(.27,.61,1.)*pow(max(0.,1.-abs(d-.099)*6.),8.);
      float disk=1.-smoothstep(.097,.099,d);
      float crater=fb(v.xy*42.)*.6+fb(v.xy*153.)*.4;
      c=mix(c,vec3(.62,1.11,1.73)*(.14+3.3*crater*crater+.6*smoothstep(.085,.098,d)),disk);
      c+=step(.998,h(floor(vec2(atan(v.x,v.z),asin(v.y))*666.)))*.45*smoothstep(.13,.42,v.y);
      gl_FragColor=vec4(c,1.);
    }`}))
  dome.renderOrder=-100
  scene.add(dome)

  // Displaced rings of triangular ridges surround the camera, including the reverse view.
  for(let layer=0;layer<4;layer++){
    const xyz:number[]=[], index:number[]=[]
    const N=440, M=24, radius=32+layer*21
    const peaks=Array.from({length:46},()=>random()**2)
    for(let i=0;i<=N;i++){
      const a=2*Math.PI*i/N
      const t=(i%N)*peaks.length/N
      const p=Math.floor(t)
      const ridge=T.MathUtils.lerp(peaks[p]!,peaks[(p+1)%peaks.length]!,t-p)
      const top=(.052+layer*.035+ridge*.142+random()*.026)*radius
      const r=radius*(1+.06*Math.cos(17*a)+.1*Math.sin(9*a))
      for(let j=0;j<=M;j++){
        const u=j/M, rr=r-(.19+.04*Math.sin(71*a))*radius*u+random()*.013*radius
        xyz.push(Math.sin(a)*rr,top*(1-u)-u*11+(random()-.5)*radius*.025,Math.cos(a)*rr)
        if(i*j){ const k=i*(M+1)+j;index.push(k,k-1,k-M-2,k,k-M-2,k-M-1) }
      }
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    geo.setIndex(index)
    geo.computeVertexNormals()
    const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{tier:{value:layer}},vertexShader:vertexShader.replace('void main(){','varying vec3 norm; void main(){norm=normal;'),
      fragmentShader:noise+`
      varying vec3 norm,wp;uniform float tier;
      void main(){
        vec3 nn=normalize(norm);if(nn.y<0.)nn=-nn;
        float y=wp.y/length(wp.xz);
        float stone=.25+.75*fb(wp.xy*1.25+wp.zy);
        float frost=smoothstep(.05,.18,y)*smoothstep(.2,.91,nn.y*stone);
        vec3 rock=vec3(.005,.018,.047)+vec3(.11,.23,.35)*(max(0.,dot(nn,normalize(vec3(-.7,.48,-.5))))*stone+.6*frost);
        float mist=clamp(.07*tier+.76*exp(-max(y,0.)*17.),.0,.97);
        gl_FragColor=vec4(mix(rock,vec3(.115,.32,.52),mist),1.);
      }`})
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
