import * as T from 'three'
import { arcadeGLSL } from './roofs.ts'
import { atlas } from './kit.ts'

// Decode the bounded storage curve ONCE, before GPU filtering. The top half of
// each atlas contains packed mesh charts and the lower half the shared deck.
export async function lightFields() {
  const gridSize=[31,11,33] as const
  const pageBytes=4*gridSize[0]*gridSize[1]*gridSize[2]
  const read=async (id:string, length:number) => {
    const response=await fetch('./lighting/hub/'+id+'.bin?v=4')
    if(!response.ok) throw new Error('Missing lighting field '+id)
    const raw=new Uint8Array(await response.arrayBuffer())
    if(raw.length!==length*4) throw new Error('Incompatible lighting field '+id)
    const data=new Uint16Array(raw.length)
    const linear=new Uint16Array(256), hdr=new Uint16Array(256)
    for(let i=0;i<256;i++){
      const x=i/255
      linear[i]=T.DataUtils.toHalfFloat(x)
      hdr[i]=T.DataUtils.toHalfFloat(x*x/Math.max(1-x*x,.001))
    }
    for(let i=0;i<raw.length;i+=4){
      const direct=id==='direct'||(id==='probes' && (Math.floor(i/pageBytes)%2)===1)
      data[i]=(direct?linear:hdr)[raw[i]!]!
      data[i+1]=hdr[raw[i+1]!]!
      data[i+2]=(direct?linear:hdr)[raw[i+2]!]!
      data[i+3]=(direct||id==='rooms'?linear:hdr)[raw[i+3]!]!
    }
    return data
  }
  const [nx,ny,nz]=gridSize
  const [d,b,p,r]=await Promise.all([read('direct',atlas*atlas*2),read('indirect',atlas*atlas*2),
    read('probes',nx*ny*nz*12),read('rooms',96*96*48)])
  const direct=new T.DataTexture(d,atlas,atlas*2)
  const indirect=new T.DataTexture(b,atlas,atlas*2)
  const probes=new T.Data3DTexture(p,nx,ny,nz*12)
  for(const map of [direct,indirect,probes]){
    map.type=T.HalfFloatType
    map.magFilter=map.minFilter=T.LinearFilter
    map.needsUpdate=true
  }
  const rooms=new T.DataArrayTexture(r,96,96,48)
  rooms.type=T.HalfFloatType
  rooms.generateMipmaps=true
  rooms.magFilter=T.LinearFilter
  rooms.minFilter=T.LinearMipmapLinearFilter
  rooms.needsUpdate=true
  return {rooms:{value:rooms},directAtlas:{value:direct},indirectAtlas:{value:indirect},grid:{value:probes}}
}

