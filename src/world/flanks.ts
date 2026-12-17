import * as T from 'three'
import { haze } from './valley.ts'

type Station=readonly [z:number,lip:number,inward:number,crownWidth:number,tilt:number]
// Measured stations, not a random terrain heightfield. Two eroded benches
// above the banks, an undercut, and intact caprock with its own weather line.
const west:Station[]=[
  [-24,-2.9,13.2,4.9,-.54],[-20,-.68,12.4,5.8,-.32],[-15.8,2.76,11.8,6.1,.18],
  [-12.1,4.69,11.5,5.9,.52],[-9.85,4.23,11.3,6.1,.39],[-8.02,3.16,10.92,6.,-.09],
  [-5.28,3.69,11.1,5.2,-.46],[-3.4,4.94,11.14,5.9,-.66],[-1.35,4.47,11.3,6.5,-.27],
  [1.21,3.04,11.64,6.3,.43],[3.8,4.12,11.65,5.65,.31],[6.83,4.85,11.34,5.4,.08],
  [9.23,3.48,11.08,5.6,-.17],[11.4,3.71,11.44,6.32,-.14],[14.36,4.54,11.23,5.9,.15],
  [17.6,3.52,11.8,5.6,.56],[21.2,1.86,12.5,5.,.38],[25,-2.06,13.2,4.6,-.39],
]
const east:Station[]=[
  [-24,-2.7,13.28,5.1,-.24],[-19.2,.21,12.9,5.3,-.29],[-15.5,2.91,12.1,5.9,.43],
  [-12.4,3.62,11.78,6.4,.55],[-10.32,4.22,11.63,5.9,.24],[-7.92,4.69,12.09,6.2,-.33],
  [-5.45,3.93,11.7,6.3,-.51],[-3.11,3.14,11.18,5.93,-.21],[-.49,4.56,11.31,5.9,.25],
  [2.39,5.12,11.6,6.65,.59],[5.09,4.25,11.43,6.4,.39],[8.18,3.53,11.73,5.9,.21],
  [10.76,4.88,12.2,6.4,-.13],[13.24,4.35,12.4,5.9,-.24],[15.58,3.52,12.52,5.73,.13],
  [17.99,3.09,12.24,5.55,.24],[20.42,1.64,12.75,5.4,.51],[25,-2.6,13.32,5.23,-.19],
]
// [vertical fraction, signed step away from the viewer, resting tonal
// variation]. The lower profiles are wider scree fans; the upper beds
// project beyond the weathered body, then their crest turns back in depth.
const profile=[
  [0,-2.3,.93],[.17,-1.69,.96],[.29,-1.09,.97],[.42,-.64,1.],
  [.514,-.1,.99],[.548,-.22,.93],[.588,.034,.97],[.645,.34,.94],
  [.684,.31,.91],[.731,.48,.96],[.779,.60,1.],[.825,.34,.96],
  [.858,.398,.98],[.887,.534,1.03],[.947,.77,1.04],[.985,1.13,1.03],
  [1,1.69,1.02],[.984,2.42,1.01],[.928,3.28,.98],[.874,4.17,.97],
  [.798,5.02,.93],[.51,5.51,.93],[0,5.82,.92],
] as const

export type FlankTrace={z:number;shade:number;roll:number}

