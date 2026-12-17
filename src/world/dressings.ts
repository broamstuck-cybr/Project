import * as T from 'three'
import { twill } from './finishes.ts'

export type PropMaps = Record<'banner_tattered' | 'ivy_clump' | 'brazier_flame_sheet', T.Texture>
type Kind = 'standard' | 'ivy'

// Use the occupied part of each transparent PNG, not its transparent margins.
// The pennant starts on a continuous row of cloth beneath all four clamps.
// The stem at x=521px rolls over the arch; it is not centred in the source.
export function hangingSurface(kind: Kind) {
  const banner=kind==='standard'
  const g=new T.PlaneGeometry(1,1,banner?18:8,banner?20:12)
  const pos=g.attributes.position!,uv=g.attributes.uv!
  for(let i=0;i<pos.count;i++){
    const x=uv.getX(i),h=1-uv.getY(i)
    if(banner){
      const fold=(.056*Math.sin(18*x+1.7*h)+.019*Math.cos(34*x-1.9*h))*(1-Math.exp(-12*h))
      pos.setXYZ(i,1.16*(x-.5)+.044*h*h,-h,.14*h*h+fold)
      uv.setXY(i,(182+662*x)/1024,1-(140+1368*h)/1536)
    }else{
      const twist=(x-.465)*(.27*Math.sin(7*h)+.22*h)
      const rib=.071*Math.sin(10*x+1.3*h)+.027*Math.cos(21*x-5*h)
      pos.setXYZ(i,(x-.465)*.56,-h,.19*(1-Math.exp(-19*h))+(rib+twist)*Math.min(h*4,1))
      uv.setXY(i,(221+652*x)/1199,1-(75+1174*h)/1312)
    }
  }
  g.computeVertexNormals()
  g.computeBoundingSphere()
  // Wind acts after culling. Include its full envelope in both the main and
  // shadow frusta; the same geometry is used for the planar water cameras.
  g.boundingSphere!.radius+=banner?.32:.067
  return g
}

// Curled individual leaves keep physical volume on the rib of the stone arch,
// especially at grazing angles where the hanging vines become edge-on.
export function ivyLeaf(){
  const xyz:number[]=[],uv:number[]=[],idx:number[]=[]
  const stations=[
    [.5,.053,-.14],[.33,.355,-.07],[.16,.281,.018],[-.004,.45,.045],[-.27,.143,.13],
  ] as const
  for(const [y,w,z] of stations){
    for(const sign of [-1,0,1]){
      xyz.push(sign*w,y+(sign?.015:0),z+(sign?.04*Math.sin(y*8+sign):.138))
      uv.push(.5+sign*w,.5+y)
    }
    const k=xyz.length/3-3
    if(k)for(let j=0;j<2;j++)idx.push(k+j-3,k+j,k+j-2,k+j-2,k+j,k+j+1)
  }
  xyz.push(.035,-.5,.31);uv.push(.535,0)
  idx.push(12,15,13,13,15,14)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx);g.computeVertexNormals()
  return g
}

// Shared position function for colour, directional PCF and distance shadows.
// h is zero along the top seam in both surfaces. Analytic tangent slopes keep
// the moonlight attached to the moving creases instead of the rest pose.
const windGLSL=`
uniform float hangingTime;
vec3 hangingOffset(vec3 p) {
  float h=clamp(-p.y,0.,1.);
  float phase=dot(instanceMatrix[3].xz,vec2(1.19,.68))+hangingTime*2.34;
  float primary=phase-4.3*h+2.7*p.x;
  float gust=1.63*phase-7.1*h-4.7*p.x;
  float sum=sin(primary)+.29*sin(gust);
  float dx=2.7*cos(primary)-1.363*cos(gust);
  float dh=-4.3*cos(primary)-2.059*cos(gust);
  return PROP_SWAY*vec3(h*h*sum,h*h*dx,-h*(2.*sum+h*dh));
}
`

function moving<TM extends T.MeshStandardMaterial|T.MeshDepthMaterial|T.MeshDistanceMaterial>(
  m:TM,kind:Kind,time:T.IUniform<number>){
  const prepare=m.onBeforeCompile.bind(m)
  const key=m.customProgramCacheKey()
  m.customProgramCacheKey=()=>key+'|moon-gate-wind:'+kind
  m.onBeforeCompile=(s,r)=>{
    prepare(s,r)
    s.uniforms.hangingTime=time
    s.vertexShader=('#define PROP_SWAY '+(kind==='standard'?'0.162':'0.042')+'\n')+
      windGLSL+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        transformed.z+=hangingOffset(position).x;`)
      .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
        objectNormal.xy-=objectNormal.z*hangingOffset(position).yz;`)
  }
  return m
}

