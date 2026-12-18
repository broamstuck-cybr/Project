import { HarborVisibility } from './visibility.ts'
import { Pass } from 'postprocessing'
import * as T from 'three'

// The light buffer stores a view ray integral, short-range contact and view
// depth. Never smear the sky's contribution across a railing or a face.
const vertexShader = /* glsl */`
varying vec2 st;
void main(){st=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}
`
const reconstruction=/* glsl */`
uniform sampler2D sceneZ;
uniform mat4 unproject;
varying vec2 st;
vec3 atPixel(vec2 uv){
  vec4 h=unproject*vec4(uv*2.-1.,texture2D(sceneZ,uv).x*2.-1.,1.);
  return h.xyz/h.w;
}
`
const integrate=reconstruction+/* glsl */`
uniform highp sampler2DShadow keyShadow;
uniform mat4 eyeWorld,eyeShadow;
uniform bool contact,shafts;
uniform vec3 toKey;
uniform float air,lamps,blueHour;
uniform vec3 glow[8];
float column(vec3 ray,vec3 center,float range,float radius){
  // Integrate a compact radial kernel along the visible chord, truncated
  // by the first solid surface instead of drawing glows through walls.
  vec3 delta=center-eyeWorld[3].xyz;
  float mid=dot(delta,ray);
  float d2=dot(delta,delta)-mid*mid;
  float h=sqrt(max(0.,radius*radius-d2));
  float lo=max(0.,mid-h)-mid,hi=min(range,mid+h)-mid;
  return max(0.,hi-lo)*max(0.,h*h-(hi*hi+hi*lo+lo*lo)/3.)/(radius*radius);
}
float occlusion(vec3 p,vec2 px){
  vec3 a=atPixel(st+vec2(px.x,0.))-p,b=p-atPixel(st-vec2(px.x,0.));
  vec3 c=atPixel(st+vec2(0.,px.y))-p,d=p-atPixel(st-vec2(0.,px.y));
  vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d)+vec3(0.,0.,1.e-8));
  float blocked=0.;
  float span=clamp(.24/(-p.z*unproject[1][1]*px.y),4.,62.);
  // A deterministic disk keeps static surfaces stable during a camera hold.
  vec2 dir=vec2(.91,.414);
  for(int i=0;i<14;i++){
    float t=(float(i)+.6)/14.;
    vec2 tap=st+px*round(dir*(1.5+t*t*span));
    vec3 v=atPixel(tap)-p;
    float r2=dot(v,v)+.000001;
    blocked+=max(0.,(dot(v,n)-.008)*inversesqrt(r2)-.085)*max(0.,1.-4.8*r2);
    dir=mat2(-.791,.612,-.612,-.791)*dir;
  }
  return min(.51,blocked*.169)*(1.-smoothstep(12.,28.,-p.z));
}
void main(){
  vec3 p=atPixel(st);
  float lengthToPixel=length(p);
  float shade=0.;
  if(contact&&-p.z<28.)shade=occlusion(p,1./vec2(textureSize(sceneZ,0)));
  float lit=0.,local=0.;
  if(shafts) {
    vec3 ray=p/max(.0001,lengthToPixel);
    float ds=min(lengthToPixel,46.)/24.;
    vec3 worldRay=mat3(eyeWorld)*ray;
    for(int k=0;k<8;k++)local+=column(worldRay,glow[k],lengthToPixel,1.68);
    local*=air*lamps*(1.98+.36*blueHour);
    float phase=pow(max(0.,dot(worldRay,toKey)),5.);
    float offset=fract(dot(gl_FragCoord.xy,vec2(.75487767,.56984029)));
    for(int j=0;j<24;j++){
      float s=(float(j)+offset)*ds;
      vec3 pos=ray*s;
      vec3 q=(eyeShadow*vec4(pos,1.)).xyz;
      if(all(greaterThan(q,vec3(0.)))&&all(lessThan(q,vec3(1.)))){
        float alt=eyeWorld[3].y+worldRay.y*s;
        vec2 quay=eyeWorld[3].xz+worldRay.xz*s;
        vec2 fall=vec2(abs(quay.x)-7.,quay.y+19.9);
        float spray=exp(-dot(fall,fall)*.129-max(0.,alt)*.72);
        float density=exp(-.085*max(0.,alt)-s*.028)*(1.+spray*4.7);
        // Thin, illuminated maritime haze: local to the lowest street and the
        // spray inlets. The sampled key shadow still gates every contribution.
        float lowAir=exp(-.67*max(0.,alt))*smoothstep(-1.6,-.2,alt);
        density+=blueHour*.69*lowAir*exp(-s*.043);
        lit+=texture(keyShadow,q-vec3(0.,0.,.00022))*density;
      }
    }
    lit*=ds*air*(.085+(.73+.23*blueHour)*phase);
  }
  gl_FragColor=vec4(lit,shade,local,-p.z);
}`
const compose=reconstruction+/* glsl */`
uniform sampler2D image, medium;
uniform vec3 beam;
void main(){
  vec4 c=texture2D(image,st);
  float z=-atPixel(st).z;
  ivec2 bounds=textureSize(medium,0)-1;
  vec2 g=st*vec2(bounds+1)-.5;
  ivec2 ctr=ivec2(round(g));
  vec3 sum=vec3(0.);
  float count=.001;
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
    ivec2 tap=clamp(ctr+ivec2(i,j),ivec2(0),bounds);
    vec4 f=texelFetch(medium,tap,0);
    vec2 d=vec2(tap)-g;
    float dw=(z-f.a)/(.035+.023*z);
    float w=exp(-dot(d,d)*.98)/(1.+dw*dw);
    count+=w;
    sum+=f.rgb*w;
  }
  sum/=count;
  float protect=smoothstep(.48,1.7,max(c.r,max(c.g,c.b)));
  c.rgb*=1.-sum.y*(1.-protect);
  c.rgb+=(sum.x*beam+sum.z*vec3(1.,.405,.129))*(1.-.85*protect);
  gl_FragColor=c;
}`

