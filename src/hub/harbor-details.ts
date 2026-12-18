import { A, B, C, G, I, T, type Kit, bronze, circle, cos, light, pi, sin, wood } from './kit.ts'
import type { District } from './artisan.ts'

const jade = 0x236068, slate = 0x303646, amber = 0xffbc67
const gem = new T.OctahedronGeometry()
const blossom = new T.IcosahedronGeometry(1)
const leaf = new T.SphereGeometry(1, 5, 3)

function windowBox(k:Kit, x:number, y:number, z:number, seed:number) {
  k.at(x,y,z,0,()=>{
    k.box(0,0,0,1.41,.202,.295,jade,bronze)
    for (const h of [-.084,.092]) k.box(0,h,0,1.45,.025,.335,G,bronze)
    for (const side of [-1,1]) k.box(.54*side,-.12,-.065,.054,.274,.29,slate,bronze)
    for(let i=0;i<21;i++){
      const u=.064*(i-10), a=i*2.399+seed, v=.137*sin(a*1.52)
      const h=.128+.108*sin(a*.37)**2
      k.at(u,h,v,a,()=>{
        k.add(leaf,0,0,0,.049,.029,.158,i%2?0x4b692d:0x819642)
        if(i%3)k.add(blossom,.042,.045,.028,.073,.064,.071,i%4?0xff7360:0xffdabc)
      },cos(a)*.73)
      if(i%3) continue
      const length=.16+.32*sin(a*1.73)**2
      k.beam([u,.14,.128],[u+.035*sin(a),-length,.25],.012,.014,0x465424)
      for(let j=0;j<6;j++){
        const t=j/6
        k.at(u+.038*sin(a)*t,.13-(length+.1)*t,.158+t*.105,j*2.4,()=>{
          k.add(gem,0,-.03,.041,.044,.093,.031,j%2?0x75913a:0x3a6336)
        },-.62)
      }
    }
  })
}

function teahouse(k:Kit) {
  for(const level of [0,3.5]){
    for(let j=0;j<7;j++){
      const x=-6.472+j*1.392
      k.at(x,level+2.54,3.72,0,()=>{
        for(const s of [-1,1]){
          k.cyl(0,.157*s,0,.084,.041,G,bronze,8)
          k.cyl(0,.197*s,0,.05,.042,slate,bronze,8)
        }
        circle(4,a=>k.at(0,0,0,a+.71,()=>{
          k.beam([0,-.162,.063],[0,0,.132],.012,.012,B,bronze)
          k.beam([0,0,.132],[0,.162,.063],.012,.012,B,bronze)
        }))
        k.cyl(0,-.283,0,.026,.157,0xb83623,0,7,.37)
        k.ball(0,-.203,0,.041,.035,.041,G,bronze)
      })
    }
    for(const x of [-5.38,-3.09,-.86,...(level?[1.52]:[])]) windowBox(k,x,level+.834,3.87,x)
    for(const x of [-6.8,-3.68,-.55,2.86]){
      for(const y of [.17,2.14,2.25])k.box(x,level+y,3.32,.279,.064,.282,G,bronze)
      for(const s of [-1,1]) k.beam([x,level+2.25,3.48],[x+s*.47,level+2.98,3.48],.075,.114,jade,bronze)
    }
    for(let j=-5;j<=2;j++){
      for(const s of [-1,1]){
        k.beam([j,level+2.21,-2.258],[j+.32*s,level+2.49,-2.258],.028,.035,B,bronze)
        k.beam([j,level+2.71,-2.258],[j+.32*s,level+2.49,-2.258],.028,.035,B,bronze)
      }
    }
  }
  k.at(1.08,2.47,4.02,0,()=>{
    for(const s of [-1,1]){
      k.beam([s*.36,.75,-.38],[s*.36,.75,0],.047,.051,G,bronze)
      k.cyl(s*.36,.56,0,.017,.41,slate,bronze,6)
    }
    k.at(0,0,0,0,()=>k.cyl(0,0,0,.536,.078,jade,bronze,36),pi/2)
    for(const r of [.48,.548]) k.arch(0,0,0,r,.026,.11,G,bronze,-pi,pi,42)
    k.arch(-.04,-.04,.056,.204,.035,.028,amber,light,pi/2,pi*1.5,20)
    k.arch(.171,-.08,.056,.091,.022,.028,amber,light,0,pi,12)
    k.box(-.04,-.041,.056,.415,.033,.032,amber,light)
    k.box(-.04,-.296,.056,.47,.025,.032,amber,light)
    for(let j=-1;j<=1;j++)for(let i=0;i<6;i++){
      const v=(t:number):[number,number,number]=>[j*.093-.03+.022*sin(t*.97+j),.041+t*.044,.06]
      k.beam(v(i),v(i+1),.017,.024,amber,light)
    }
  })
}

function timepiece(k:Kit, radius:number, tint:number) {
  for(const r of [1,.81])k.arch(0,0,0,radius*r,.031,.051,G,bronze,-pi,pi,32)
  circle(12,(a,j)=>{
    const ray=(t:number):[number,number,number]=>[sin(a)*radius*t,cos(a)*radius*t,.04]
    k.beam(ray(j%3?.72:.36),ray(.95),.024,.023,G,bronze)
    if(!(j%3))k.add(gem,...ray(.65),.048,.057,.051,tint,light)
  })
  k.add(gem,0,0,0,.12,.19,.103,tint,light)
}

function instrument(k:Kit, x:number,y:number,z:number) {
  k.at(x,y,z,0,()=>{
    k.arch(0,0,0,.46,.035,.04,G,bronze,-pi,pi,30)
    for(let i=-2;i<=2;i++){
      const l=.24+.16*cos(i*.77)
      k.cyl(.13*i,-.45-l*.5,0,.021,l,i%2?G:C,bronze,7)
      k.add(gem,.13*i,-.51-l,0,.038,.076,.038,i%2?G:A,i%2?bronze:light)
    }
    k.add(gem,0,0,0,.073,.215,.072,A,light)
  })
}

export function harborDetails(k:Kit,id:District) {
  if(id==='cafe')teahouse(k)
  if(id==='spire')circle(12,a=>k.at(0,18.92,0,a+pi/12,()=>k.at(0,0,4.992,0,()=>timepiece(k,.677,amber))))
  for(const s of [-1,1]){
    if(id==='rift')k.at(s*4.72,6.27,1.52,0,()=>timepiece(k,.572,A))
    if(id==='garden'){
      instrument(k,s*3.45,3.65,-1.49)
      windowBox(k,s*3.46,5.52,-1.86,s)
    }
    if(id==='pergola')k.at(0,0,0,s*.98,()=>instrument(k,0,3.78,4.32))
    if(id==='pavilion'){
      for(const x of [3.38,6.18])windowBox(k,x*s,2.29,3.95,x*s)
      k.at(s*2.14,9.24,3.71,0,()=>timepiece(k,.4,amber))
    }
    if(id==='forge')k.at(s*.65,1.75,2.286,0,()=>{
      k.box(0,.55,0,1.18,.084,.195,slate,bronze)
      for(let i=-1;i<=1;i++){
        const x=i*.34
        k.box(x,.55,.13,.06,.39,.06,B,wood)
        k.add(gem,x,-.115,.13,.097,.588,.049,i===0?0xa0c7cf:I,bronze)
        k.box(x,.399,.15,.276,.06,.067,G,bronze)
        k.add(gem,x,.723,.135,.069,.083,.069,G,bronze)
      }
    })
  }
}
