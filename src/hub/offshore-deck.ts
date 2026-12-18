import { T, tau, sin, cos } from './kit.ts'
import { day, rainPools } from './atmosphere.ts'

export const beaconRadius = 8.16
export const beacons = Array.from({ length: 8 }, (_, i) => {
  const a = (i + .5) * tau / 8
  return new T.Vector3(sin(a) * beaconRadius, .5, cos(a) * beaconRadius)
})

const surface = /* glsl */`
varying vec3 deckPoint;
uniform float daylight, wetness;
uniform vec3 foot[6], lantern[8];
float fleck(vec2 p) {
  vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));
  q+=dot(q,q.yzx+19.19);
  return fract((q.x+q.y)*q.z);
}
float grain(vec2 p) {
  vec2 i=floor(p), u=fract(p);
  u=u*u*(3.-2.*u);
  return mix(mix(fleck(i),fleck(i+vec2(1,0)),u.x),
             mix(fleck(i+vec2(0,1)),fleck(i+vec2(1)),u.x),u.y);
}
float hullLine(vec2 p, vec2 a, vec2 b) {
  vec2 v=b-a;
  return length(p-a-v*clamp(dot(p-a,v)/dot(v,v),0.,1.));
}
float etched(float d, float w, float aa) {
  return 1.-smoothstep(w-aa,w+aa,abs(d));
}
`
const inlay = /* glsl */`
  vec2 p=deckPoint.xz;
  float r=length(p);
  float phi=atan(p.x,p.y+.00001);
  float aa=clamp(length(fwidth(p))*.47,.001,.064);
  float detail=1.-smoothstep(.007,.034,aa);
  float cloud=.63*grain(p*1.13)+.24*grain(p*4.7)+.13*grain(p*15.7);
  vec2 scratch=(vec2(grain(p*36.),grain(p.yx*61.))-.5)*detail;
  float salt=smoothstep(6.89,8.17,r+.26*cloud);
  float mist=smoothstep(.5,.735,cloud+.126*scratch.y);
  float dial=0.;
  float brass=0., glow=0.;
  vec2 slope;
  #ifdef QUAY
    vec2 board=p/vec2(.286,3.28);
    board.y+=fleck(vec2(floor(board.x),8.));
    float shade=fleck(floor(board));
    vec2 offset=fract(board)-.5;
    vec2 lip=(.5-abs(offset))*vec2(.286,3.28);
    float seam=1.-smoothstep(.004-aa,.009+aa,min(lip.x,lip.y));
    float rivet=etched(length(lip-vec2(.05,.083)),.012,aa);
    vec2 heart=(offset-vec2(.37*shade-.185,.56*fleck(floor(board)+27.)-.28))*vec2(.286,1.6);
    float axis=length(heart);
    float seed=1.-smoothstep(.004,.038+aa,axis);
    float whirl=exp(-axis*19.);
    vec2 streak=p*vec2(13.,.89)+vec2(cloud*.54+shade,shade);
    streak.x+=heart.x*58.*whirl;
    float knots=grain(streak);
    float fibre=mix(.5,grain(streak*vec2(8.,3.)+knots*1.79),detail);
    float split=etched(offset.x*.286-.083*sin(shade*82.)-.0017*scratch.y,.0019,aa);
    split*=1.-smoothstep(.0,.069+.32*knots,lip.y);
    float pinstripe=etched(min(lip.x,1.),.018,aa);
    vec3 oak=mix(vec3(.126,.054,.033),vec3(.495,.25,.109),shade);
    oak*=.43+.53*knots+.34*fibre+.126*pinstripe-.193*seed-.282*split;
    oak=mix(oak,vec3(.286,.236,.179),salt*(.27+.26*mist));
    vec2 knot=vec2(abs(p.x),p.y);
    float shank=hullLine(knot,vec2(0.,-1.42),vec2(0.,1.68))-.109;
    float stock=hullLine(knot,vec2(0.,-1.04),vec2(1.21,-1.04))-.083;
    float eyelet=abs(length(knot+vec2(0.,1.82))-.338)-.087;
    float fluke=max(abs(length(knot+vec2(0.,.27))-1.936)-.118,.683-p.y);
    vec2 vane=knot-vec2(1.714,.627);
    float barb=max(abs(vane.x+.302*vane.y)-(.179+.427*vane.y),abs(vane.y)-.408);
    float iron=min(min(shank,stock),min(eyelet,min(fluke,barb)));
    oak=mix(oak,vec3(.011,.05,.068),1.-smoothstep(.04-aa,.04+aa,iron));
    brass=.71*(1.-smoothstep(-aa,aa,iron))+.29*etched(iron,.026,aa)+rivet*.58;
    float rope=.563*sin(p.y*4.7+.45);
    float laid=etched(p.x-rope,.047,aa)*(1.-smoothstep(1.18,1.32,abs(p.y)));
    brass=mix(brass,.39+.27*sin(p.y*49.+p.x*18.),laid);
    float wake=abs(p.y-1.42-.145*sin(p.x*3.9))-.068;
    float fringe=1.-smoothstep(.26,1.17,abs(knot.x-2.69));
    glow=etched(wake,.026,aa)*fringe;
    float braid=.069*sin(62.*phi);
    dial=etched(abs(r-7.55)-abs(braid),.032,aa)*(.65+.27*cos(62.*phi));
    float wet=max(wetness*smoothstep(.27,.769,cloud+.161*fibre),.69*salt*mist);
    diffuseColor.rgb=oak*(1.-.55*wet)*(1.-.79*seam);
    roughnessFactor=.48+.12*knots-.35*wet+.21*seam+.19*split;
    slope=scratch*.041+vec2(.083*(fibre-.5),.018*(knots-.5))+heart*whirl*seed*2.1;
    slope*=1.-.56*wet;
    slope+=sign(offset)*(1.-smoothstep(vec2(.001),vec2(.019+aa),lip))*.17;
    vec3 flame=vec3(1.,.38,.083)*(1.-.74*daylight);
  #else
    float row=floor(r*1.24);
    float gap=abs(fract(r*1.24+.5)-.5)*.80645;
    float join=abs(fract(phi*3.8197186+.5+.5*mod(row,2.))-.5)*r*.261799;
    float seam=etched(min(gap,join),.009,aa);
    float panel=phi*3.8197186+.5+.5*mod(row,2.);
    float tile=fleck(vec2(row,floor(panel)));
    float fault=p.y*1.9+p.x*1.4+cloud*8.4+tile*4.+.16*scratch.x;
    float vein=etched(sin(fault),.039,aa*3.);
    float ore=etched(sin(.64*fault+1.3),.023,aa*2.);
    vec3 slab=mix(vec3(.016,.046,.079),vec3(.09,.24,.31),cloud);
    slab+=vec3(.08,.19,.25)*vein*cloud+vec3(.091,.072,.019)*ore*mist;
    slab*=.82+.31*tile-.19*salt;
    slab*=.89+.19*cos(row*4.18);
    vec2 twirl=mat2(.906,.423,-.423,.906)*p;
    float ecliptic=length(twirl*vec2(.68,1.16));
    float lunar=length((twirl+vec2(-1.07,.18))*vec2(1.51,.85));
    slab=mix(slab,vec3(.012,.028,.086),1.-smoothstep(4.16,4.25,ecliptic));
    diffuseColor.rgb=slab*(1.-seam*.71);
    float crescent=max(r-1.58,1.44-length(p-vec2(.488,-.368)));
    brass=etched(ecliptic-4.21,.031,aa)+etched(lunar-3.81,.015,aa);
    brass+=.68*(1.-smoothstep(-aa,aa,crescent))+etched(crescent,.033,aa);
    float starRay=abs(p.x-.81)*.83+abs(p.y+.39)*.48;
    glow=1.-smoothstep(.19-aa,.19+aa,starRay);
    glow+=etched(ecliptic-4.08,.016,aa)*.61;
    for(int i=0;i<7;i++){
      float u=float(i)*.898+.36;
      vec2 body=vec2(6.192*cos(u),3.629*sin(u));
      float size=.051+.124*abs(sin(2.*u));
      float s=length(twirl-body);
      glow+=(1.-smoothstep(size-aa,size+aa,s))*.84;
      brass+=etched(s-size-.085,.019,aa);
    }
    float zodiac=abs(fract(phi*1.909859+.5)-.5);
    dial=etched(r-7.42,.023,aa);
    glow+=etched(abs((r-7.42)*.56)+3.85*zodiac,.118,aa)*.84;
    roughnessFactor=.27+.19*cloud+.21*seam-.14*wetness*mist;
    vec2 radial=p/max(r,.001);
    float ledge=sign(fract(r*1.24+.5)-.5)*(1.-smoothstep(.001,.026+aa,gap));
    float end=sign(fract(panel)-.5)*(1.-smoothstep(.001,.024+aa,join));
    slope=scratch*.031+vec2(.024*vein)+.176*(ledge*radial+end*vec2(radial.y,-radial.x));
    vec3 flame=vec3(.068,.58,1.);
  #endif
  brass=clamp(brass+dial,0.,1.);
  float verdigris=smoothstep(.66,.79,cloud+.19*salt+.047*scratch.x);
  metalnessFactor=(.91-.76*verdigris)*brass;
  roughnessFactor=mix(roughnessFactor,.21+.13*cloud+.28*verdigris,brass);
  vec3 gold=mix(vec3(.83,.455,.134),vec3(.081,.23,.171),verdigris);
  diffuseColor.rgb=mix(diffuseColor.rgb,gold,brass);
  totalEmissiveRadiance+=flame*glow*.67+brass*vec3(.085,.044,.016);
  normal=normalize(normal+mat3(viewMatrix)*vec3(slope.x,0.,slope.y));
  vec3 eye=normalize(vViewPosition*mat3(viewMatrix));
  vec3 ray=reflect(-eye,inverseTransformDirection(normal,viewMatrix));
  float haze=0., glint=0.;
  for(int i=0;i<8;i++) {
    vec3 offsetLamp=lantern[i]-deckPoint;
    float d2=dot(offsetLamp,offsetLamp);
    float focus=max(0.,dot(ray,normalize(offsetLamp)));
    haze+=1./(.56+d2);
    glint+=pow(focus,72.+216.*(1.-roughnessFactor))*3.7/(1.4+d2);
  }
  totalEmissiveRadiance+=flame*(2.7*diffuseColor.rgb*haze+glint*(1.-.8*roughnessFactor));
`

