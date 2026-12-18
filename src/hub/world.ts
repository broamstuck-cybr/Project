import { lifeRing, pipe, socketFoot } from './ironwork.ts'
import { relief } from './tracery.ts'
import { cutStone, planter } from './masonry.ts'
import { headlandButtresses,sculptStack } from './geology.ts'
import {
  Kit,
  plan,
  pi,
  cos,
  sin,
  circle,
  C,
  G,
  D,
  I,
  L,
  B,
  A,
  wood,
  light,
  bronze,
  rand,
  W,
  green,
  pick,
  tiles,
  rock,
  landmark,
  paths,
  T,
  type P,
} from './kit.ts'
import { rift, spire, lamp } from './north.ts'
import { cafe, forge, garden, pavilion, pergola } from './quarters.ts'
const requestedCopperCanopy = true
const brightCopper = new T.Color(0xd9a468)
const shadedCopper = new T.Color(0xa66e52)
const scaledLeaf = new T.Color(), scaledLeafFromHex = new T.Color()
const autumnLeaves = [0xffb241, 0xe66b39, 0xff9837]
const leaves = [0x425934, 0x587743, 0x798d44, 0x9d9b4c]
function bough(k:Kit, points:P[], start:number, end:number, ribs:number, sections:number) {
  const spline = new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
  const limb = new T.TubeGeometry(spline,sections,1,ribs)
  const vertex = limb.getAttribute('position'), normal = limb.getAttribute('normal')
  const v = new T.Vector3(), c = new T.Vector3()
  for(let row=0;row<=sections;row++){
    const t = row/sections
    spline.getPointAt(t,c)
    for(let j=0;j<=ribs;j++){
      const index=row*(ribs+1)+j
      const grain = 1+.084*cos(6*pi*j/ribs+2.1*t)
      v.fromBufferAttribute(normal,index).multiplyScalar(grain*(start+(end-start)*t)).add(c)
      vertex.setXYZ(index,v.x,v.y,v.z)
    }
  }
  k.add(limb,0,0,0,1,1,1,B,wood)
}

