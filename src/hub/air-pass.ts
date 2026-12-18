import { arcadeGLSL } from './roofs.ts'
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
${arcadeGLSL}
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
  for(int i=0;i<7;i++){
    float t=(float(i)+.6)/7.;
    vec2 tap=st+px*round(dir*(1.5+t*t*span));
    vec3 v=atPixel(tap)-p;
    float r2=dot(v,v)+.000001;
    blocked+=max(0.,(dot(v,n)-.008)*inversesqrt(r2)-.085)*max(0.,1.-4.8*r2);
    dir=mat2(-.791,.612,-.612,-.791)*dir;
  }
  return min(.64,blocked*.43)*(1.-smoothstep(12.,28.,-p.z));
}
void main(){
  vec3 p=atPixel(st);
  float lengthToPixel=length(p);
  float shade=0.;
  if(contact&&-p.z<28.)shade=occlusion(p,1./vec2(textureSize(sceneZ,0)));
  float lit=0.,local=0.;
  if(shafts) {
    vec3 ray=p/max(.0001,lengthToPixel);
    float reach=min(lengthToPixel,41.);
    vec3 worldRay=mat3(eyeWorld)*ray;
    if(lamps>.001)for(int k=0;k<8;k++)local+=column(worldRay,glow[k],lengthToPixel,1.68);
    local*=air*lamps*(1.98+.36*blueHour);
    float cosine=clamp(dot(worldRay,toKey),-1.,1.);
    float phase=pow(max(0.,cosine),5.);
    const float anisotropy=.55;
    float mie=pow((1.-anisotropy)*(1.-anisotropy)/(1.+anisotropy*anisotropy-2.*anisotropy*cosine),1.5);
    float shaft=0.;
    float last=0.;
    float offset=fract(dot(gl_FragCoord.xy,vec2(.75487767,.56984029)));
    vec3 shadowRay=mat3(eyeShadow)*ray;
    vec3 origin=eyeWorld[3].xyz;
    bool arcade=abs(origin.x)>9. && abs(origin.z)<10. && origin.y<7.;
    int steps=arcade ? 18 : (reach < 12. ? 7 : 12);
    float invSteps=1./float(steps);
    for(int j=0;j<steps;j++){
      float fraction=(float(j)+1.)*invSteps;
      float next=reach*fraction*(.53+.47*fraction);
      float ds=next-last;
      float s=last+offset*ds;
      last=next;
      vec3 q=eyeShadow[3].xyz+shadowRay*s;
      if(all(greaterThan(q,vec3(0.)))&&all(lessThan(q,vec3(1.)))){
        float alt=eyeWorld[3].y+worldRay.y*s;
        vec2 quay=eyeWorld[3].xz+worldRay.xz*s;
        vec2 fall=vec2(abs(quay.x)-7.,quay.y+19.9);
        float spray=exp(-dot(fall,fall)*.129-max(0.,alt)*.72);
        float vault=0.;
        if(abs(quay.x)>9. && abs(quay.y)<10. && alt<6.8)
          vault=max(gardenCover(quay),cafeCover(quay))*(1.-smoothstep(4.,6.8,alt));
        float saltAir=exp(-.106*max(0.,alt)-s*.050);
        float density=saltAir*(.58+spray*4.8);
        float visibility=texture(keyShadow,q-vec3(0.,0.,.00022));
        shaft+=smoothstep(.12,.92,visibility)*vault*exp(-s*.075)*smoothstep(-.1,1.1,alt)*ds;
        // Thin, illuminated maritime haze: local to the lowest street and the
        // spray inlets. The sampled key shadow still gates every contribution.
        float lowAir=exp(-.67*max(0.,alt))*smoothstep(-1.6,-.2,alt);
        density+=blueHour*.69*lowAir*exp(-s*.043);
        lit+=visibility*density*ds;
      }
    }
    lit*=air*(.098+.56*phase+.25*blueHour*phase);
    lit+=air*shaft*(.35+1.55*phase+3.25*mie);
    lit=lit/(1.+lit*2.2);
  }
  gl_FragColor=vec4(lit,shade,local,-p.z);
}`
const compose=reconstruction+/* glsl */`
uniform sampler2D image, medium;
uniform vec3 beam;
void main(){
  vec4 c=texture2D(image,st);
  float z=-unproject[3].z/(unproject[2].w*texture2D(sceneZ,st).x*2.+unproject[3].w-unproject[2].w);
  ivec2 bounds=textureSize(medium,0)-1;
  vec2 g=st*vec2(bounds+1)-.5;
  ivec2 ctr=ivec2(floor(g));
  vec3 sum=vec3(0.);
  float count=.001;
  vec2 k=smoothstep(vec2(-.15),vec2(1.15),fract(g));
  float invSigma=1./(.035+.023*z);
  for(int i=0;i<=1;i++)for(int j=0;j<=1;j++){
    ivec2 tap=clamp(ctr+ivec2(i,j),ivec2(0),bounds);
    vec4 f=texelFetch(medium,tap,0);
    float dw=(z-f.a)*invSigma;
    float weight=(i==0 ? 1.-k.x : k.x)*(j==0 ? 1.-k.y : k.y);
    float w=weight/(1.+dw*dw*2.);
    count+=w;
    sum+=f.rgb*w;
  }
  sum/=count;
  float protect=smoothstep(.42,1.38,max(c.r,max(c.g,c.b)));
  c.rgb*=1.-sum.y*(1.-protect);
  vec3 haze=sum.x*beam+sum.z*vec3(1.,.405,.129);
  c.rgb+=haze*(1.-protect)*(1.-protect)/(1.+.72*max(haze.r,max(haze.g,haze.b)));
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
  override setSize(w:number,h:number){this.target.setSize(Math.ceil(w/2.5),Math.ceil(h/2.5))}
  override render(renderer:T.WebGLRenderer,src:T.WebGLRenderTarget,dst:T.WebGLRenderTarget){
    if(this.z.value)this.visibility.update(renderer,this.z.value)
    const eye=this.lens.position
    this.nearest.sort((a,b)=>a.distanceToSquared(eye)-b.distanceToSquared(eye))
    this.glow.forEach((g,i)=>g.copy(this.nearest[i]!))
    const shadow=this.key.shadow
    const u=this.field.uniforms
    this.shadowMatrix.multiplyMatrices(shadow.matrix,this.lens.matrixWorld)
    this.toKey.subVectors(this.key.position,this.key.target.position).normalize()
    this.tint.copy(this.key.color).multiplyScalar(this.key.intensity*.41)
    const warmth=T.MathUtils.smoothstep(this.key.color.r-this.key.color.b,0,.45)
    this.tint.g*=1-.045*warmth
    this.tint.b*=1-.13*warmth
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
