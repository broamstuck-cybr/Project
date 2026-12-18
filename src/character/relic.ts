import { Kit, T, bronze, light, pi } from '../hub/kit.ts'
import type { Member } from '../hub/company.ts'
import { relief } from '../hub/tracery.ts'

const dyes = {
  Roxie: [0x142554,0xe3b859,0x46b6ff],
  Lyra: [0x144438,0xe6cb8c,0x5be3b8],
  Traveler:  [0x183549,0xd1a161,0x64dcdf],
  Yuna: [0x852538,0xefbd75,0xff814f],
  Mira: [0x143c59,0xd9b27d,0x6ce8ff],
  Orla: [0x294839,0xffc467,0xccec81],
} as const
const steel = 0xc2d5e7

function handle(k:Kit, name:Member) {
  const [wrap,gold]=dyes[name]
  k.cyl(0,0,0,.014,.21,wrap,bronze,16)
  for(let i=-5;i<=5;i++)
    k.at(0,i*.014,0,0,()=>k.cyl(0,0,0,.0147,.0025,gold,bronze,16),.24)
  for(const s of [-1,1]){
    k.cyl(0,s*.087,0,.021,.019,gold,bronze,16)
    k.cyl(0,s*.104,0,.018,.02,wrap,bronze,16)
  }
}

function blade(k:Kit, name:Member) {
  const [enamel,gold,gem]=dyes[name]
  const hook=name==='Yuna'
  const length=hook?.84:1.03
  const curve=hook?.108:.022
  const ridge=relief(k,0)
  ridge([[0,.1,.029],[0,.23,.046],[curve*.15,.57,.028],[curve*.64,length-.12,.029],
    [curve,length,.0006]],steel,bronze,.009)
  for(const s of [-1,1]){
    const flute=relief(k,.009*s)
    flute([[0,.109,.025],[0,.22,.023],[curve*.15,.57,.009],[curve*.64,length-.12,.0004]],enamel,bronze,.002)
    flute([[0,.16,.006],[0,.26,.003],[curve*.25,.61,.0005]],gem,light,.002,.002*s)
    const wing=relief(k,0,s)
    const sweep=hook?s*.055:.038
    wing([[0,.108,.021],[.052,.093,.018],[.102,.089+sweep,.012],[.145,.126+sweep,.0006]],gold,bronze,.018)
    wing([[.006,.12,.024],[.05,.156,.014],[.079,.177,.009],[.096,.236,.001]],gold,bronze,.014)
    wing([[.066,.162,.01],[.091,.146,.007],[.105,.113+sweep,.002]],enamel,bronze,.01)
  }
  k.ball(0,.111,0,.042,.043,.024,gold,bronze)
  k.ball(0,.114,0,.019,.027,.029,gem,light)
  k.cyl(0,-.121,0,.022,.036,gold,bronze,12,.64)
  k.ball(0,-.142,0,.017,.023,.017,gem,light)
}

function bow(k:Kit, name:Member) {
  const [enamel,gold,gem]=dyes[name]
  const bend=name==='Orla'?.118:.071
  k.at(0,0,0,-pi/2,()=>{
    for(const s of [-1,1]){
      const limb=relief(k,0)
      limb([[0,s*.09,.015],[.049,s*.205,.028],[bend,s*.34,.031],[-.024,s*.493,.018],
        [-.145,s*.566,.012],[-.132,s*.644,.0004]],gold,bronze,.014)
      limb([[0,s*.11,.011],[.052,s*.21,.022],[bend,s*.34,.024],[-.024,s*.493,.012],
        [-.144,s*.566,.003]],enamel,bronze,.017)
      limb([[.029,s*.151,.006],[.066,s*.219,.012],[bend+.066,s*.282,.014],
        [bend+.039,s*.346,.009],[bend-.026,s*.431,.001]],gold,bronze,.012)
      limb([[bend-.005,s*.294,.012],[bend+.034,s*.38,.009],[bend+.118,s*.415,.001]],gold,bronze,.01)
      limb([[bend+.029,s*.271,.013],[bend+.063,s*.336,.016],[bend+.045,s*.4,.005],
        [bend+.072,s*.49,.0008]],gem,light,.007)
      limb([[-.142,s*.566,.008],[-.074,s*.586,.005],[-.054,s*.628,.0005]],gold,bronze,.006)
      k.ball(bend,s*.325,0,.038,.048,.028,gold,bronze)
      k.ball(bend,s*.325,0,.022,.029,.032,gem,light)
    }
  })
}

export function weapon(name:Member) {
  const k=new Kit()
  handle(k,name)
  if(name==='Mira'||name==='Orla'||name==='Lyra') bow(k,name)
  else blade(k,name)
  return k.finish('relic',new T.Group())
}

function arrow(k:Kit,name:Member){
  const [ash,gold,feather]=dyes[name]
  k.cyl(0,.352,0,.0048,.704,ash,bronze,8)
  k.cyl(0,.698,0,.013,.046,steel,bronze,8,.02)
  for(let i=0;i<3;i++){
    k.at(0,0,0,i*2*pi/3,()=>{
      relief(k,0)([[.005,.138,.002],[.015,.082,.01],[.019,.047,.008],[.028,.022,.001]],
        i ? feather : gold,bronze,.002)
    })
  }
  k.cyl(0,.017,0,.006,.035,gold,bronze,8)
}

export function quiver(name:Member, socket:T.Object3D) {
  const k=new Kit(), [leather,gold,gem]=dyes[name]
  k.add(new T.CylinderGeometry(.068,.049,.444,18,1,true),0,-.12,0,1,1,1,leather,bronze)
  k.cyl(0,.061,0,.066,.002,0x131218,bronze,18)
  for(const y of [-.33,-.315,-.106,.05,.08,.101]){
    const w=.054+(y+.33)*.044
    k.add(new T.TorusGeometry(w,.005,6,24).rotateX(pi/2),0,y,0,1,1,1,gold,bronze)
  }
  for(let i=0;i<6;i++)
    k.at(0,0,0,i*pi/3,()=>{
      k.beam([0,-.328,.047],[0,.1,.067],.006,.006,gold,bronze,true)
      k.ball(0,-.067,.061,.011,.029,.009,gem,light)
      k.at(.036,.39-(i%3)*.027,0,0,()=>arrow(k,name),pi,.055+i*.008)
    })
  return k.finish('quiver',socket)
}

export function bowstring(name:Member, item:T.Group, finger:T.Object3D) {
  const geometry=new T.BufferGeometry().setFromPoints([
    new T.Vector3(0,-.566,-.145),new T.Vector3(0,0,-.145),new T.Vector3(0,.566,-.145),
  ])
  const points=geometry.getAttribute('position')
  const cord=new T.Line(geometry,new T.LineBasicMaterial({color:0xffedbb}))
  cord.frustumCulled=false
  item.add(cord)
  const k=new Kit()
  arrow(k,name)
  const shaft=k.finish('nocked arrow',item)
  const end=new T.Vector3(), up=new T.Vector3(0,1,0), axis=new T.Vector3()
  return (draw:number) => {
    const notch=shaft.position.set(0,0,-.145)
    shaft.visible=draw>.28
    if(draw>.001){
      item.worldToLocal(finger.getWorldPosition(end))
      notch.lerp(end,draw)
      axis.set(-.021,.063,.006).sub(notch)
      shaft.scale.y=Math.max(1,axis.length()/.581)
      shaft.quaternion.setFromUnitVectors(up,axis.normalize())
    }
    points.setXYZ(1,notch.x,notch.y,notch.z)
    points.needsUpdate=true
  }
}
