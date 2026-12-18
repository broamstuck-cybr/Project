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
float etched(float d, float w, float aa) {
  return 1.-smoothstep(w-aa,w+aa,abs(d));
}
`
const inlay = /* glsl */`
  vec2 p=deckPoint.xz;
  float r=length(p);
  float phi=atan(p.x,p.y+.00001);
  float aa=clamp(length(fwidth(p))*.47,.001,.064);
  float cloud=.63*grain(p*1.13)+.24*grain(p*4.7)+.13*grain(p*15.7);
  vec2 scratch=vec2(grain(p*36.),grain(p.yx*61.))-.5;
  float tick=abs(fract(phi*15.278875+.5)-.5);
  float dial=etched(r-7.39,.014,aa)+etched(r-7.72,.029,aa);
  dial+=etched(tick*.48,.016,aa)*etched(r-7.57,.093+.074*cos(phi*16.),aa);
  float crest=mod(phi+.392699,.785398)-.392699;
  vec2 sector=vec2(sin(crest),cos(crest))*r;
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
    vec2 streak=p*vec2(13.,.89)+vec2(cloud*.54+shade,shade);
    float knots=grain(streak);
    float fibre=grain(streak*vec2(13.,3.)+knots*1.79);
    float pinstripe=etched(min(lip.x,1.),.018,aa);
    vec3 oak=mix(vec3(.133,.05,.032),vec3(.45,.212,.09),shade);
    oak*=.53+.44*knots+.34*fibre+.13*pinstripe;
    float windRose=abs(sector.x)+.147*sector.y;
    float rose=1.-smoothstep(.439-aa,.439+aa,windRose);
    float face=.51+.49*step(0.,sector.x);
    oak=mix(oak,vec3(.014,.056,.067),rose);
    brass=rose*face+etched(windRose-.44,.029,aa)+rivet*.65;
    brass+=etched(r-3.17,.042,aa)+etched(r-3.33,.013,aa)+etched(r-.54,.021,aa);
    glow=etched(r-3.25,.012,aa)*(.5+.5*cos(8.*phi));
    float wet=wetness*smoothstep(.22,.81,cloud+.23*fibre);
    diffuseColor.rgb=oak*(1.-.55*wet)*(1.-.79*seam);
    roughnessFactor=.48+.12*knots-.35*wet+.21*seam;
    slope=scratch*.041+vec2(.078*(fibre-.5),.012*(knots-.5));
    slope+=sign(offset)*(1.-smoothstep(vec2(.001),vec2(.019+aa),lip))*.17;
    vec3 flame=vec3(1.,.38,.083)*(1.-.74*daylight);
  #else
    float row=floor(r*1.24);
    float gap=abs(fract(r*1.24+.5)-.5)*.80645;
    float join=abs(fract(phi*3.8197186+.5+.5*mod(row,2.))-.5)*r*.261799;
    float seam=etched(min(gap,join),.009,aa);
    float vein=etched(sin(p.y*1.9+p.x*1.4+cloud*8.4),.039,aa*3.);
    vec3 slab=mix(vec3(.016,.046,.079),vec3(.09,.24,.31),cloud);
    slab+=vec3(.08,.19,.25)*vein*cloud;
    slab*=.89+.19*cos(row*4.18);
    float channel=etched(r-5.46,.275,aa);
    slab=mix(slab,vec3(.042,.075,.16),channel);
    diffuseColor.rgb=slab*(1.-seam*.71);
    float spoke=abs(sector.x)+.128*sector.y;
    brass=etched(spoke-.58,.021,aa)+etched(r-5.18,.029,aa)+etched(r-5.74,.029,aa);
    brass+=etched(r-2.26,.016,aa)+etched(r-.89,.048,aa);
    brass+=etched(length(p-vec2(1.38,0.))-4.72,.012,aa);
    brass+=etched(length(p+vec2(1.38,0.))-4.72,.012,aa);
    glow=etched(spoke-.54,.017,aa)*.56+etched(r-5.46,.012,aa);
    glow+=etched(length(vec2((tick-.25)*.37,r-5.46)),.018,aa)*.53;
    glow+=etched(length(sector-vec2(0.,5.46)),.121,aa);
    roughnessFactor=.27+.19*cloud+.21*seam-.11*wetness;
    slope=scratch*.031+vec2(.024*vein);
    vec3 flame=vec3(.068,.58,1.);
  #endif
  brass=clamp(brass+dial,0.,1.);
  metalnessFactor=.73*brass;
  roughnessFactor=mix(roughnessFactor,.27,brass);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.42,.13),brass);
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
