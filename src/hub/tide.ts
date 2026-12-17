import { T } from './kit.ts'
import { rainfall } from './wet-mask.ts'

// xy = surface contact in XZ, z = time in seconds, w = impulse amplitude.
const impulses = Array.from({length:8},()=>new T.Vector4(0,0,-100,0))
export const hydrology={
  impacts:{value:impulses}, precipitation:{value:0}, transmission:{value:1}, sunRay:{value:new T.Vector3()},
  waterPower:{value:1}, refractGain:{value:1},
}
export function wetFoot(x:number,z:number,wet:number) {
  const r=Math.hypot(x,z)
  if(r<8.23){
    // Dry top faces of the four stepping-stone paths.
    const u=(x+z)*Math.SQRT1_2,v=(x-z)*Math.SQRT1_2
    const radial=Math.max(Math.abs(u),Math.abs(v))
    const j=Math.round((radial-3.74)/.984)
    if(j>=0&&j<5 && Math.abs(radial-3.74-.984*j)<.409
        && Math.abs((Math.abs(u)>Math.abs(v)?v*Math.sign(u):-u*Math.sign(v))-.23*(j%2))<.625)return 0
    return 1
  }
  return r>8.55&&r<13.91&&wet>0&&rainfall(x,z)>.523?.51*wet:0
}
export function footsteps(){
  let last=new T.Vector3(),valid=false,airborne=false,distance=0,cursor=0
  return (point:T.Vector3, onFoot:boolean, height:number, wet:number,t:number)=>{
    const step=last.distanceTo(point),landed=airborne&&height<=.015
    airborne=height>.015
    const walking=valid&&onFoot&&step<1.5&&point.y<.09
    distance=walking&&!airborne?distance+step:0
    valid=onFoot
    const dx=point.x-last.x,dz=point.z-last.z
    last.copy(point)
    if(!walking||airborne||(!landed&&distance<.62))return 0
    distance=0
    const offset=(cursor%2?.106:-.106)/Math.max(.01,step)
    const x=point.x+dz*offset,z=point.z-dx*offset
    const strength=wetFoot(x,z,wet)
    if(strength)impulses[cursor%8]!.set(x,z,t,strength*(landed?1.7:1))
    cursor++
    return strength?2:1
  }
}

export const waveGLSL=/* glsl */`
uniform vec4 impacts[8];
uniform float precipitation, transmission, waterPower, refractGain;
uniform vec3 sunRay;
uniform sampler2D bedSky;
vec3 drops(vec2 pt,float now){
  vec3 result=vec3(0.);
  for(int j=0;j<8;j++){
    vec4 hit=impacts[j];
    float age=now-hit.z;
    if(age<0. || age>1.55 || hit.w<.001)continue;
    vec2 d=pt-hit.xy;
    float r=length(d);
    float ring=r-1.62*age;
    float force=exp(-abs(ring)*6.8-age*1.32)*hit.w*(1.-smoothstep(1.,1.55,age));
    result+=vec3(d/max(r,.001)*cos(ring*47.),.24+.65*max(0.,cos(ring*47.)))*force;
  }
  if(precipitation>.0){
    for(int j=0;j<2;j++){
      vec2 q=pt*(2.13+float(j)*1.8)+float(j)*.37;
      float cycle=now*1.74+hash(floor(q))*19.;
      float age=fract(cycle);
      vec2 key=floor(q)+floor(cycle)*.781;
      vec2 off=fract(q)-.5+.224*(vec2(hash(key),hash(key+71.))-.5);
      float r=length(off),wave=r-.378*age;
      float mask=exp(-abs(wave)*28.)*pow(1.-age,1.42)*precipitation;
      result+=vec3(off/max(.002,r)*cos(wave*66.)*.48,.21)*mask;
    }
  }
  return result;
}
// Map the refracted sun footprint through the wave-slope Jacobian. Bright
// filaments track the same crests that perturb the architectural reflection.
float focusing(vec2 st,float t,float depth){
  vec2 down=st+sunRay.xz*depth;
  vec3 phase=vec3(dot(down,vec2(13.,23.)),dot(down,vec2(-27.,8.)),dot(down,vec2(9.,-17.)))+
    vec3(1.41,-1.84,1.26)*t+4.1*noise(down*2.7+t*.061);
  vec3 c=cos(phase)*vec3(.46,.51,.31);
  float xx=.26*c.x+.92*c.y+.22*c.z;
  float zz=.74*c.x+.08*c.y+.78*c.z;
  float xz=.44*c.x-.27*c.y-.41*c.z;
  float det=(1.-1.38*xx)*(1.-1.38*zz)-1.91*xz*xz;
  return clamp(.31/(.09+abs(det)),.16,2.7);
}
vec3 tessera(vec2 p,vec3 view,vec3 n,float now,float day,float night,float swell){
  vec3 ray=refract(-view,n,1./1.333);
  float opticalPath=.024/max(.01,-ray.y);
  vec2 st=p+ray.xz*opticalPath*refractGain;
  float r=length(st);
  float angle=atan(st.y,st.x);
  vec2 uv=mat2(.707,.707,-.707,.707)*st*4.4;
  vec2 joints=abs(fract(uv)-.5);
  float grit=hash(floor(uv));
  float aa=min(.14,max(fwidth(uv.x),fwidth(uv.y))*.5);
  float grout=smoothstep(.451-aa,.49+aa,max(joints.x,joints.y));
  float disk=abs(r-5.44);
  float petal=abs(disk-.79*pow(abs(cos(12.*angle)),.74));
  float band=min(abs(disk-.99),min(abs(r-7.48),abs(r-3.59)));
  float trim=1.-smoothstep(.014,.034+aa*.19,min(petal,band));
  vec3 pigment=mix(vec3(.015,.081,.103),vec3(.031,.155,.149),.46*grit+.54*swell);
  pigment=mix(pigment,vec3(.43,.246,.075),trim*(.32+.31*grit));
  float patina=noise(st*6.+swell)+.33*noise(st*38.);
  pigment*=.79+.32*patina;
  pigment=mix(pigment,vec3(.073,.133,.092),.29*smoothstep(.82,1.19,patina));
  float mask=texture2D(bedSky,vec2(0.,.5)+(st+vec2(32.,38.))/vec2(64.,128.)).r;
  float shafts=focusing(st,now,opticalPath)*transmission*waterPower*mask;
  vec3 incoming=mix(vec3(.204,.25,.39),vec3(.59,.93,.95),day);
  vec3 bed=pigment*(1.-.49*grout)*(incoming+shafts*vec3(.68,1.08,1.12)*(.09+.91*day))*(1.-night*.58);
  vec3 atten=exp(-vec3(8.9,3.6,2.47)*opticalPath);
  return bed*atten+(1.-atten)*vec3(.013,.075,.114);
}`