export class CoastalAirPass extends Pass {
  private target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
  private field=new T.ShaderMaterial({vertexShader,fragmentShader:integrate,depthTest:false,depthWrite:false})
  private gather=new T.ShaderMaterial({vertexShader,fragmentShader:compose,depthTest:false,depthWrite:false})
  private z={value:null as T.Texture|null}
  private shadowMatrix=new T.Matrix4()
  private toKey=new T.Vector3()
  private tint=new T.Color()
  readonly visibility:HarborVisibility
  contact=true
  shafts=true
  density=.0114
  private nearest:T.Vector3[]
  private glow=Array.from({length:8},()=>new T.Vector3())
  constructor(private lens:T.PerspectiveCamera,private key:T.DirectionalLight,points:number[][],lampPower:{value:number},blueHour:{value:number}={value:0}){
    super('Coastal air')
    this.visibility=new HarborVisibility(lens)
    this.nearest=points.map(p=>new T.Vector3().fromArray(p))
    this.needsDepthTexture=true
    const shared={sceneZ:this.z,unproject:{value:lens.projectionMatrixInverse}}
    this.field.uniforms={...shared,eyeWorld:{value:lens.matrixWorld},eyeShadow:{value:this.shadowMatrix},
      glow:{value:this.glow},lamps:lampPower,blueHour,toKey:{value:this.toKey},keyShadow:{value:null},air:{value:0},contact:{value:true},shafts:{value:true}}
    this.gather.uniforms={...shared,medium:{value:this.target.texture},beam:{value:this.tint},image:{value:null}}
    this.fullscreenMaterial=this.field
  }
  override setDepthTexture(value:T.Texture|null){ this.z.value=value }
  override setSize(w:number,h:number){this.target.setSize(Math.ceil(w/2),Math.ceil(h/2))}
  override render(renderer:T.WebGLRenderer,src:T.WebGLRenderTarget,dst:T.WebGLRenderTarget){
    if(this.z.value)this.visibility.update(renderer,this.z.value)
    const eye=this.lens.position
    this.nearest.sort((a,b)=>a.distanceToSquared(eye)-b.distanceToSquared(eye))
    this.glow.forEach((g,i)=>g.copy(this.nearest[i]!))
    const shadow=this.key.shadow
    const u=this.field.uniforms
    this.shadowMatrix.multiplyMatrices(shadow.matrix,this.lens.matrixWorld)
    this.toKey.subVectors(this.key.position,this.key.target.position).normalize()
    this.tint.copy(this.key.color).multiplyScalar(this.key.intensity*.53)
    u.keyShadow!.value=shadow.map?.depthTexture??null
    u.contact!.value=this.contact
    u.shafts!.value=this.shafts&&renderer.shadowMap.enabled&&!!shadow.map
    u.air!.value=this.density
    this.fullscreenMaterial=this.field
    renderer.setRenderTarget(this.target)
    renderer.render(this.scene,this.camera)
    this.gather.uniforms.image!.value=src.texture
    this.fullscreenMaterial=this.gather
    renderer.setRenderTarget(this.renderToScreen?null:dst)
    renderer.render(this.scene,this.camera)
  }
  override dispose(){this.visibility.dispose();this.target.dispose();this.field.dispose();this.gather.dispose()}
}
