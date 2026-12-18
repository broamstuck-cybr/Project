import { T, plan, stone, bronze, wood, tiles, glass, atlas } from './kit.ts'
import stoneURL from '../../assets/textures/pbr/sanctuary_detail/detail_stone.webp?url'
import cedarURL from '../../assets/textures/pbr/sanctuary_detail/detail_wood.webp?url'

import alloyURL from '../../assets/textures/pbr/sanctuary_detail/detail_alloy.webp?url'
import saltURL from '../../assets/textures/pbr/sanctuary_detail/detail_salt.webp?url'

export async function loadFinishes() {
  const loader=new T.TextureLoader()
  const [marble,timber,alloy,salt]=await Promise.all([stoneURL,cedarURL,alloyURL,saltURL].map(url=>loader.loadAsync(url)))
  for(const tex of [marble!,timber!,alloy!,salt!]){
    tex.wrapS=tex.wrapT=T.RepeatWrapping
    tex.anisotropy=8
    tex.colorSpace=T.NoColorSpace
  }
  return {salt:{value:salt!}, detail:(kind:number)=>({value:kind===wood?timber!:kind===bronze?alloy!:marble!})}
}

export const finishGLSL=(kind:number)=>{
  if(![stone,bronze,wood,tiles,glass].includes(kind))return ''
  return /* glsl */`
  vec3 g=inverseTransformDirection(normal,viewMatrix);
  vec3 axis=abs(g);
  vec3 viewRay=cameraPosition-wp;
  vec3 u=axis.y>max(axis.x,axis.z)?vec3(1,0,0):
         (axis.x>axis.z?vec3(0,0,-sign(g.x)):vec3(sign(g.z),0,0));
  vec3 v=axis.y>max(axis.x,axis.z)?vec3(0,0,-sign(g.y)):vec3(0,1,0);
  vec2 p=vec2(dot(wp,u),dot(wp,v));
  float distanceFade=1.-smoothstep(14.,46.,length(viewRay));
  vec2 tex=p*${kind===wood?'vec2(.54,.26)':kind===bronze?'vec2(.74,1.3)':'vec2(.46)'};
  vec4 baseSample=texture2D(relief,tex);
  mat2 turn=mat2(.8,.6,-.6,.8);
  vec4 micro=texture2D(relief,turn*tex*5.3);
  vec2 detailNormal=(baseSample.xy-.502)*2.0+transpose(turn)*(micro.xy-.502)*.56;
  float grain=(baseSample.a-.5)+.38*(micro.a-.5);
  vec3 perturb=(u*detailNormal.x+v*detailNormal.y)*distanceFade;
  vec2 runoff=vec2(wp.x+.71*wp.z,wp.y);
  float strata=noise(vec2(p.x*1.43,p.y*17.+noise(p*2.)*2.));
  float cloud=noise(p*.97+wp.y*.41);
  vec2 saltUV=turn*p*.378+.087*cloud;
  vec4 crust=texture2D(salt,saltUV);
  float drips=texture2D(salt,runoff*vec2(.93,.092)+.029*crust.a).a;
  float chips=clamp(.44*crust.a+.25*cloud+.22*drips+.09*strata,0.,1.);
  float foot=1.-smoothstep(.11,.93,abs(wp.y)+.35*(crust.a-.5));
  float shelterLine=foot*(1.-abs(g.y));
  float grit=1.-smoothstep(.22,.54,chips);
  float saltBloom=smoothstep(.54,.77,chips);
  float edgeWear=0.;
  vec3 edgeN=vec3(0.);
  ${kind===stone||kind===wood||kind===tiles?`
  // WHY: Preserve the original lightmap charts and recover real metres per UV at the fragment.
  vec2 atlasCoord=chart*${atlas.toFixed(1)};
  vec2 phase=mod(atlasCoord,8.)-4.;
  vec3 sx=dFdx(wp),sy=dFdy(wp);
  vec2 qx=dFdx(atlasCoord),qy=dFdy(atlasCoord);
  float det=qx.x*qy.y-qx.y*qy.x;
  vec3 du=(sx*qy.y-sy*qx.y)*sign(det)/max(abs(det),.0000001);
  vec3 dv=(sy*qx.x-sx*qy.x)*sign(det)/max(abs(det),.0000001);
  vec2 span=max(vec2(length(du),length(dv)),vec2(.0001));
  vec2 bevelUV=max(3.-abs(phase),vec2(0.))*span;
  float roundover=min(${kind===wood?'.018':'.032'},.67*min(span.x,span.y))*(.78+.38*crust.a);
  vec2 shoulders=(1.-smoothstep(vec2(0.),vec2(roundover),bevelUV))*step(.0,chart.x)*distanceFade;
  edgeN=du/span.x*sign(phase.x)*shoulders.x+dv/span.y*sign(phase.y)*shoulders.y;
  edgeWear=max(shoulders.x,shoulders.y);
  `:''}
  ${kind===glass?`
  float film=smoothstep(.28,.68,chips+.17*drips);
  float fogged=(.12+.68*shelterLine+.27*grit)*film;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.43,.54,.49),fogged*.53);
  diffuseColor.a=clamp(.23+.52*fogged+.43*pow(1.-abs(dot(normalize(viewRay),g)),3.),.21,.88);
  roughnessFactor=.065+.26*fogged;
  perturb*=.028+.053*fogged;
  `:kind===bronze?`
  float tarnish=clamp(1.-baseSample.a+.32*(.52-crust.a)+.31*shelterLine+.11*strata,0.,1.);
  float oxide=smoothstep(.31,.51,tarnish+.11*grit);
  float copper=smoothstep(.014,.22,diffuseColor.r-diffuseColor.b);
  vec3 rust=mix(vec3(.138,.047,.015),vec3(.028,.122,.097),copper);
  diffuseColor.rgb=mix(diffuseColor.rgb*(1.13+.21*saltBloom-.31*grit),rust*(.51+crust.a),oxide);
  metalnessFactor=mix(.97,.075,oxide);
  roughnessFactor=clamp(.066+.25*baseSample.b+.12*tarnish+.41*oxide,.13,.82);
  float brushed=p.y*247.+.67*noise(p*6.1)+p.x*3.4;
  float marks=(hash(vec2(floor(brushed),floor(p.x*1.7)))-.5)*(1.-smoothstep(.2,1.27,fwidth(brushed)));
  roughnessFactor+=.127*marks;
  perturb=perturb*(.48+.37*oxide)+v*.098*marks;
  perturb+=(u*(crust.r-.5)+v*(crust.g-.5))*oxide*distanceFade;
  float curvature=smoothstep(.018,.22,length(fwidth(normal)));
  float rimWear=curvature*smoothstep(.28,.64,crust.a+.13*grain)*distanceFade;
  vec3 alloy=mix(vec3(.38,.33,.27),vec3(.69,.385,.148),copper);
  diffuseColor.rgb=mix(diffuseColor.rgb,alloy*(.91+.16*baseSample.a),rimWear);
  metalnessFactor=mix(metalnessFactor,.985,rimWear);
  roughnessFactor=mix(roughnessFactor,.108+.063*baseSample.b,rimWear);
  perturb*=1.-.79*rimWear;
  `:kind===wood?`
  float ring=.5+.5*sin(196.*p.x+noise(vec2(p.x*9.,p.y*1.7))*24.);
  float plankSeam=1.-smoothstep(.003,.017,abs(fract(p.y*3.33+.5)-.5));
  float woodWick=1.-smoothstep(.02,.34+cloud*.18,abs(wp.y));
  diffuseColor.rgb*=(.75+.18*cloud+.49*grain+.086*ring*distanceFade)*(1.-.26*plankSeam*distanceFade);
  diffuseColor.rgb*=mix(vec3(1.),vec3(.68,.64,.60),woodWick*(1.-abs(g.y))*.55);
  roughnessFactor=clamp(.24+.44*baseSample.b+.08*grain+.18*plankSeam,.22,.86);
  float split=(1.-smoothstep(.06,.21,drips+.35*grain))*distanceFade;
  diffuseColor.rgb*=vec3(.95,.84,.74)*(.77+.46*baseSample.a-.4*split+.29*edgeWear);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.19,.13),.31*saltBloom);
  roughnessFactor+=.19*split-.23*edgeWear-.14*rainPools*max(0.,g.y);
  perturb*=.91;
  `:`
  float flakeCell=noise(p*58.);
  float aggregate=(flakeCell-.5)*.085*distanceFade*(1.-smoothstep(.3,.9,max(fwidth(p.x),fwidth(p.y))*30.));
  diffuseColor.rgb*=.75+.145*cloud+.11*strata+(.42*grain+aggregate)*distanceFade;
  roughnessFactor=clamp(.34+.50*baseSample.b+.11*strata,.42,.88);
  float abrasion=clamp(.22*(crust.a-.5)+.62*(crust.b-.88)+.42*grain,-.45,.27);
  float crusting=(.48+.52*distanceFade)*(.43+.57*(1.-abs(g.y)));
  diffuseColor.rgb*=1.+crusting*(abrasion-.49*grit+.18*saltBloom)+.21*edgeWear;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.062,.093,.064),shelterLine*grit*.72);
  diffuseColor.rgb*=mix(vec3(1.),vec3(.73,.55,.36),crusting*(1.-abs(g.y))*smoothstep(.59,.87,drips+.13*crust.a));
  perturb=perturb*.83+(u*(crust.r-.52)+v*(crust.g-.52))*.71*crusting*distanceFade;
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
  diffuseColor.rgb*=1.+faces*(.33*randomStone-.62*wallMortar-.31*smoothstep(.52,.95,weathering));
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
  vec2 seam=joints(wp.xz,micro.a,variation,bevel);
  float grout=smoothstep(.12,.86,seam.x);
  float lip=(1.-seam.y)*(1.-grout);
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
  float slab=mix(.245+.105*micro.b,.098+.043*micro.b,polish);
  roughnessFactor=mix(roughnessFactor-.12*variation,slab,wet)+mineralFlake+.09*lip;
  roughnessFactor=mix(roughnessFactor,.92,grout);
  perturb*=1.-wet*(.74+.12*polish)*(1.-grout);
  perturb+=vec3(bevel.x,0.,bevel.y)*(.33+.53*lip)*(1.-grout)*distanceFade;
  `:''}`}
  perturb-=g*dot(g,perturb);
  normal=normalize(normal+mat3(viewMatrix)*(edgeN*.9+perturb));
  vec3 dx=dFdx(normal),dy=dFdy(normal);
  roughnessFactor=clamp(sqrt(roughnessFactor*roughnessFactor+min(.09,.26*(dot(dx,dx)+dot(dy,dy)))),.09,.96);
  `
}
