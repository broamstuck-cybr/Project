import { T, stone, bronze, wood, tiles } from './kit.ts'
import stoneURL from '../../assets/textures/pbr/sanctuary_detail/detail_stone.webp?url'
import cedarURL from '../../assets/textures/pbr/sanctuary_detail/detail_wood.webp?url'

export async function loadFinishes() {
  const loader=new T.TextureLoader()
  const [marble,timber]=await Promise.all([stoneURL,cedarURL].map(url=>loader.loadAsync(url)))
  for(const tex of [marble!,timber!]){
    tex.wrapS=tex.wrapT=T.RepeatWrapping
    tex.anisotropy=8
    tex.colorSpace=T.NoColorSpace
  }
  return (kind:number)=>({value:kind===wood?timber!:marble!})
}

export const finishGLSL=(kind:number)=>{
  if(![stone,bronze,wood,tiles].includes(kind))return ''
  return /* glsl */`
  vec3 g=inverseTransformDirection(normal,viewMatrix);
  vec3 axis=abs(g);
  vec3 u=axis.y>max(axis.x,axis.z)?vec3(1,0,0):
         (axis.x>axis.z?vec3(0,0,-sign(g.x)):vec3(sign(g.z),0,0));
  vec3 v=normalize(cross(g,u)); u=cross(v,g);
  vec2 p=vec2(dot(wp,u),dot(wp,v));
  float distanceFade=1.-smoothstep(14.,46.,length(cameraPosition-wp));
  vec2 tex=p*${kind===wood?'vec2(.36,.26)':kind===bronze?'vec2(.53,2.1)':'vec2(.46)'};
  vec4 baseSample=texture2D(relief,tex);
  mat2 turn=mat2(.8,.6,-.6,.8);
  vec4 micro=texture2D(relief,turn*tex*5.3);
  vec2 detailNormal=(baseSample.xy-.502)*2.0+transpose(turn)*(micro.xy-.502)*.56;
  float grain=(baseSample.a-.5)+.38*(micro.a-.5);
  vec3 perturb=(u*detailNormal.x+v*detailNormal.y)*distanceFade;
  float strata=noise(vec2(p.x*1.43,p.y*17.+noise(p*2.)*2.));
  float cloud=noise(p*.97+wp.y*.41);
  ${kind===bronze?`
  float patina=smoothstep(.61,.89,.65*cloud+.24*baseSample.a+.22*strata);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.093,.164,.146),.54*patina);
  roughnessFactor=.24+.27*patina+.16*baseSample.b;
  perturb*=.12;
  `:kind===wood?`
  float ring=.5+.5*sin(196.*p.x+noise(vec2(p.x*9.,p.y*1.7))*24.);
  diffuseColor.rgb*=.75+.18*cloud+.49*grain+.086*ring*distanceFade;
  roughnessFactor=.31+.44*baseSample.b;
  perturb*=.67;
  `:`
  diffuseColor.rgb*=.75+.145*cloud+.11*strata+.42*grain*distanceFade;
  roughnessFactor=clamp(.36+.51*baseSample.b+.11*strata,.46,.88);
  perturb*=.56;
  float wick=1.-smoothstep(.03,.39+cloud*.28,abs(wp.y));
  diffuseColor.rgb*=mix(vec3(1.),vec3(.64,.68,.61),wick*(1.-abs(g.y)));
  ${kind===tiles?`
  vec2 pitch=vec2(1.32,.83);
  vec2 xy=wp.xz/pitch;
  xy.x+=.5*mod(floor(xy.y),2.);
  float variation=hash(floor(xy));
  float radius=length(wp.xz);
  vec2 delta=fract(xy)-.5;
  vec2 joint=(.5-abs(delta))*pitch-.013*(micro.a-.38)-.006*variation;
  float aa=min(.052,.55*max(fwidth(wp.x),fwidth(wp.z)));
  float inset=min(joint.x,joint.y);
  float grout=1.-smoothstep(.003-aa,.012+aa,inset);
  vec2 bevel=(1.-smoothstep(vec2(.005),vec2(.031+aa),joint))*sign(delta);
  float wet=1.-smoothstep(.02,.89,abs(radius-8.34));
  wet=max(wet,rainPools*smoothstep(.389,.592,poolField)*(1.-smoothstep(13.72,14.,radius)));
  diffuseColor.rgb*=mix(vec3(.84,.88,.91),vec3(1.03,1.,.94),variation);
  diffuseColor.rgb*=mix(vec3(1.),vec3(.41,.47,.51),wet);
  diffuseColor.rgb*=1.-grout*.57*distanceFade;
  roughnessFactor=mix(roughnessFactor-.12*variation,.12+.07*micro.b,wet);
  perturb=(perturb+vec3(bevel.x,0.,bevel.y)*.57*distanceFade)*(1.-.71*wet);
  `:''}`}
  normal=normalize(normal+mat3(viewMatrix)*perturb);
  vec3 dx=dFdx(normal),dy=dFdy(normal);
  roughnessFactor=clamp(sqrt(roughnessFactor*roughnessFactor+min(.09,.26*(dot(dx,dx)+dot(dy,dy)))),.09,.96);
  `
}