export function flankGeometry(sign:-1|1,trace:FlankTrace[]=[]){
  const knots=sign<0?west:east
  const q=(j:number,k:1|2|3|4)=>knots[T.MathUtils.clamp(j,0,knots.length-1)]![k]
  const values:number[]=[],uv:number[]=[],tint:number[]=[],indices:number[]=[]
  const columns=5*(knots.length-1)+1
  for(let i=0;i<columns;i++){
    const sample=i/5
    const k=Math.min(knots.length-2,Math.floor(sample)),t=sample-k
    const z=T.MathUtils.lerp(knots[k]![0],knots[k+1]![0],t)
    const interp=(j:1|2|3|4)=>{
      const a=q(k,j),b=q(k+1,j)
      const t2=t*t,t3=t2*t
      return (2*t3-3*t2+1)*a+(t3-2*t2+t)*(b-q(k-1,j))*.43+
        (-2*t3+3*t2)*b+(t3-t2)*(q(k+2,j)-a)*.43
    }
    const h=interp(1),inward=interp(2),w=interp(3)/5.8,tilt=interp(4)
    let weight=0,shade=0,roll=0
    for(const mark of trace){
      const blend=Math.exp(-Math.pow((z-mark.z)/1.71,2))
      weight+=blend
      shade+=blend*mark.shade
      roll+=blend*mark.roll
    }
    shade/=Math.max(1,weight)
    roll/=Math.max(1,weight)
    for(let j=0;j<profile.length;j++){
      const [v,d,gray]=profile[j]!
      // Two correlated strata change direction across rock joints. Their
      // lateral lean runs through every bed rather than independently
      // rattling each triangle into a noisy, cratered surface.
      const rib=.13*Math.sin(2.06*z+1.72*sign)+.072*Math.sin(4.8*z-1.2*sign)+.27*roll
      const stress=.22*Math.sin(.59*z+v*3.4)+.10*Math.sin(1.86*z-.62*v)
      const toe=1.50*Math.pow(1-v,4)
      const x=inward+w*d+rib*(.68+v*.47)+stress-toe
      const y=-4.75+(4.75+h)*v+.16*v*Math.sin(z*1.03)+(tilt+.19*Math.sin(z*.45))*d*.22
      const longitudinal=z+v*tilt*.84+.055*d*Math.sin(.91*z)
      values.push(sign*x,y,longitudinal)
      uv.push((longitudinal+1.1*d)/5.2,(y-.17*z-.59*d)/3.05)
      const wear=gray+rib*.16+shade
      tint.push(wear,wear*.985,wear*.981)
      if(i===0||j===0)continue
      const a=i*profile.length+j,b=a-1,c=a-profile.length,dn=c-1
      const tri=(u:number,vv:number,w:number)=>{
        if(sign<0)indices.push(u,w,vv)
        else indices.push(u,vv,w)
      }
      if((i+j)%2){tri(a,c,b);tri(c,dn,b)}
      else{tri(a,c,dn);tri(dn,b,a)}
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(values,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('color',new T.Float32BufferAttribute(tint,3))
  g.setIndex(indices);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere()
  g.name=sign<0?'West flank / slate buttress':'East flank / slate buttress'
  return g
}

export function flanks(rock:T.MeshStandardMaterial,trace:Record<-1|1,FlankTrace[]>){
  const material=rock.clone()
  material.color.setHex(0x65717b)
  material.normalScale.setScalar(.76)
  material.roughness=.91
  material.metalness=0
  material.side=T.DoubleSide
  material.vertexColors=true
  material.userData.strata=true
  haze(material)
  const mist=material.onBeforeCompile.bind(material)
  material.customProgramCacheKey=()=> 'flank:weathered-slate'
  material.onBeforeCompile=(s,r)=>{
    mist(s,r)
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      // Mineral pigment and charcoal seams are tied to the rock beds;
      // no photo, sky plate, vertical RGB fog wall or additional lighting.
      float band=.5+.5*sin(ridgePoint.y*8.4+.93*ridgePoint.z+
        .67*sin(ridgePoint.z*.71)+.31*sin(ridgePoint.z*2.97));
      float seams=smoothstep(.83,.99,band);
      diffuseColor.rgb*=mix(vec3(.96,.98,1.),vec3(.61,.63,.63),seams*.43);
    `).replace('ridgePoint,fogDensity)', 'ridgePoint,fogDensity*1.34)')
  }
  return ([-1,1] as const).map(sign=>({g:flankGeometry(sign,trace[sign]),m:material}))
}