export const fieldGLSL=/* glsl */`
${arcadeGLSL}
uniform sampler2D directAtlas, indirectAtlas;
uniform highp sampler3D grid;
uniform vec3 probeGain, solarBounce;
uniform float bounce, day, night, lampPower, nocturne;
struct Field { vec3 energy; float openSky; float lamp; };

void lobe(inout Field f, vec3 p, float axis, float weight) {
  vec3 uvw=vec3(p.xy,(p.z+axis*2.)/12.);
  vec2 incident=texture(grid,uvw+vec3(0.,0.,1./12.)).rg;
  vec4 light=texture(grid,uvw);
  f.energy+=weight*(light.rgb+light.a*solarBounce);
  f.openSky+=weight*incident.r;
  f.lamp+=weight*incident.g;
}

Field sampleField(vec3 P, vec3 G, vec3 N, vec2 uv, bool deck) {
  Field f=Field(vec3(0.),0.,0.);
  if(uv.x>=0. || deck) {
    vec2 sampleUV=deck ? vec2(0.,.5)+(P.xz+vec2(32.,38.))/vec2(64.,128.) : uv*vec2(1.,.5);
    vec4 sunward=texture(directAtlas,sampleUV);
    vec3 U=normalize(cross(abs(G.y)>.85?vec3(1.,0.,0.):vec3(0.,1.,0.),G));
    vec3 V=cross(G,U);
    vec3 moment=U*(sunward.b-.502)+V*(sunward.a-.502);
    f.openSky=clamp(sunward.r+2.2*dot(N-G,moment),0.,1.);
    f.lamp=sunward.g;
    vec4 light=texture(indirectAtlas,sampleUV);
    f.energy=light.rgb+light.a*solarBounce;
  } else {
    // Clamp inside a page before interpolation to prevent cross-axis bleeding.
    vec3 size=vec3(31.,11.,33.);
    vec3 pos=(P+.18*G+vec3(30.,-.23,38.))*.5;
    vec3 cell=(clamp(pos,vec3(0.),size-1.)+.5)/size;
    vec3 w=N*N;
    lobe(f,cell,N.x<0.?1.:0.,w.x);
    lobe(f,cell,N.y<0.?3.:2.,w.y);
    lobe(f,cell,N.z<0.?5.:4.,w.z);
    float distant=smoothstep(0.,4.,length(pos-clamp(pos,vec3(0.),size-1.)));
    f.openSky=mix(f.openSky,.56+.4*G.y,distant);
    f.energy*=1.-distant;
    f.lamp*=1.-distant;
  }
  return f;
}
`
export const receiveGLSL=(deck:boolean)=>/* glsl */`
vec3 nWorld=inverseTransformDirection(normal,viewMatrix);
vec3 nBase=inverseTransformDirection(nonPerturbedNormal,viewMatrix);
Field transport=sampleField(wp,nBase,nWorld,chart,${deck?'abs(wp.y)<.07 && nBase.y>.97':'false'});
float gardenVault=gardenCover(wp.xz)*(1.-smoothstep(3.1,6.3,wp.y));
float cafeVault=cafeCover(wp.xz)*(1.-smoothstep(6.35,7.1,wp.y))*smoothstep(-.38,.03,wp.y);
float vault=max(gardenVault,cafeVault);
float access=clamp(transport.openSky,0.,1.)*(1.-.42*gardenVault);
float viewCos=max(0.,dot(normalize(vViewPosition),normal));
float golden=(1.-night)*(.45+.55*day);
float crevice=1.-smoothstep(.05,.74,access);
reflectedLight.indirectDiffuse*=mix(vec3(1.),vec3(.68,.84,1.),golden)*(.14+.86*access);
reflectedLight.indirectSpecular*=mix(.31+.69*access,1.,pow(1.-viewCos,4.));
vec3 skyReturn=mix(vec3(.072,.106,.20),vec3(.077,.124,.185),day)*probeGain*access;
vec3 amber=vec3(1.,.39,.105)*lampPower*min(1.7,transport.lamp);
vec3 reflectedEnergy=transport.energy*probeGain*bounce*1.48;
reflectedEnergy*=mix(vec3(1.),vec3(1.15,.94,.75),golden*(1.-.48*crevice));
skyReturn*=1.-.31*crevice;
reflectedLight.indirectSpecular*=1.-.47*crevice;
// Twilight separation comes from baked transport, not global exposure.
// Preserve open surfaces and lamp pools while letting enclosed stone fall away.
float lampPool=smoothstep(.08,.68,transport.lamp*lampPower);
float unlitShading=nocturne*(1.-smoothstep(.16,.82,access))*(1.-.73*lampPool);
reflectedLight.indirectDiffuse*=mix(vec3(1.),vec3(.54,.69,.91),unlitShading);
reflectedLight.indirectSpecular*=1.-.18*unlitShading;
skyReturn*=mix(vec3(1.),vec3(.78,.90,1.08),unlitShading);
reflectedEnergy*=mix(vec3(1.),vec3(.76,.86,.98),unlitShading);
amber*=1.+.18*lampPool*nocturne;
float enclosure=crevice*max(vault,lampPool);
float returnLight=dot(reflectedEnergy,vec3(.3,.55,.15));
float timber=(.81-.19*nWorld.y)*(.045*vault+.127*cafeVault)*(.68+.37*day+.58*nocturne);
float plaster=lampPool*(.053+.092*nocturne);
vec3 interior=vec3(1.,.63,.38)*timber*probeGain+vec3(1.,.54,.245)*plaster;
reflectedEnergy+=enclosure*(interior*bounce+reflectedEnergy*vec3(.34,.22,.12))/(1.+2.8*returnLight);

reflectedLight.indirectDiffuse+=material.diffuseContribution*(skyReturn+reflectedEnergy+amber);
vec3 reflectedRay=reflect(normalize(wp-cameraPosition),nWorld);
float horizonReflect=1.-abs(reflectedRay.y);
float grazingSpec=mix(.16,.62,horizonReflect)+.26*pow(1.-viewCos,4.);
reflectedLight.indirectSpecular+=material.specularColorBlended*(reflectedEnergy+amber)*
  grazingSpec*(1.-.62*roughnessFactor);
`
