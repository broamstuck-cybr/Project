import calendar from '../data/tide_calendar.json' with {type:'json'}
import {T,plan} from './kit.ts'
import {settings} from './state.ts'
import {socketPosition} from './landmarkLayout.ts'

const inside=(p:T.Vector3,site:'cafe'|'forge'|'pavilion',width:number,depth:number,h:number)=>{
  const m=plan[site], x=p.x-m.x, z=p.z-m.z, c=Math.cos(m.yaw),s=Math.sin(m.yaw)
  return Math.abs(c*x-s*z)<width&&Math.abs(s*x+c*z)<depth&&p.y<h
}
export function shelter(eye:T.Vector3) {
  return inside(eye,'cafe',6.8,3.66,6.9)||inside(eye,'forge',5.24,2.38,4.76)||inside(eye,'pavilion',7.8,3.99,10.6)
}

function sourceBuffer(ctx:AudioContext,seconds:number,decay=0) {
  const buffer=ctx.createBuffer(decay?2:1,Math.round(ctx.sampleRate*seconds),ctx.sampleRate)
  let seed=371
  for(let ch=0;ch<buffer.numberOfChannels;ch++){
    const a=buffer.getChannelData(ch)
    for(let j=0;j<a.length;j++){
      seed=(Math.imul(1664525,seed)+1013904223)>>>0
      a[j]=(seed/2147483648-1)*Math.exp(-decay*j/a.length)
    }
  }
  return buffer
}
function position(n:PannerNode|AudioListener,p:T.Vector3,t:number) {
  n.positionX.setTargetAtTime(p.x,t,.03)
  n.positionY.setTargetAtTime(p.y,t,.03)
  n.positionZ.setTargetAtTime(p.z,t,.03)
}

// One graph per browser gesture session. All ambience is synthesized locally.
function graph(ctx:AudioContext) {
  const bed=sourceBuffer(ctx,3.7), convolution=ctx.createConvolver()
  convolution.buffer=sourceBuffer(ctx,1.29,6)
  const bus=ctx.createGain(), wet=ctx.createGain(), dry=ctx.createBiquadFilter()
  bus.gain.value=0
  dry.type='lowpass'
  dry.connect(bus)
  dry.connect(convolution).connect(wet).connect(bus)
  bus.connect(ctx.destination)
  const tracks=[...calendar.audio,{kind:'rain',point:[0,0,0],reach:48}].map((row,i)=>{
    const {kind,reach}=row
    const loc=new T.Vector3().fromArray(kind==='fire'?socketPosition('forge','Light'):row.point)
    const node=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain()
    const panner=ctx.createPanner()
    panner.panningModel='equalpower'
    panner.distanceModel='linear'
    panner.refDistance=1.6
    panner.maxDistance=reach
    position(panner,loc,ctx.currentTime)
    node.buffer=bed
    node.loop=true
    node.playbackRate.value=.68+.081*i
    filter.type='bandpass'
    filter.frequency.value=kind==='rain'?3550:kind==='fire'?1620:kind==='falls'?930:kind==='surf'?267:171
    filter.Q.value=kind==='wind'?1.8:.55
    gain.gain.value=0
    node.connect(filter).connect(gain)
    if(kind==='rain')gain.connect(dry)
    else gain.connect(panner).connect(dry)
    node.start(0,i*.36)
    return {kind,gain,loc,reach,node}
  })
  const direction=new T.Vector3(), up=new T.Vector3(),listener=ctx.listener
  let lastStorm=-1
  function transient(p:T.Vector3,freq:number,amplitude:number,length:number,delay:number){
    const node=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),amp=ctx.createGain(),place=ctx.createPanner()
    const at=ctx.currentTime+delay
    node.buffer=bed
    filter.type='lowpass'
    filter.frequency.setValueAtTime(freq,at)
    filter.frequency.exponentialRampToValueAtTime(freq*.23,at+length)
    amp.gain.setValueAtTime(.0001,at)
    amp.gain.linearRampToValueAtTime(amplitude,at+length*.065)
    amp.gain.exponentialRampToValueAtTime(.0001,at+length)
    place.distanceModel='linear'
    place.maxDistance=95
    position(place,p,ctx.currentTime)
    node.connect(filter).connect(amp).connect(place).connect(dry)
    node.start(at)
    node.stop(at+length+.015)
    node.onended=()=>{node.disconnect();filter.disconnect();amp.disconnect();place.disconnect()}
  }
  return (cam:T.PerspectiveCamera,foot:T.Vector3,step:number,t:number,rain:number,flash:number)=>{
    const at=ctx.currentTime,p=cam.position
    const covered=shelter(p)
    cam.getWorldDirection(direction)
    up.set(0,1,0).applyQuaternion(cam.quaternion)
    position(listener,p,at)
    listener.forwardX.value=direction.x
    listener.forwardY.value=direction.y
    listener.forwardZ.value=direction.z
    listener.upX.value=up.x;listener.upY.value=up.y;listener.upZ.value=up.z
    bus.gain.setTargetAtTime(document.hidden?0:settings.Master*settings.Ambience,at,.07)
    dry.frequency.setTargetAtTime(covered?1530:14600,at,.19)
    wet.gain.setTargetAtTime(covered?.61:.087,at,.27)
    if(step)transient(foot,step===2?3700:746,step===2?.41:.32,step===2?.22:.119,0)
    if(flash>.17&&lastStorm!==Math.floor(t/17)){
      lastStorm=Math.floor(t/17)
      transient(new T.Vector3(-22,28,-32),233,2.45,3.42,.81)
    }
    let nearby=0
    for(const {kind,gain,loc,reach} of tracks){
      const a=kind==='rain'?rain*.132:kind==='fire'?.089*(.68+.21*Math.sin(16*t)+.11*Math.cos(41*t)):
        kind==='wind'?.16+.083*Math.sin(.36*t):kind==='surf'?.17+.083*Math.sin(t*1.14+loc.x):.19
      gain.gain.setTargetAtTime(a,at,.058)
      if(kind==='rain'?rain>.02:loc.distanceTo(p)<reach)nearby++
    }
    return {covered,nearby,state:ctx.state,level:bus.gain.value}
  }
}
let mix:ReturnType<typeof graph>|undefined
let context:AudioContext|undefined
let status={covered:false,nearby:0,state:'locked',level:0}
export function enableSoundscape(ctx:AudioContext) {
  if(!mix){
    mix=graph(ctx)
    context=ctx
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden)void ctx.suspend()
      else void ctx.resume()
    })
  }
  if(ctx.state==='suspended')void ctx.resume()
}
export function updateSoundscape(...args:Parameters<ReturnType<typeof graph>>){
  if(mix&&context)status=mix(...args)
}
export const audioReport=()=>status
