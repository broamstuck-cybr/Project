import {rainShelter} from './roofs.ts'
import calendar from '../data/tide_calendar.json' with { type:'json' }
import config from '../data/sanctuary_environment.json' with { type:'json' }
import { T, scene } from './kit.ts'
import { weather } from './climate.ts'
import { hydrology } from './tide.ts'

export const clock24=(t:number)=>(t%24+24)%24
type Weather=typeof config.weather.Clear
const keys=Object.keys(config.weather.Clear) as (keyof Weather)[]
const mix=(a:Weather,b:Weather,t:number)=>{
  const out={...a}
  for(const k of keys)out[k]=T.MathUtils.lerp(a[k],b[k],t)
  return out
}
export function forecast(id:string,h:number):Weather {
  if(id!=='Coastal cycle')return weather(id)
  const t=clock24(h), track=calendar.weatherCycle
  const i=track.findIndex(row=>row.at>t)
  const a=track[i-1]!, b=track[i]!
  return mix(weather(a.preset),weather(b.preset),T.MathUtils.smoothstep(t,a.at,b.at))
}
export function squall(t:number,amount:number,reduce:boolean){
  // A single broad pulse every 17 seconds. No flicker or strobing.
  return reduce?0:Math.exp(-(((t%17)-5.6)**2)/.29)*amount
}
export function createWeather(){
  let last=-1, state=forecast('After rain',18.5)
  const geo=new T.BufferGeometry()
  let seed=531
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const positions=[]
  for(let j=0;j<4650;j++){
    const x=(random()-.5)*32,y=random()*17,z=(random()-.5)*32
    positions.push(x,y,z,x,y,z)
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  const rain=new T.LineSegments(geo,new T.ShaderMaterial({
    uniforms:{tm:{value:0},eye:{value:new T.Vector3()},rain:hydrology.precipitation},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float tm;uniform vec3 eye;
      varying float attenuation;
      void main(){
        vec3 span=vec3(32,17,32);
        float tip=mod(float(gl_VertexID),2.);
        vec3 velocity=vec3(1.7,-12.5,.46);
        vec3 p=mod(position+tm*velocity-eye+vec3(16,4,16),span)+eye-vec3(16,4,16);
        p+=velocity*tip*.019;
        attenuation=(.15+.85*tip)*(1.-smoothstep(9.,16.,length(p-eye)))*smoothstep(.0,.38,p.y);
        ${rainShelter}
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`uniform float rain; varying float attenuation;
    void main(){gl_FragColor=vec4(.49,.7,.88,attenuation*rain*.36);}`
  }))
  rain.name='Passing rain'
  rain.frustumCulled=false
  scene.add(rain)
  return (eye:T.Vector3,t:number,h:number,id:string,snap:boolean,reduced:boolean)=>{
    const next=forecast(id,h)
    const dt=t-last
    state=(snap||last<0||dt<0)?next:mix(state,next,1-Math.exp(-Math.min(dt,.25)*1.6))
    last=t
    hydrology.precipitation.value=state.rain
    rain.visible=state.rain>.01
    rain.material.uniforms.tm!.value=reduced?0:t
    rain.material.uniforms.eye!.value.copy(eye)
    geo.setDrawRange(0,2*Math.floor(4650*state.rain*(reduced?.34:1)))
    return {...state,flash:squall(t,state.storm,reduced)}
  }
}
