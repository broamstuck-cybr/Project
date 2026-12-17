// Face order +X -X +Y -Y +Z -Z. Each layer is a separate cube face,
// so roughness filtering can never read an adjacent room's pixels.
export const roomGLSL = /* glsl */ `
uniform highp sampler2DArray rooms;
uniform float roomGain;
vec3 cubeUV(vec3 d,float layer){
  vec3 q=abs(d); vec2 uv;
  if(q.x>=max(q.y,q.z)){
    uv=vec2(-d.z*sign(d.x),-d.y)/q.x;
    layer+=d.x<0.?1.:0.;
  }else if(q.y>q.z){
    uv=vec2(d.x,d.z*sign(d.y))/q.y;
    layer+=d.y<0.?3.:2.;
  }else{
    uv=vec2(d.x*sign(d.z),-d.y)/q.z;
    layer+=d.z<0.?5.:4.;
  }
  return vec3(.5+.5*uv,layer);
}
vec4 roomSample(vec3 P,vec3 R,vec3 origin,vec3 extent,float face,float lod){
  vec3 D=P-origin;
  vec3 travel=(extent-sign(R)*D)/max(abs(R),vec3(.00001));
  vec3 dir=D+R*max(.1,min(min(travel.x,travel.y),travel.z));
  vec3 uv=cubeUV(dir,face);
  vec4 wall=textureLod(rooms,uv,lod);
  vec3 warm=textureLod(rooms,uv+vec3(0.,0.,24.),lod).rgb;
  return vec4(wall.rgb*mix(vec3(.34,.38,.57),vec3(1.1,1.,.96),day)*(1.-night*.48)+warm*lampPower,wall.a);
}
vec4 parallaxRooms(vec3 p,vec3 ray,float rough){
  float lod=clamp(rough*rough*8.,0.,5.);
  vec4 result=vec4(0.);
  float total=0.;
  for(int i=0;i<4;i++){
    vec3 center=i==0?vec3(0,1.6,1):i==1?vec3(-11,1.75,5):i==2?vec3(12,1.95,2):vec3(0,3.3,-15);
    vec3 extent=i==0?vec3(14,13,15):i==3?vec3(13,15,14):vec3(15,11,18);
    vec3 rel=abs((p-center)/extent);
    float w=1.-smoothstep(.05,1.,max(rel.x,max(rel.y,rel.z)));
    w*=w;
    if(w>.001){result+=w*roomSample(p,ray,center,extent,float(i*6),lod);total+=w;}
  }
  return result/max(total,.12);
}`
export const specularGLSL = /* glsl */ `
if(roomGain>.0 && roughnessFactor<.74){
  vec4 localIrr=parallaxRooms(wp,reflectedRay,roughnessFactor);
  float fres=pow(1.-viewCos,5.);
  vec3 F=mix(material.specularColorBlended,vec3(.94),fres);
  float strength=roomGain*(1.-smoothstep(.32,.74,roughnessFactor));
  reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,
    reflectedLight.indirectSpecular*(1.-localIrr.a)+F*localIrr.rgb, strength);
}
`