const contact = /* glsl */`
  float occlusion=0.;
  for(int i=0;i<6;i++){
    vec3 arm=deckPoint-foot[i];
    float h=max(0.,-arm.y);
    float d=dot(arm.xz,arm.xz);
    occlusion=max(occlusion,(.52*exp(-d*8.)+.24*exp(-d*2.1))/(1.+h*h*3.));
  }
  // WHY: Keep the solar reflection below the point where it hides warning rings.
  float hotspot=max(max(outgoingLight.r,outgoingLight.g),outgoingLight.b);
  outgoingLight*=(1.-occlusion)/(1.+.48*max(0.,hotspot-.32));
`

export function buildDeck(group: T.Group, quay: boolean) {
  const feet = Array.from({length:6}, () => new T.Vector3())
  const material = new T.MeshStandardMaterial()
  if (quay) material.defines = { ...material.defines, QUAY: 1 }
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, {
      foot: {value: feet}, lantern: {value: beacons}, daylight: day, wetness: rainPools,
    })
    shader.vertexShader = 'varying vec3 deckPoint;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n deckPoint=position;',
    )
    shader.fragmentShader = surface + shader.fragmentShader
      .replace('#include <normal_fragment_maps>', inlay)
      .replace('#include <opaque_fragment>', contact + '\n#include <opaque_fragment>')
  }
  const floor = new T.Mesh(new T.CircleGeometry(8.48, 128).rotateX(-Math.PI/2), material)
  floor.receiveShadow = true
  group.add(floor)
  return (actors: readonly T.Object3D[]) => {
    feet.forEach((foot, i) => {
      const actor = actors[i]
      if (actor?.visible) actor.getWorldPosition(foot).sub(group.position)
      else foot.set(0, 100, 0)
    })
  }
}
