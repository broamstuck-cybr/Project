import type { MeshStandardMaterial } from 'three'
import type { Member } from '../hub/company.ts'

const fabric = {
  Traveler:  ['.021,.038,.068', '.047,.142,.178', '1.129', '.516'],
  Mira: ['.012,.057,.093', '.038,.254,.285', '.915', '.450'],
  Yuna: ['.064,.011,.034', '.432,.027,.064', '.973', '.423'],
  Orla: ['.049,.035,.016', '.14,.26,.072', '.789', '.344'],
} as const

const officer = /* glsl */`
  float collar = y-1.425-1.38*x;
  float panel = x-.074-.015*sin(21.*y);
  float tie = abs(abs(y-1.176)-.03);
  float sleeve = x-.249;
  float lining = smoothstep(-.01,.01,panel)+smoothstep(.0,.01,collar);
  fabric=mix(ink,sea,clamp(lining,0.,1.))*clamp(.7+5.*luma,.52,1.2);
  fabric=mix(fabric,vec3(.45,.42,.328)*luma,smoothstep(.28,.44,luma)*smoothstep(-.02,.04,collar));
  fabric=mix(fabric,vec3(.089,.026,.014),1.-smoothstep(.024,.031,abs(y-1.176)));
  float lace=abs(mod(y-1.229,.063)-.0315)+.22*x;
  float eye=length(vec2(x-.046,mod(y-1.229,.063)-.0315));
  float frogs=max(strand(lace-.013,.0019),strand(eye-.005,.004))*step(1.235,y)*step(y,1.425)*step(x,.065)*step(p.z,0.);
  thread=max(max(strand(panel,.0027)*step(x,.145),strand(abs(collar+.009)-.011,.0031)),frogs);
  thread=max(thread,max(strand(tie,.0035),strand(sleeve,.005)));
  thread=max(thread,strand(length(vec2(x,y-1.176))-.022,.006)*step(p.z,0.));
`

const mariner = /* glsl */`
  float lace=y-1.136-1.8*x;
  float sash=abs(y-1.0-.35*p.x);
  float crest=abs(y-1.105-.065*sin(11.*x)-.031*cos(28.*x));
  float linen=smoothstep(-.03,.025,lace)+smoothstep(.127,.163,x)*smoothstep(1.105,1.258,y);
  fabric=mix(sea*clamp(.66+luma*7.,.53,1.27),vec3(.86,.79,.638)*clamp(.61+1.4*luma,.58,1.2),min(1.,linen));
  fabric=mix(fabric,ink,smoothstep(.19,.21,x));
  fabric=mix(fabric,ink*.8,1.-smoothstep(.026,.03,sash));
  thread=max(strand(sash-.029,.003),strand(abs(lace)-.013,.004));
  thread=max(thread,max(strand(x-.227,.004),strand(crest,.003)*step(x,.13)));
  thread=max(thread,strand(length(vec2(p.x+.057,y-.981))-.017,.004)*step(p.z,0.));
`

const vermilion = /* glsl */`
  float angle = atan(p.z,p.x);
  float fold = cos(12.*angle);
  float hem = y-.755-.045*fold;
  float sash = y-1.047-.026*cos(14.*p.x);
  float yoke = y-1.235-.62*x;
  float sleeve=step(.16,x)*smoothstep(1.03,1.19,y);
  fabric=mix(ink,sea,smoothstep(.684,1.28,y)*.95)*(.28+1.05*luma);
  fabric=mix(fabric,diffuseColor.rgb*vec3(.98,.812,.68),max(sleeve,smoothstep(-.003,.003,yoke)));
  fabric=mix(fabric,ink,max(1.-smoothstep(.029,.036,abs(sash)),sleeve*smoothstep(.423,.444,x)));
  thread=max(max(strand(abs(hem)-.012,.003),strand(abs(sash)-.026,.004)),strand(yoke,.005));
  thread=max(thread,strand(abs(x-.468)-.024,.005)*sleeve);
  float bulb=length(vec2(sin(angle*6.)*.126,y-.85));
  thread=max(thread,strand(bulb-.017,.003)*step(.8,y)*step(y,.9));
`