export function tree(k: Kit, x: number, y: number, z: number, size: number, tone = 0, copperCanopy = requestedCopperCanopy) {
  const colors =
    tone === 1
      ? [0xdf7e98, 0xfcb1be, 0xf48eae, 0xf6cacc]
      : tone === 2
        ? autumnLeaves
        : leaves
  const p = (a: number, h: number, r: number): P => [
    x + size * r * sin(a),
    y + size * h,
    z + size * r * cos(a),
  ]
  bough(k,[[x,y-.051,z],p(1.48,.16,.023),p(.8,.32,.045),p(1,.51,.064),p(1,.71,.096)],.066*size,.019*size,10,8)
  circle(5,a=>bough(k,[p(a,.203,.016),p(a,.06,.056),p(a+.22,.011,.103),p(a+.41,-.021,.158)],.041*size,.008*size,7,4))
  circle(8, (a) => {
    const h = 0.62 + rand() * 0.43,
      r = (1.35 - h) * 0.64,
      q = p(a, h, r)
    const elbow = p(a, h * 0.72 + 0.14, r * 0.56)
    const base = p(1,.44+rand()*.16,.064)
    bough(k,[base,p(a-.165,.51+h*.122,r*.285),elbow,q],.025*size,.0062*size,7,6)
    for (let j = 0; j < 23; j++) {
      const w = (0.051 + 0.109 * rand()) * size
      const leafX = q[0] + (rand() - 0.5) * size * 0.36
      const leafY = q[1] + (rand() - 0.4) * 0.26 * size
      const leafZ = q[2] + (rand() - 0.5) * size * 0.36
      const pigment = pick(colors)
      // Follow canopy height instead of peppering isolated dark leaf clusters.
      const crown = T.MathUtils.smoothstep((leafY-y)/size, .58, 1.11)
      const tint = tone === 2 && copperCanopy
        ? scaledLeaf.copy(shadedCopper).lerp(brightCopper,crown)
          .lerp(scaledLeafFromHex.setHex(pigment),.11).getHex()
        : pigment
      k.ball(
        leafX, leafY, leafZ,
        w * 1.26,
        w * 0.79,
        w * 1.19,
        pigment,
        green,
        tint === pigment ? undefined : tint,
      )
    }
  })
}
export const islands = [
  [0, -1, 15.1],
  [-19.12, -13.65, 12.43],
  [-18.8, 0, 8],
  [-15.3, 10.55, 8.68],
  [17, -13, 7.82],
  [17.6, 0.8, 7.42],
  [8, 8, 6.86],
  [0, -22.5, 10.94],
  [16.6, -22.5, 10.5],
  [-9, -5, 8],
  [10.2, -8, 9.1],
  [-10, 6.4, 9.25],
]
const headlandReview = new URLSearchParams(globalThis.location?.search).get('shoreDetail') !== 'stock'
function coast() {
  const k = new Kit()
  islands.forEach(([x = 0, z = 0, r = 1], i) => {
    k.cyl(x, -0.48, z, r, 0.89 - i * 0.003, 0xc2ac8f, tiles, 64)
    k.cyl(x, -1.1, z, r - 0.1, 0.58, 0x827466, 0, 48)
    k.cyl(x, -6.62, z, r - 0.33, 10.6, 0x63585b, rock, 22, 0.995)
    circle(Math.floor(r * 3.8), (a) => {
      const X = x + r * sin(a),
        Z = z + r * cos(a)
      if (islands.some(([u = 0, v = 0, h = 1], j) => j !== i && Math.hypot(X - u, Z - v) < h - 0.04)) return
      const w = rand() * 2.2 + 1.61
      k.at(X, -7.8, Z, a, () => {
        const stackHeight=12.28-rand()*2
        const stackColor=pick([0x8c7d72,0x73645c,0x776764,0x4d4654])
        if(headlandReview){
          const form=headlandButtresses[(Math.floor(a*31.7)+i)%headlandButtresses.length]!
          k.add(form,0,0,-1.22,w,stackHeight,w,stackColor,rock)
        } else k.cyl(0,0,-1.22,w,stackHeight,stackColor,rock,5,.59)
        k.ball(0, -2.86, 0.6, w, 4 + rand() * 2.7, 2.99, 0x514e55, rock)
        k.ball(0, 6.3, -0.04, w * 0.7, 0.76, 1.74, 0x8e8073, rock)
        k.ball(0, 6.96, 0, w * 0.67, 0.34, 1.46, pick(leaves), green)
        for (let j = 0; j < 4; j++)
          k.ball(rand(), 6.4 - j * 0.35, 1.04, 0.46, 0.61, 0.41, pick(leaves), green)
      })
    })
  })
  k.finish('headland')
  const farSectors = Array.from({length:6},()=>new Kit())
  // Match the stock RNG stride so this unbaked sea-stack pass cannot
  // unintentionally move town foliage, lights or downstream baked meshes.
  for (let i=0;i<1780;i++) rand()
  const sample = (i: number) => { const n = sin(i*2.37251)*18362.481; return n-Math.floor(n) }
  const shades=[0x554e55,0x6e6662,0x5f6469,0x6d6b62,0x555866]
  // Overlapping islands leave open water. Distinct near, middle and far
  // silhouettes create parallax instead of one row of identical cones.
  for (let layer=0;layer<3;layer++) {
    const count=[17,23,29][layer]!
    for(let i=0;i<count;i++){
      const n=i+layer*219
      const a=(i+sample(n+71)*.44)*2*pi/count+layer*.31
      if (cos(a-2.21) > .976 || (i%7===2 && layer!==2))continue
      const radius=[43,88,151][layer]!+sample(n+13)*[11,17,25][layer]!
      const width=[2.01,5.3,9.1][layer]!*(.78+sample(n+1)*1.22)
      const height=[3.8,13.3,24.7][layer]!*(.58+sample(n+11)*.76)
      for(let j=0;j<3;j++) {
        const az=a+(j-1)*width/radius*.85
        const z=cos(az)*(radius+j*2.11), x=sin(az)*(radius+j*2.11)
        // A draw bin spans just one azimuth sector. Frustum culling happens
        // at mesh bounds in the main, mirror and sun passes; nothing is removed.
        const sector=Math.floor(((az+2*pi)%(2*pi))/(2*pi/farSectors.length))
        sculptStack(farSectors[sector]!,x,z,width*(1.07-j*.145),height*(.65+.35*sample(n*3+j+17)),
          width*(.62+.55*sample(n+j*5)),shades[(n+j)%shades.length]!,n+j)
      }
    }
  }
  for(const sector of farSectors){
    const group=sector.finish('sea stacks')
    // Distant islands do not project inside the sanctuary shadow atlas.
    for(const piece of group.children)piece.castShadow=false
  }
}
function plaza(copperCanopy: boolean) {
  const k = landmark('plaza'),
    r = plan.plaza.basin
  k.cyl(0, -0.19, 0, r, 0.368, 0x3b6573, tiles, 96)
  for (const a of [8.37, 13.82])
    k.band(0, 0.027, 0, a, 0.04, 0.068, G, bronze, -pi, pi, 72)
  for(const [x,z,yaw,scale,pigment] of [[-.76,-1.51,-.57,1.27,0xde7b37],[1.38,.23,1.13,.94,I],[-.83,1.72,2.74,.73,0x6cc3b9]] as const)
    k.at(x,.039,z,yaw,()=>k.at(0,0,0,0,()=>{
      k.frame.scale(new T.Vector3(scale,scale,scale))
      const fish=relief(k,0)
      fish([[.088,.678,.023],[.009,.396,.229],[0,.041,.212],[.204,-.427,.062],[.193,-.609,.017]],pigment,bronze,.013)
      fish([[.138,.593,.002],[.063,.28,.071],[-.049,.092,.009]],G,bronze,.017,.009)
      for(const s of [-1,1]){
        fish([[.195,-.477,.013],[.175+.107*s,-.648,.087],[.076+.29*s,-.87,.006]],pigment,bronze,.021)
        fish([[.031+.16*s,.208,.012],[.029+.27*s,.094,.059],[.04+.391*s,-.112,.006]],I,bronze,.014)
      }
      k.ball(-.088,.45,.018,.033,.042,.017,0x123d51,bronze)
      for(const [u,v] of [[.19,.92],[.34,1.163]] as const)k.ball(u,v,.001,.046,.051,.016,A,light)
    },-pi/2))
  circle(4, (t, i) => {
    const a = t + 0.38,
      b = t + 1.19
    k.band(0, 0.09, 0, r + 0.78, 0.2, 1.64, C, 0, a, b, 17)
    k.band(0, 0.26, 0, r + 1.12, 0.31, 0.87, W, wood, a, b, 17)
    for (let j = 0; j < 5; j++) {
      const dip = .005*(j-2)**2
      k.band(0,.471+dip,0,r+.56+.19*j,.133,.17,j%2?0x824427:0x905236,wood,a,b,24)
    }
    k.band(0,.26,0,r+.667,.066,.061,L,light,a,b,24)
    k.band(0,.318,0,r+1.547,.023,.049,G,bronze,a,b,24)
    for(const u of [a+.126,(a+b)/2,b-.126])k.at(0,0,0,u,()=>{
      for(const dz of [.585,1.276])socketFoot(k,[0,.544,r+dz],.623)
      pipe(k,[[0,.569,r+.585],[0,.733,r+.61],[0,.825,r+.724],[0,.851,r+1.107],
        [0,.796,r+1.242],[0,.677,r+1.276],[0,.565,r+1.276]],.029,0x345152,10,3)
      pipe(k,[[0,.813,r+.72],[0,.852,r+.85],[0,.854,r+1.097],[0,.823,r+1.181]],.032,G,10,3)
      for(const dz of [.75,.945,1.138])k.cyl(0,.546,r+dz,.016,.017,G,bronze,6)
    })
    for (const u of [a, b])
      k.at(0, 0, 0, u, () => {
        planter(k,0,r+.82,1.76,1.89,.94)
        for (let j = 0; j < 31; j++)
          k.ball(
            1.4 * (rand() - 0.5),
            1 + rand() * 0.21,
            r + 0.21 + rand() * 1.28,
            0.24,
            0.24,
            0.18,
            pick(j % 4 ? leaves : [0xffb488, 0xf18588]),
            green,
          )
        if (u === a) tree(k, 0, 1, r + 0.86, 2.21 + rand(), (i % 2) + 1, copperCanopy)
        k.path(0, 0, r + 0.82, 1.77, 1.96, 0, 1.32)
      })
    k.at(0, 0, 0, t + pi / 4, () => {
      for (let j = 0; j < 5; j++)
        cutStone(k,[.23*(j%2),.088,3.74+j*.984],[1.25,.17,.817],pick([I,C,0xad9a86]),.042)
    })
    k.at(0, 0, 0, t + 0.37, () => lamp(k, 0, 0, 11.73, true))
  })
  k.balustrade(13.94, 0, -0.51, 0.43, 12)
  k.at(0,0,0,-.277,()=>lifeRing(k,[0,.566,13.806],pi))
  for (const [x, z] of [
    [-26, -6],
    [-24, 6],
    [-20, 12],
    [-21, -8],
    [21, -9],
    [18, -10],
    [-11, -22],
    [8, -27],
    [-17, 17],
    [22, 10],
    [-25, -14],
    [-20, -20],
  ] as const) {
    tree(k, x, 0, z, 3.31 + rand() * 2.1, rand() < 0.57 ? 0 : 1)
    k.path(x, 0, z, 0.72, 0.72, 0, 2.4)
  }
  for (const [x, z] of [
    [-14, 2],
    [-14, -8],
    [13, -6],
    [-9, 9],
    [8, 9],
    [4.88, -11.7],
    [-4.85, -11.7],
    [17, 6],
  ] as const) {
    planter(k,x,z,2.76,1.2,.48)
    for (let i = 0; i < 85; i++)
      k.ball(
        x + (rand() - 0.5) * 2.44,
        0.53 + rand() * 0.39,
        z + rand() - 0.5,
        0.112,
        0.16,
        0.12,
        pick(i % 3 ? leaves : [0xffbe84, 0xff8c9a, 0xe6cce4]),
        green,
      )
    k.path(x, 0, z, 2.76, 1.18, 0, 0.7)
  }
  k.finish('plaza')
}
function street() {
  const k = new Kit()
  for (const [a, b] of [
    [
      [-12.7, 8.05, 6.1],
      [-3.92, 6.35, -10.7],
    ],
    [
      [12.7, 8.05, 6.1],
      [3.92, 6.35, -10.7],
    ],
    [
      [-15, 7, 8],
      [-10, 6, -9],
    ],
    [
      [14.12, 6.7, 6.6],
      [16, 6, -8],
    ],
    [
      [-13, 6.85, 9],
      [-8.83, 6.38, 11.42],
    ],
    [
      [-15, 6, -8],
      [-5.9, 6.8, -9],
    ],
  ] as [P, P][]) {
    const pt = (t: number): P => [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t - 6.9 * t * (1 - t),
      a[2] + (b[2] - a[2]) * t,
    ]
    for (const [x,y,z] of [a,b]) {
      k.cyl(x,y/2,z,.091,y+.329,B,wood,12,.62)
      socketFoot(k,[x,-.052,z],2.6)
      for(const h of [.527,1.045,y-.15,y+.111])k.cyl(x,h,z,.101,.069,G,bronze,12,.86)
      k.ball(x,y+.172,z,.084,.111,.084,0x3f4f49,bronze)
    }
    pipe(k,Array.from({length:13},(_,j)=>pt(j/12)),.015,D,6,2,wood)
    for (let j = 1; j < 12; j++) {
      const [x,y,z] = pt(j / 12)
      k.cyl(x,y-.026,z,.017,.098,G,bronze,6)
      lamp(k,x,y-.8,z)
    }
  }
  for (const x of [-12, 12]) {
    const enamel=x<0?0x4e2831:0x1a4a5b
    k.at(x,1.37,-4,0,()=>{
      k.cyl(0,0,0,.507,.108,enamel,bronze,48)
    },pi/2)
    k.at(x,1.37,-4,0,()=>{
      k.cyl(0,0,0,.563,.079,0x311c17,bronze,48)
    },pi/2)
    for(const r of [.496,.551])k.arch(x,1.37,-3.969,r,.021,.067,G,bronze,-pi,pi,36)
    for (const s of [-1, 1]) {
      const u=x+s*.623
      socketFoot(k,[u,-.057,-4],1.28)
      k.cyl(u,.714,-4,.039,1.432,0x355059,bronze,10)
      k.cyl(u,1.328,-4,.056,.126,G,bronze,10)
      k.beam([u,1.37,-4],[u-s*.103,1.37,-4],.062,.062,G,bronze,true)
    }
    pipe(k,[[x-.623,1.37,-4],[x-.582,1.675,-4],[x-.398,1.897,-4],[x,2.013,-4],
      [x+.398,1.897,-4],[x+.582,1.675,-4],[x+.623,1.37,-4]],.034,0x355059)
    k.ball(x,2.061,-4,.082,.115,.082,G,bronze)
    k.at(x,1.37,-3.89,0,()=>{
      k.frame.scale(new T.Vector3(.694,.694,.694))
      const mark=relief(k,0,Math.sign(x))
      if(x<0){
        mark([[0,-.53,.009],[0,-.16,.06],[0,.27,.052]],I,light)
        mark([[-.24,.17],[0,.156],[.24,.17]],I,light)
        k.box(0,.364,0,.038,.437,.064,G,bronze)
      }else{
        mark([[-.29,.048],[-.13,-.273],[.12,-.306],[.256,.048],[-.29,.048]],I,light,.022)
        mark([[-.028,.174],[-.114,.382],[.019,.58]],I,light,.024)
      }
    })
    k.mod('Urn', x + 1.17, 0, -4, 0.84, 0.75, 0x324b56)
    tree(k, x + 1.17, 0.75, -4, 1.12)
    for (const s of [-1, 1]) k.path(x + s * 0.623, 0, -4, 0.22, 0.22, 0, 2.1)
    k.path(x + 1.17, 0, -4, 0.56, 0.56, 0, 2.2)
  }
  k.finish('streets')
}
export function buildWorld({ copperCanopy = requestedCopperCanopy } = {}) {
  coast()
  plaza(copperCanopy)
  rift()
  spire()
  pavilion()
  garden()
  forge()
  cafe()
  pergola()
  street()
}
const p = new T.Vector3()
export function ground(x: number, y: number, z: number, radius = 0, airborne = false) {
  let h = islands.some(([u = 0, v = 0, r = 0]) => Math.hypot(x - u, z - v) < r - 0.32) ? 0 : -Infinity
  if (Math.abs(x) < 4 && z < -12.4) h = -Infinity
  for (const a of paths) {
    p.set(x, y, z).applyMatrix4(a.inv)
    const pad = a.block ? radius : 0
    if (Math.abs(p.x) > a.w / 2 + pad || Math.abs(p.z) > a.d / 2 + pad) continue
    if (a.block) {
      if (p.y > -0.22 && p.y < a.block - 0.05) return null
      continue
    }
    const f = y - p.y - (p.z * a.rise) / a.d
    if (f < y + 0.42) h = Math.max(h, f)
  }
  return !Number.isFinite(h) || (!airborne && h < y - 0.85) ? null : h
}
