import { T, plan, stone, bronze, wood, tiles } from './kit.ts'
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
  // Anisotropic tool marks. Fade before they become single-pixel glitter.
  float brushed=p.y*193.+.08*noise(p*5.4)+p.x*3.4;
  float marks=(hash(vec2(floor(brushed),floor(p.x*1.7)))-.5)*(1.-smoothstep(.2,1.27,fwidth(brushed)));
  roughnessFactor+=.127*marks;
  perturb=perturb*.12+v*.074*marks;
  `:kind===wood?`
  float ring=.5+.5*sin(196.*p.x+noise(vec2(p.x*9.,p.y*1.7))*24.);
  float plankSeam=1.-smoothstep(.003,.017,abs(fract(p.y*3.33+.5)-.5));
  float woodWick=1.-smoothstep(.02,.34+cloud*.18,abs(wp.y));
  diffuseColor.rgb*=(.75+.18*cloud+.49*grain+.086*ring*distanceFade)*(1.-.26*plankSeam*distanceFade);
  diffuseColor.rgb*=mix(vec3(1.),vec3(.68,.64,.60),woodWick*(1.-abs(g.y))*.55);
  roughnessFactor=clamp(.24+.44*baseSample.b+.08*grain+.18*plankSeam,.22,.86);
  perturb*=.69;
  `:`
  float flakeCell=noise(p*58.);
  float aggregate=(flakeCell-.5)*.085*distanceFade*(1.-smoothstep(.3,.9,max(fwidth(p.x),fwidth(p.y))*30.));
  diffuseColor.rgb*=.75+.145*cloud+.11*strata+(.42*grain+aggregate)*distanceFade;
  roughnessFactor=clamp(.34+.50*baseSample.b+.11*strata,.42,.88);
  perturb*=.58;
  float wick=1.-smoothstep(.03,.39+cloud*.28,abs(wp.y));
  diffuseColor.rgb*=mix(vec3(1.),vec3(.64,.68,.61),wick*(1.-abs(g.y)));
  ${kind===stone?`
  // Ashlar courses follow the support faces, including oblique stair buttresses.
  vec2 wall=vec2(dot(wp,u),wp.y);
  vec2 cell=wall/vec2(1.18,.42);
  cell.x+=.5*mod(floor(cell.y),2.);
  vec2 offset=fract(cell)-.5;
  vec2 edge=(.5-abs(offset))*vec2(1.18,.42)+.022*grain;
  float px=min(.095,.48*max(fwidth(wall.x),fwidth(wall.y)));
  float faces=(1.-smoothstep(.10,.39,abs(g.y)))*smoothstep(.5,1.25,wp.y);
  float weathering=noise(wall*vec2(3.6,.32)+.1*strata);
  float wallMortar=1.-smoothstep(.001-px,.013+px,min(edge.x,edge.y));
  float randomStone=hash(floor(cell))-.5;
  vec2 lip=sign(offset)*(1.-smoothstep(vec2(.004),vec2(.031+px),edge));
  perturb+=(u*lip.x+vec3(0,lip.y,0))*.29*faces*distanceFade;
  diffuseColor.rgb*=1.+faces*(.14*randomStone-.47*wallMortar-.16*smoothstep(.52,.95,weathering));
  float seep=wick*smoothstep(.49,.88,weathering+.15*grain+.26*wallMortar)*(1.-abs(g.y));
  float mineral=smoothstep(.84,.97,noise(wall*vec2(14.,.91)+strata*.265))*faces;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.046,.073,.037),seep*.65);
  diffuseColor.rgb*=1.-mineral*.165;
  // The stepping stones nearest the water carry a darker splash band.
  float splash=(1.-smoothstep(7.8,8.4,length(wp.xz)))*(1.-smoothstep(.048,.186,wp.y+.036*grain));
  diffuseColor.rgb*=1.-.49*splash;
  roughnessFactor=mix(roughnessFactor,.23,splash);
  // Paired meridian lines follow the actual width and rise of the Rift stairs.
  float side=abs(wp.x-${plan.rift.x.toFixed(3)});
  float along=wp.z-(${(plan.rift.z+5.3).toFixed(3)});
  float stairLength=${(plan.rift.deck/Math.tan(Math.PI*plan.rift.slope/180)).toFixed(5)};
  float height=${plan.rift.deck.toFixed(3)}*(1.-along/stairLength);
  float across=side/${(plan.rift.width*.5).toFixed(3)};
  float stair=step(0.,along)*step(along,stairLength+.058)*step(across,1.)*step(abs(height-wp.y),.247);
  float lineAA=clamp(fwidth(across)*.52,.0001,.032);
  float band=1.-smoothstep(.041-lineAA,.044+lineAA,abs(across-.806));
  float gilding=1.-smoothstep(.003-lineAA,.009+lineAA,abs(abs(across-.806)-.036));
  float block=fract(.79*wp.x+.5*mod(floor(wp.y*${(Math.ceil(plan.rift.deck/.18)/plan.rift.deck).toFixed(5)}+.5),2.));
  float tick=1.-smoothstep(.0-lineAA,.007+lineAA,min(block,1.-block));
  diffuseColor.rgb*=1.-.32*tick*stair;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.033,.072,.089),.84*band*stair);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.69,.34,.086),.93*gilding*stair);
  roughnessFactor=mix(roughnessFactor,.32,band*stair);
  metalnessFactor=mix(metalnessFactor,.68,gilding*stair);
  `:''}
  ${kind===tiles?`
  float variation;
  vec2 bevel;
  float grout=joints(wp.xz,micro.a,variation,bevel).x;
  float radius=length(wp.xz);
  float wet=1.-smoothstep(.02,.89,abs(radius-8.34));
  wet=max(wet,rainPools*smoothstep(.346,.576,poolField));
  wet*=smoothstep(.8,.97,g.y);
  diffuseColor.rgb*=mix(vec3(.84,.88,.91),vec3(1.03,1.,.94),variation);
  diffuseColor.rgb*=mix(vec3(1.),vec3(.41,.47,.51),wet);
  float wear=exp(-pow(abs(radius-11.89)*.84,2.))*smoothstep(.11,.81,cloud+grain*.19);
  float moss=grout*smoothstep(.54,.9,cloud+grain*.19+.24*wet)*(1.-wear);
  diffuseColor.rgb*=1.-grout*(.64+.18*wet)*distanceFade;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.034,.063,.027),moss*.59*distanceFade);
  roughnessFactor-=.16*wear;
  float polish=smoothstep(.49,.63,poolField);
  float mineralFlake=(micro.a-.5)*.08*distanceFade*wet*(1.-polish);
  roughnessFactor=mix(roughnessFactor-.12*variation,.29+.11*micro.b-.21*polish,wet)+mineralFlake;
  roughnessFactor=mix(roughnessFactor,.88,grout);
  perturb=(perturb+vec3(bevel.x,0.,bevel.y)*.66*distanceFade)*(1.-.71*wet);
  `:''}`}
  normal=normalize(normal+mat3(viewMatrix)*perturb);
  vec3 dx=dFdx(normal),dy=dFdy(normal);
  roughnessFactor=clamp(sqrt(roughnessFactor*roughnessFactor+min(.09,.26*(dot(dx,dx)+dot(dy,dy)))),.09,.96);
  `
}
