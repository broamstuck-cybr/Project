import { railRun } from './ironwork.ts'
import { type Kit, C, I, B, G, bronze, wood, pi, sin, cos, circle, light } from './kit.ts'
import { relief } from './tracery.ts'

const enamel=0x20505b, gilt=0xe3a258
const sides=[-1,1]

function observatory(k:Kit) {
  for(const [r,y,w] of [[7.45,7.2,.18],[7.45,13.45,.24],[5.47,22.1,.16]] as const)
    k.band(0,y,0,r,w,.14,enamel,bronze,-pi,pi,72)
  circle(12,(a,i)=>k.at(0,0,0,a+pi/12,()=>{
    const sky=relief(k,5.19)
    const phase=i/12*2*pi
    if(i!==9) {
      sky([[-.13,19.77,.012],[-.478,19.5,.112],[-.42,19.05,.144+.112*cos(phase)],
        [.03,18.88,.122],[.41,19.042,.004]],0xf8ce83,bronze,.074)
      for(let j=0;j<4;j++){
        const angle=j*1.73+phase
        k.ball(.14+.29*sin(angle),19.46+.28*cos(angle),5.21,.045,.072,.031,I,light)
      }
    }
    const star=relief(k,5.93)
    const offset=.34*sin(phase)
    star([[-.7,10.64],[offset,11.08],[.34,10.45],[.67,10.67+.21*cos(phase)]],gilt,bronze,.014)
    k.ball(offset,11.08,5.961,.089,.127,.041,I,light)
    k.ball(.34,10.45,5.947,.049,.064,.032,I,light)
  }))
  circle(12,(a,i)=>k.at(0,0,0,a,()=>{
    k.beam([0,12.13,6.46],[0,13.42,7.38],.29,.31,I,0)
    k.beam([0,11.84,6.68],[0,13.47,7.54],.065,.091,G,bronze)
    if(i%3===0){
      k.cyl(0,14.696,7.21,.126,.998,I,0,12,.76)
      for(const y of [14.38,15.12,15.196])k.cyl(0,y,7.21,.129,.058,G,bronze,12,.94)
      k.ball(0,15.317,7.21,.111,.152,.111,0x369093,bronze)
    }
  }))
}

export function pennant(k:Kit,x:number,y:number,z:number,kind:'sword'|'bow'|'wings'){
  k.at(x,y,z,0,()=>{
    const badge=relief(k,.083)
    if(kind==='sword'){
      badge([[0,-.83,.006],[0,-.53,.088],[0,.263,.071]],I,0,.045)
      badge([[-.362,.44,.021],[-.24,.31,.052],[0,.29,.058],[.24,.31,.052],[.362,.44,.021]],G)
      k.box(0,.51,.08,.083,.41,.073,G,bronze)
      k.ball(0,.766,.08,.113,.107,.052,I)
    }else if(kind==='bow'){
      const facing=Math.sign(x)
      relief(k,.072,facing)([[-.16,-.81],[.164,-.63],[.286,0],[.164,.63],[-.16,.81]],I)
      k.box(-.16*facing,0,.084,.022,1.63,.031,G,bronze)
      k.box(0,0,.091,.78,.039,.046,G,bronze)
      relief(k,.094,facing)([[.24,0,.134],[.46,0,.004]],G)
    }else{
      for(const s of sides)relief(k,.072,s)([[0,-.56,.013],[.269,-.21,.116],[.322,.24,.072],[.439,.67,.013]],I)
      badge([[0,-.26,.02],[0,.413,.122],[0,.88,.005]],gilt)
    }
  })
}

function armory(k:Kit){
  for(const y of [6.03,10.74]){
    k.box(0,y,4.027,16.35,.14,.122,enamel,bronze)
    for(const s of sides)for(const x of [2.03,4.83,7.63])
      k.box(x*s,y-.159,4.025,.355,.18,.246,gilt,bronze)
  }
  for(const s of sides){
    railRun(k,[s*2.814,.11,6.56],[s*2.814,1.31,4.18],false,true)
    for(const x of [3.34,6.21])for(const y of [1.2,6.2]){
      k.arch(s*x,y+2.67,2.26,1.057,.09,.11,G,bronze,-pi/2,pi/2,20)
      for(const j of [-1,1])k.box(s*x+j*.58,y+1.6,2.274,.036,2.54,.069,gilt,bronze)
      for(const j of [0,2])k.box(s*x,y+.47+j*.71,2.27,2.43,.043,.05,gilt,bronze)
    }
    const wing=relief(k,4.52,s)
    wing([[.174,11.49,.024],[.64,11.66,.12],[1.35,11.497,.091],[2.28,11.202,.01]],G,bronze,.061)
    wing([[.22,11.43,.011],[.694,11.331,.077],[1.439,11.184,.009]],I,0,.045)
  }
  relief(k,4.58)([[0,10.87,.02],[0,11.572,.14],[0,12.23,.034]],I,0,.078)
}

