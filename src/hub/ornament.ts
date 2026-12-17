// All dimensions in metres. Use the existing material bins and light charts.
// No RNG side effects: a changed cornice must not move a tree or a lantern.
import { type Kit, C, I, B, G, bronze, wood, pi, sin, cos, circle, light } from './kit.ts'
const enamel=0x20505b, gilt=0xc28a46

function rose(k:Kit,x:number,y:number,z:number,r:number) {
  k.arch(x,y,z,r,.12*r,.074,gilt,bronze,-pi,pi,24)
  circle(8,a=>{
    const u=sin(a),v=cos(a)
    k.beam([x+u*r*.15,y+v*r*.15,z],[x+u*r*.95,y+v*r*.95,z],.052,.054,G,bronze)
  })
  k.ball(x,y,z,.24*r,.24*r,.092,0x70bbb8,bronze)
}

export function carve(k:Kit) {
  if(k.site==='rift'){
    // Gilt meridians end in a keystone at the spring of the arch.
    for(const sign of [-1,1]){
      for(let i=0;i<=20;i++){
        const a=sign*(.32+i*.114)
        k.at(0,11,0,0,()=>{
          k.box(0,5.83,.748,i%5===0?.22:.062,.79,.13,i%5===0?gilt:I,i%5===0?bronze:0)
          if(i%5===0)k.ball(0,5.85,.867,.124,.216,.12,0x429aa2,bronze)
        },0,-a)
      }
      k.at(sign*5,5.2,0,0,()=>{
        k.box(0,1.04,1.24,1.85,.81,.21,enamel,bronze)
        rose(k,0,1.07,1.4,.33)
      })
    }
    for(let j=0;j<29;j++)for(const sign of [-1,1]){
      const f=(j+.5)/29
      k.box(sign*3.78,f*5.2+.24,5.3+(1-f)*8.322,.098,.093,.29,G,bronze)
    }
  }
  if(k.site==='spire'){
    for(const [r,y,w] of [[7.45,7.2,.18],[7.45,13.45,.24],[5.47,22.1,.16]] as const){
      k.band(0,y,0,r,w,.14,enamel,bronze,-pi,pi,72)
      circle(72,(a,i)=>k.at(0,0,0,a,()=>{
        k.box(0,y,r+.092,i%3?.074:.145,w+.035,.122,i%3?I:G,i%3?0:bronze)
      }))
    }
    circle(12,a=>k.at(0,0,0,a+pi/12,()=>{
      for(const [h,z] of [[10.94,5.86],[19.62,5.04]] as const){
        k.arch(0,h,z,.82,.067,.12,G,bronze,-pi/2,pi/2,16)
        for(let s=-1;s<=1;s++) k.box(s*.38,h-.61,z,.041,1.27,.067,gilt,bronze)
        rose(k,0,h+.38,z+.08,.245)
      }
      // Crown the dome with a repeating ring of smaller pointed arches.
      for(const sign of [-1,1]){
        k.beam([0,23.84,4.97],[sign*1.25,22.73,4.89],.082,.091,G,bronze)
        k.beam([0,24.18,4.89],[sign*.32,23.64,5.02],.074,.074,gilt,bronze)
      }
      k.ball(0,23.82,5,.096,.16,.108,0xffc27d,light)
    }))
    circle(12,a=>k.at(0,0,0,a,()=>{
      k.beam([0,12.13,6.46],[0,13.42,7.38],.29,.31,I,0)
      k.beam([0,11.84,6.68],[0,13.47,7.54],.065,.091,G,bronze)
      k.cyl(0,14.82,7.21,.13,.87,I,0,8,.76)
      k.cyl(0,15.48,7.21,.128,.56,G,bronze,8,.04)
    }))
  }
  if(k.site==='pavilion'){
    for(const y of [6.03,10.74]){
      k.box(0,y,4.027,16.35,.14,.122,enamel,bronze)
      for(let i=-24;i<=24;i++) k.box(i*.333,y-.159,4.025,.155,.18,.246,i%4?I:gilt,i%4?0:bronze)
    }
    for(const s of [-1,1])for(const x of [3.34,6.21])for(const y of [1.2,6.2]){
      k.arch(s*x,y+2.67,2.26,1.057,.09,.11,G,bronze,-pi/2,pi/2,20)
      for(let j=-2;j<=2;j++)k.box(s*x+j*.43,y+1.6,2.274,.036,2.54,.069,gilt,bronze)
      for(let j=0;j<4;j++)k.box(s*x,y+.47+j*.71,2.27,2.43,.043,.05,gilt,bronze)
    }
    rose(k,0,11.54,4.38,.431)
  }
  if(k.site==='pergola'){
    for(let j=-12;j<=12;j++){
      k.at(0,0,0,j*pi/26,()=>{
        k.box(0,-.47,6.13,.137,.67,.16,I)
        k.ball(0,-.47,6.19,.094,.165,.085,G,bronze)
        if(j%3===0){
          k.beam([0,-2.1,4.37],[0,-.52,6.03],.35,.32,C,0)
          for(const s of [-1,1])k.beam([0,3.53,4.38],[s*.93,4.29,4.27],.091,.104,B,wood)
        }
      })
    }
    for(const y of [-.19,-.74])k.band(0,y,0,y<-.25?6.018:6.207,.064,.09,G,bronze,-pi/2,pi/2,48)
  }
  if(k.site==='cafe'){
    for(const y of [0,3.5]){
      for(let j=0;j<28;j++){
        const x=-6.82+j*.348
        k.box(x,y+3.06,3.73,.336,.314,.055,j%2===0?0x235461:0x316875,wood)
        k.ball(x,y+2.92,3.73,.17,.146,.042,G,bronze)
        if(j%4===1){
          k.cyl(x,y+2.726,3.72,.024,.22,B,wood,6)
          k.ball(x,y+2.54,3.72,.123,.19,.123,0xffaf43,light)
        }
      }
      for(const h of [.51,1.62,2.5])k.box(-1.5,y+h,-2.27,8.12,.053,.051,gilt,bronze)
    }
  }
  if(k.site==='garden'){
    for(let i=-1;i<=1;i++)rose(k,3.43*i,4.81,-1.51,.24)
  }
  if(k.site==='forge'){
    for(const s of [-1,1]) for(let j=-4;j<4;j++){
      const x=(j+.5)*1.31
      k.beam([x-.65,2.88,s*2.46],[x,2.37,s*2.46],.073,.091,gilt,bronze)
      k.beam([x+.65,2.88,s*2.46],[x,2.37,s*2.46],.073,.091,gilt,bronze)
    }
  }
}