function finish(name:Member, label:string){
  if(label.includes('_Body_'))return /* glsl */`
    float cuff=x-wrist;
    float boots=y-${name==='Orla'?'.359':name==='Mira'?'.49':'.395'};
    float glove=smoothstep(-.003,.002,cuff);
    float trousers=1.-smoothstep(floorLine+.055,floorLine+.1,y);
    vec3 outer=mix(ink,sea*.4,smoothstep(.0,.03,boots));
    fabric=mix(fabric,outer*(.52+luma),trousers);
    fabric=mix(fabric,ink*(.61+luma),glove);
    thread=max(strand(cuff,.005),.75*strand(cuff-.018,.0025));
    thread=max(thread,strand(abs(boots+.009)-.009,.003)*trousers);
  `
  if(label.includes('_Shoes_'))return /* glsl */`
    fabric=mix(fabric,ink*(.58+luma),${name==='Orla'?'.24':'.85'});
    thread=strand(y-.033,.0023);
  `
  if(label.includes('_Bottoms_'))return name==='Traveler' ? /* glsl */`
    fabric*=vec3(.88,.94,1.);
    fabric=mix(fabric,ink*(.66+3.*luma),1.-smoothstep(.31,.33,y));
    thread=.64*strand(y-.327,.004);
  ` : /* glsl */`
    fabric=ink*clamp(.46+luma*18.,.49,1.42);
    float hem=y-.778-.011*cos(12.*atan(p.z,p.x));
    thread=max(strand(abs(hem)-.008,.002),strand(y-.76,.002));
  `
  if(label.includes('_Tops_')){
    if(name==='Traveler')return officer
    if(name==='Mira')return mariner
    if(name==='Yuna')return vermilion
    return /* glsl */`
      float knot=abs(y-.865);
      fabric*=mix(vec3(.23,.53,.39),vec3(1.),smoothstep(.25,.8,luma));
      thread=max(strand(knot-.025,.003),strand(abs(x-.368)-.014,.003)*step(.99,y));
    `
  }
  if(label.includes('_AccessoryNeck_'))return /* glsl */`
    fabric*=vec3(.8,.8,.67);
    thread=strand(x-.012,.002);
  `
  return ''
}

// WHY: Bind-space tailoring stays on the cloth through pose changes without replacing its painted folds.
export function tailor(m:MeshStandardMaterial,name:Member){
  if(name==='Roxie'||name==='Lyra')return
  const pattern=finish(name,m.name)
  if(!pattern)return
  const [ink,sea,waist,wrist]=fabric[name]
  const shader=m.onBeforeCompile
  const key=m.customProgramCacheKey()
  m.customProgramCacheKey=()=>key+':embroidered:'+name+':'+m.name
  m.onBeforeCompile=(s,r)=>{
    shader.call(m,s,r)
    const tuck=name==='Mira' && m.name.includes('_Bottoms_')
      ? 'transformed.xz *= 1. - .21*smoothstep(.902,.989,position.y);' : ''
    s.vertexShader='varying vec3 clothPosition;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nclothPosition=position;'+tuck)
    s.fragmentShader=/* glsl */`
      varying vec3 clothPosition;
      float strand(float d,float w){
        float aa=clamp(.56*fwidth(d),.00025,.02);
        return (1.-smoothstep(w-aa,w+aa,abs(d)))*min(1.,w/aa);
      }
    `+s.fragmentShader.replace('#include <metalnessmap_fragment>',/* glsl */`
      #include <metalnessmap_fragment>
      {
        vec3 p=clothPosition;
        float x=abs(p.x),y=p.y;
        vec3 ink=vec3(${ink}),sea=vec3(${sea});
        float floorLine=${waist},wrist=${wrist};
        float luma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
        vec3 fabric=diffuseColor.rgb;
        float thread=0.;
        ${pattern}
        vec2 weave=vec2(p.x+p.z,p.y)*1193.;
        float yarn=sin(weave.x)*sin(weave.y)*(1.-smoothstep(.5,2.,length(fwidth(weave))));
        diffuseColor.rgb=mix(fabric*(1.+.062*yarn),vec3(.89,.535,.185),thread);
        metalnessFactor=mix(metalnessFactor,.66,thread);
        roughnessFactor=mix(roughnessFactor,.34,thread);
      }`)
  }
}
