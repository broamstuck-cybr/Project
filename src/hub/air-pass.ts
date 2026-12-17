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
uniform float air;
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
  float lit=0.;
  if(shafts) {
    vec3 ray=p/max(.0001,lengthToPixel);
    float ds=min(lengthToPixel,46.)/24.;
    vec3 worldRay=mat3(eyeWorld)*ray;
    float phase=pow(max(0.,dot(worldRay,toKey)),5.);
    float offset=fract(dot(gl_FragCoord.xy,vec2(.75487767,.56984029)));
    for(int j=0;j<24;j++){
      float s=(float(j)+offset)*ds;
      vec3 pos=ray*s;
      vec3 q=(eyeShadow*vec4(pos,1.)).xyz;
      if(all(greaterThan(q,vec3(0.)))&&all(lessThan(q,vec3(1.)))){
        float alt=eyeWorld[3].y+worldRay.y*s;
        float density=exp(-.085*max(0.,alt)-s*.028);
        lit+=texture(keyShadow,q-vec3(0.,0.,.00022))*density;
      }
    }
    lit*=ds*air*(.085+.73*phase);
  }
  gl_FragColor=vec4(lit,shade,0.,-p.z);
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
  vec2 sum=vec2(0.);
  float count=.001;
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
    ivec2 tap=clamp(ctr+ivec2(i,j),ivec2(0),bounds);
    vec4 f=texelFetch(medium,tap,0);
    vec2 d=vec2(tap)-g;
    float dw=(z-f.a)/(.035+.023*z);
    float w=exp(-dot(d,d)*.98)/(1.+dw*dw);
    count+=w;
    sum+=f.rg*w;
  }
  sum/=count;
  float protect=smoothstep(.48,1.7,max(c.r,max(c.g,c.b)));
  c.rgb*=1.-sum.y*(1.-protect);
  c.rgb+=sum.x*beam*(1.-.85*protect);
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
  contact=true
  shafts=true
  density=.0114
  constructor(private lens:T.PerspectiveCamera,private key:T.DirectionalLight){
    super('Coastal air')
    this.needsDepthTexture=true
    const shared={sceneZ:this.z,unproject:{value:lens.projectionMatrixInverse}}
    this.field.uniforms={...shared,eyeWorld:{value:lens.matrixWorld},eyeShadow:{value:this.shadowMatrix},
      toKey:{value:this.toKey},keyShadow:{value:null},air:{value:0},contact:{value:true},shafts:{value:true}}
    this.gather.uniforms={...shared,medium:{value:this.target.texture},beam:{value:this.tint},image:{value:null}}
    this.fullscreenMaterial=this.field
  }
  override setDepthTexture(value:T.Texture|null){ this.z.value=value }
  override setSize(w:number,h:number){this.target.setSize(Math.ceil(w/2),Math.ceil(h/2))}
  override render(renderer:T.WebGLRenderer,src:T.WebGLRenderTarget,dst:T.WebGLRenderTarget){
    const shadow=this.key.shadow
    const u=this.field.uniforms
    this.shadowMatrix.multiplyMatrices(shadow.matrix,this.lens.matrixWorld)
    this.toKey.copy(this.key.position).normalize()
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
  override dispose(){this.target.dispose();this.field.dispose();this.gather.dispose()}
}