function magnolia(k:Kit){
  const vine=relief(k,-1.36)
  vine([[-5.08,.56,.084],[-5.375,2.28,.052],[-5.03,4.03,.083],[-4.497,4.66,.034],
    [-2.37,4.95,.043],[.06,4.77,.065],[2.41,5.18,.031],[3.95,4.94,.009]],0x34604d,bronze)
  for(const [x,y,r] of [[-.168,4.88,.658],[-4.7,4.39,.387],[2.926,4.9,.326]] as const){
    for(let j=-2;j<=2;j++){
      k.at(x,y,-1.29,0,()=>{
        relief(k,.063)([[0,0,.016],[.038,r*.55,r*.191],[0,r,.013]],j%2?0xe98393:0xfbd5bd,0,.056)
      },0,.606*j)
    }
    k.ball(x,y,-1.157,r*.24,r*.171,.108,G,bronze)
  }
  for(const s of sides){
    const leaf=relief(k,-1.283,s)
    leaf([[0,4.832,.016],[.857,4.674,.104],[1.76,4.935,.12],[2.04,5.18,.014]],0x488f68,bronze,.045)
  }
}

function belvedere(k:Kit){
  for(let j=-4;j<=4;j++)k.at(0,0,0,j*pi/8.6,()=>{
    k.beam([0,-2.1,4.37],[0,-.52,6.03],.35,.32,C,0)
    if(j%2===0)for(const s of sides){
      relief(k,4.38,s)([[0,3.29,.077],[.207,3.864,.067],[.606,4.201,.063],[1.08,4.27,.023]],B,wood,.059)
    }
  })
  for(const y of [-.19,-.74])k.band(0,y,0,y<-.25?6.018:6.207,.064,.09,G,bronze,-pi/2,pi/2,48)
  for(const [x,y,span] of [[-2.97,4.38,.519],[-1.74,4.29,.359],[1.962,4.41,.683]] as const)
    for(const s of sides)relief(k,.239,s)([[x*s,y,.041],[x*s+span*.377,y+.16,.076],[x*s+span,y+.115,.014]],I,0)
}

function tea(k:Kit){
  for(const y of [0,3.5]){
    for(let j=0;j<7;j++){
      const x=-6.472+j*1.392
      k.box(x+.174,y+3.104,3.73,1.399,.295,.055,y?0x1c4849:0x63503c,wood)
      k.cyl(x,y+2.798,3.72,.024,.324,B,wood,6)
      k.ball(x,y+2.54,3.72,.123,.19,.123,0xffaf43,light)
      k.at(x+.174,y+3.071,3.78,0,()=>{
        const sprig=relief(k,0,j%2===0?1:-1)
        sprig([[-.699,0,.019],[-.241,-.088,.024],[.208,.068,.018],[.699,0,.019]],G)
        sprig([[-.26,-.083,.006],[-.38,.031,.047],[-.51,.108,.008]],I)
        if(j%3===1)k.ball(.36,.037,.02,.068,.069,.028,0xe98854)
      })
    }
    for(const h of [.51,1.62,2.5])k.box(-1.5,y+h,-2.27,8.12,.053,.051,gilt,bronze)
  }
}

function foundry(k:Kit){
  for(const side of sides){
    const scroll=relief(k,side*2.554)
    scroll([[-5.2,2.464],[-4.94,2.722],[-4.21,2.816],[-3.43,2.589],[-3.23,2.36],[-3.43,2.27],[-3.59,2.439]],gilt,bronze,.048)
    scroll([[-3.43,2.589],[-2.4,2.85],[-1.35,2.659],[-.88,2.83],[.178,2.88]],gilt,bronze,.044)
  }
  for(const s of sides) {
    const flame=relief(k,2.648,s)
    flame([[-3.45*s,2.492,.061],[-3.45*s+.439,2.869,.164],[-3.45*s+.24,3.51,.039]],0xfa762d,light,.059)
  }
  relief(k,2.79)([[-3.45,2.437,.046],[-3.42,2.965,.152],[-3.61,3.328,.11],[-3.41,3.919,.011]],0xffca61,light,.064)
}

export function carve(k:Kit) {
  switch(k.site){
    case 'rift':
      for(const sign of sides){
        k.box(sign*5,6.24,1.24,1.85,.81,.21,enamel,bronze)
        k.beam([sign*3.78,.24,13.625],[sign*3.78,5.44,5.3],.057,.057,G,bronze,true)
      }
      break
    case 'spire':observatory(k);break
    case 'pavilion':armory(k);break
    case 'pergola':belvedere(k);break
    case 'cafe':tea(k);break
    case 'garden':magnolia(k);break
    case 'forge':foundry(k);break
  }
}
