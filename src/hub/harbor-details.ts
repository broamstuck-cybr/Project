import { relief } from './tracery.ts'
import { A, B, C, G, I, T, type Kit, bronze, circle, cos, light, pi, sin, wood } from './kit.ts'
import type { District } from './artisan.ts'

const jade = 0x236068, slate = 0x303646, amber = 0xffbc67
const gem = new T.OctahedronGeometry()

// Sculpted multi-petal rose rosette replacing spiky icosahedron flowers.
function makeRoseGeo() {
  const pts: number[] = [], norms: number[] = [], uvs: number[] = []
  const ring = (n: number, r0: number, r1: number, y0: number, y1: number, tilt: number, offset: number) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * pi * 2 + offset, a0 = a - tilt, a1 = a + tilt
      const p = (r: number, ang: number, y: number) => new T.Vector3(cos(ang) * r, y, sin(ang) * r)
      const v0 = p(r0, a, y0), v1 = p(r1, a0, y1), v2 = p(r1, a1, y1), v3 = p(r1 * 0.78, a, y1 + 0.25)
      const push = (v: T.Vector3) => {
        const nrm = v.clone().add(new T.Vector3(0, 0.35, 0)).normalize()
        pts.push(v.x, v.y, v.z); norms.push(nrm.x, nrm.y, nrm.z); uvs.push(0.5, 0.5)
      }
      push(v0); push(v1); push(v3)
      push(v0); push(v3); push(v2)
    }
  }
  ring(5, 0.1, 0.55, 0.12, 0.68, 0.52, 0.2)
  ring(6, 0.18, 0.95, -0.05, 0.38, 0.48, 0)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(norms, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  return g
}

// Smooth arched botanical leaf blade replacing jagged diamond vines.
function makeLeafGeo() {
  const pts: number[] = [], norms: number[] = [], uvs: number[] = []
  const segs = 3
  const pt = (t: number, side: number) => {
    const w = Math.sin(t * pi) * 0.62 * side
    const arch = Math.sin(t * pi * 0.9) * 0.22 - t * t * 0.15
    return new T.Vector3(w, arch + Math.abs(side) * 0.08, t * 2 - 1)
  }
  const emit = (a: T.Vector3, b: T.Vector3, c: T.Vector3) => {
    const n = new T.Vector3().subVectors(b, a).cross(new T.Vector3().subVectors(c, a)).normalize()
    for (const v of [a, b, c]) {
      const sn = n.clone().lerp(new T.Vector3(v.x * 0.4, 1, 0).normalize(), 0.45).normalize()
      pts.push(v.x, v.y, v.z); norms.push(sn.x, sn.y, sn.z); uvs.push(0.5, 0.5)
    }
  }
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs, t1 = (i + 1) / segs
    const c0 = pt(t0, 0), c1 = pt(t1, 0)
    for (const s of [-1, 1]) {
      const s0 = pt(t0, s), s1 = pt(t1, s)
      if (s > 0) {
        emit(c0, s0, c1); emit(c1, s0, s1)
      } else {
        emit(c0, c1, s0); emit(c1, s1, s0)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(norms, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  return g
}

const blossom = makeRoseGeo()
const leaf = makeLeafGeo()
const lanternShadeGeo = new T.LatheGeometry([
  [0.01, -0.175], [0.068, -0.158], [0.118, -0.095], [0.136, 0.0], [0.118, 0.095], [0.068, 0.158], [0.01, 0.175],
].map(([r, y]) => new T.Vector2(r, y)), 16)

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
          k.add(leaf,0,-.02,.038,.052,.042,.082,j%2?0x75913a:0x3a6336)
        },-.56)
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
          k.cyl(0,.162*s,0,.084,.034,G,bronze,14)
          k.cyl(0,.198*s,0,.048,.038,slate,bronze,14)
        }
        k.add(lanternShadeGeo,0,0,0,1,1,1,0xfce2a6,light)
        k.cyl(0,-.283,0,.024,.155,0xb83623,0,12,.37)
        k.ball(0,-.203,0,.042,.036,.042,G,bronze)
      })
    }
    for(const x of [-5.38,-3.09,-.86,...(level?[1.52]:[])]) windowBox(k,x,level+.834,3.87,x)
    for(const x of [-6.8,-3.68,-.55,2.86]){
      for(const y of [.17,2.14,2.25])k.box(x,level+y,3.32,.279,.064,.282,G,bronze)
      for(const s of [-1,1]) k.beam([x,level+2.25,3.48],[x+s*.47,level+2.98,3.48],.075,.114,jade,bronze)
    }
    for(let j=-5;j<=2;j++){
      const a=j%3===0?.064:-.052
      k.at(j,level+2.36,-2.247,0,()=>{
        const leaf=relief(k,0)
        leaf([[-.458,.053,.016],[a,-.157,.022],[.458,.203,.018]],B,bronze,.021)
        leaf([[a,-.155,.009],[.029,.024,.062],[-.243,.223,.011]],B,bronze,.033)
      })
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

function chimes(k:Kit,side:number){
  k.at(0,0,0,side*.98,()=>k.at(0,3.974,4.32,0,()=>{
    const shell=relief(k,0)
    shell([[-.49,.03,.015],[-.31,-.18,.071],[.027,-.27,.047],[.37,-.161,.058],[.49,.03,.016]],C)
    for(const edge of [-.38,.38])k.beam([edge,-.108,0],[edge*.34,.334,0],.016,.016,G,bronze)
    for(let i=-2;i<=2;i++){
      const l=.23+.31*cos(i*.77+side*.66)
      k.cyl(.13*i,-.25-l*.5,0,.023,l,i%2?G:C,bronze,7)
      k.add(gem,.13*i,-.299-l,0,.038,.076,.038,i%2?G:A,i%2?bronze:light)
    }
  }))
}

function smith(k:Kit){
  k.at(0,1.75,2.286,0,()=>{
    k.box(0,.55,0,2.47,.084,.195,slate,bronze)
    for(const [x,h] of [[-.99,.63],[-.46,.87],[.38,.55],[.87,.66]] as const){
      k.box(x,.73-h*.5,.13,.062,h,.06,B,wood)
      if(x<-.5)k.box(x,.12,.13,.434,.249,.174,0x6a778d,bronze)
      else if(x<0){
        k.box(x,-.048,.13,.35,.062,.064,G,bronze)
        k.add(gem,x,-.573,.13,.097,.554,.049,I,bronze)
      }else if(x<.6)for(const s of [-1,1]){
        relief(k,.14)([[x-.094*s,.41],[x,.14],[x+.093*s,-.05],[x+.023*s,-.261]],slate)
      }else relief(k,.146)([[x-.125,.211,.051],[x+.116,.216,.134],[x+.287,.094,.204]],I,bronze,.066)
    }
  })
}

export function harborDetails(k:Kit,id:District) {
  switch(id){
    case 'cafe':teahouse(k);break
    case 'spire':k.at(0,18.92,0,-5*pi/12,()=>k.at(0,0,4.992,0,()=>timepiece(k,.677,amber)));break
    case 'pergola':for(const s of [-1,1])chimes(k,s);break
    case 'forge':smith(k);break
  }
}
