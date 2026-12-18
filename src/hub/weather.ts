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
    uniforms:{tm:{value:0},eye:{value:new T.Vector3()},rain:hydrology.precipitation,wind:{value:1}},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float tm,wind;uniform vec3 eye;
      varying float attenuation;
      void main(){
        vec3 span=vec3(32,17,32);
        float tip=mod(float(gl_VertexID),2.);
        vec3 velocity=vec3(1.5*wind,-12.5,.45*wind);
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

  // Soft sheltered coastal snowfall (Afterlight atmospheric particulate pass)
  const snowCount=2600
  const snowGeo=new T.BufferGeometry()
  const snowPos=new Float32Array(snowCount*3), snowSeed=new Float32Array(snowCount)
  for(let j=0;j<snowCount;j++){
    snowPos[j*3]=(random()-.5)*34
    snowPos[j*3+1]=random()*17
    snowPos[j*3+2]=(random()-.5)*34
    snowSeed[j]=random()
  }
  snowGeo.setAttribute('position',new T.BufferAttribute(snowPos,3))
  snowGeo.setAttribute('seed',new T.BufferAttribute(snowSeed,1))
  const snow=new T.Points(snowGeo,new T.ShaderMaterial({
    uniforms:{tm:{value:0},eye:{value:new T.Vector3()},snow:{value:0},wind:{value:1}},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute float seed;
      uniform float tm,wind;uniform vec3 eye;
      varying float attenuation;
      void main(){
        vec3 span=vec3(34,17,34);
        vec3 drift=vec3(.55*wind+sin(tm*.9+seed*19.)*.38,-1.35-.65*seed,.25*wind+cos(tm*.75+seed*13.)*.34);
        vec3 p=mod(position+tm*drift-eye+vec3(17,4,17),span)+eye-vec3(17,4,17);
        float d=length(p-eye);
        attenuation=(1.-smoothstep(10.,17.,d))*smoothstep(.0,.5,p.y)*(.45+.55*seed);
        ${rainShelter}
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        gl_PointSize=clamp((28.+26.*seed)/max(1.,gl_Position.w),1.5,5.5);
      }`,
    fragmentShader:`uniform float snow; varying float attenuation;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        if(r>1.)discard;
        float disc=pow(1.-r,1.6);
        gl_FragColor=vec4(.84,.91,1.,disc*attenuation*snow*.62);
      }`
  }))
  snow.name='Coastal snowfall'
  snow.frustumCulled=false
  snow.visible=false
  scene.add(snow)

  // Drifting cherry blossoms & starlight firefly motes
  const moteCount=700
  const moteGeo=new T.BufferGeometry()
  const motePos=new Float32Array(moteCount*3), moteSeed=new Float32Array(moteCount)
  for(let j=0;j<moteCount;j++){
    motePos[j*3]=(random()-.5)*30
    motePos[j*3+1]=random()*11
    motePos[j*3+2]=(random()-.5)*30
    moteSeed[j]=random()
  }
  moteGeo.setAttribute('position',new T.BufferAttribute(motePos,3))
  moteGeo.setAttribute('seed',new T.BufferAttribute(moteSeed,1))
  const motes=new T.Points(moteGeo,new T.ShaderMaterial({
    uniforms:{tm:{value:0},eye:{value:new T.Vector3()},petals:{value:0},glow:{value:0},wind:{value:1}},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute float seed;
      uniform float tm,wind,petals,glow;uniform vec3 eye;
      varying float alpha;varying float kind;
      void main(){
        vec3 span=vec3(30,11,30);
        float w=max(.4,wind);
        vec3 drift=vec3(1.15*w+sin(tm*1.2+seed*23.)*.48,-.32-.28*petals+sin(tm*.8+seed*11.)*.22,.42*w+cos(tm*.95+seed*17.)*.42);
        vec3 p=mod(position+tm*drift-eye+vec3(15,1,15),span)+eye-vec3(15,1,15);
        float d=length(p-eye);
        kind=step(.48,seed);
        float shimmer=.55+.45*sin(tm*(2.2+seed*2.)+seed*41.);
        alpha=(1.-smoothstep(9.,15.,d))*smoothstep(.05,.45,p.y)*shimmer;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        gl_PointSize=clamp((26.+24.*seed)/max(1.,gl_Position.w),1.5,6.2);
      }`,
    fragmentShader:`uniform float petals,glow; varying float alpha,kind;
      void main(){
        vec2 c=gl_PointCoord-.5;
        float shape=kind>.5 ? dot(c,c*vec2(1.,2.6)) : dot(c,c);
        if(shape>.24)discard;
        vec3 petalTint=vec3(1.,.74,.78);
        vec3 starTint=vec3(.56,.91,1.);
        float strength=kind>.5 ? petals*.52 : glow*.68;
        gl_FragColor=vec4(mix(starTint,petalTint,kind),alpha*strength);
      }`
  }))
  motes.name='Blossom and starlight motes'
  motes.frustumCulled=false
  motes.visible=false
  scene.add(motes)

  return (eye:T.Vector3,t:number,h:number,id:string,snap:boolean,reduced:boolean)=>{
    const next=forecast(id,h)
    const dt=t-last
    state=(snap||last<0||dt<0)?next:mix(state,next,1-Math.exp(-Math.min(dt,.25)*1.6))
    last=t
    hydrology.precipitation.value=state.rain
    rain.visible=state.rain>.01
    rain.material.uniforms.tm!.value=reduced?0:t
    rain.material.uniforms.wind!.value=state.wind
    rain.material.uniforms.eye!.value.copy(eye)
    geo.setDrawRange(0,2*Math.floor(4650*state.rain*(reduced?.34:1)))

    snow.visible=state.snow>.01
    if(snow.visible){
      snow.material.uniforms.tm!.value=reduced?0:t
      snow.material.uniforms.snow!.value=state.snow
      snow.material.uniforms.wind!.value=state.wind
      snow.material.uniforms.eye!.value.copy(eye)
      snowGeo.setDrawRange(0,Math.floor(snowCount*state.snow*(reduced?.35:1)))
    }

    const moteActive=state.petals>.35||state.glow>.2
    motes.visible=moteActive
    if(motes.visible){
      motes.material.uniforms.tm!.value=reduced?0:t
      motes.material.uniforms.petals!.value=Math.max(0,(state.petals-.25)/.75)
      motes.material.uniforms.glow!.value=state.glow
      motes.material.uniforms.wind!.value=state.wind
      motes.material.uniforms.eye!.value.copy(eye)
      moteGeo.setDrawRange(0,Math.floor(moteCount*Math.max(state.petals,state.glow)*(reduced?.4:1)))
    }
    return {...state,flash:squall(t,state.storm,reduced)}
  }
}