export function textiles(maps:PropMaps|undefined,clock:T.IUniform<number>){
  function set(kind:Kind){
    const cloth=kind==='standard'
    const map=cloth?maps?.banner_tattered:maps?.ivy_clump
    if(map){map.anisotropy=4;map.needsUpdate=true}
    const parameters={map:map??null,side:T.DoubleSide,alphaTest:cloth?.43:.32}
    const m=new T.MeshStandardMaterial({...parameters,color:0xcad2bf,roughness:.83,metalness:0,emissiveIntensity:0})
    if(cloth){
      twill(m,0x5c141c,.91,true)
      const before=m.onBeforeCompile.bind(m)
      m.onBeforeCompile=(s,r)=>{
        before(s,r)
        // Preserve thread, wear and brass embroidery. Multiplying burgundy
        // pigment by another already-burgundy diffuse would crush it to black.
        s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
          #ifdef USE_MAP
            vec4 yarn=texture2D(map,vMapUv);
            float thread=smoothstep(.024,.108,yarn.g);
            vec3 dye=diffuseColor.rgb*clamp(yarn.r/.063,.45,1.9);
            diffuseColor=vec4(mix(dye,yarn.rgb,thread),diffuseColor.a*yarn.a);
          #endif`)
      }
    }else{
      m.customProgramCacheKey=()=> 'ivy:wet-veins'
      m.onBeforeCompile=s=>{
        s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`
          #include <roughnessmap_fragment>
          float wax=smoothstep(.037,.24,diffuseColor.g);
          roughnessFactor=mix(.84,.51,wax);
        `)
      }
    }
    const depth=moving(new T.MeshDepthMaterial({...parameters,depthPacking:T.RGBADepthPacking}),kind,clock)
    const distance=moving(new T.MeshDistanceMaterial(parameters),kind,clock)
    return {g:hangingSurface(kind),m:moving(m,kind,clock),depth,distance}
  }
  const banner=set('standard'),ivy=set('ivy')
  function shadow(mesh:T.InstancedMesh) {
    const set=mesh.material===banner.m?banner:mesh.material===ivy.m?ivy:null
    if(!set)return
    mesh.name=set===ivy?'Arch / trailing ivy':'Pennants / moon emblems'
    mesh.userData.mobile=true
    mesh.customDepthMaterial=set.depth
    mesh.customDistanceMaterial=set.distance
    mesh.castShadow=mesh.receiveShadow=true
  }
  return {banner,ivy,shadow}
}

// Thin tapered staves emerge from the forged rim. Their foot is embedded in
// the metal and they splay slightly around the coal bed, not a flat sprite.
export function grate(scene:T.Scene,centres:T.Vector3[],steel:T.MeshStandardMaterial){
  const pos:number[]=[],uv:number[]=[],indices:number[]=[]
  const profile=[
    [0,.686,.041],[.096,.659,.031],[.257,.601,.025],[.307,.615,.031],[.353,.629,.011],
  ] as const
  for(const [h,r,w] of profile){
    const base=pos.length/3
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3
      pos.push(Math.sin(a)*w,h,r+Math.cos(a)*w*.69)
      uv.push(i/6,h*2.5)
      if(base){
        const j=base+i,k=base+(i+1)%6
        indices.push(j-6,k-6,j,k-6,k,j)
      }
    }
  }
  for(let i=1;i<5;i++)indices.push(0,i+1,i,24,24+i,25+i)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices);g.computeVertexNormals()
  const mesh=new T.InstancedMesh(g,steel,centres.length*12)
  const mat=new T.Matrix4()
  centres.forEach(({x,y,z},j)=>{
    for(let i=0;i<12;i++){
      mat.makeRotationY(i*Math.PI/6)
      mat.setPosition(x,y-.034,z)
      mesh.setMatrixAt(12*j+i,mat)
    }
  })
  mesh.name='Hearth / forged crown'
  mesh.castShadow=mesh.receiveShadow=true
  scene.add(mesh)
}
