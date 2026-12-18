import { tideGate, tidePearl } from './tide-gate.ts'
import { carve } from './ornament.ts'
import {
  Kit,
  landmark,
  plan,
  animate,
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
  glass,
  light,
  bronze,
  rock,
  rand,
  green,
  lights,
  type P,
} from './kit.ts'
function sextant(k:Kit) {
  animate(k,'Rings',b=>{
    const pivot:P=[0,2.96,0]
    for(const r of [5.88,6.52])b.arch(0,2.96,0,r,.116,.21,G,bronze,.22,1.71,56)
    for(let j=0;j<=30;j++){
      const a=.22+j*1.49/30
      const pt=(r:number):P=>[sin(a)*r,2.96+cos(a)*r,0]
      b.beam(pt(j%5?6.31:5.88),pt(6.53),j%5?.037:.093,.216,I,bronze)
    }
    for(const a of [.22,1.116,1.71])b.beam(pivot,[sin(a)*6.58,2.96+cos(a)*6.58,0],.125,.125,G,bronze,true)
    const end=(r:number):P=>[r*.912,2.96+r*.41,0]
    b.beam(end(-3.2),end(4.2),.52,.52,0x24505a,bronze,true)
    b.beam(end(4.2),end(7.39),.86,.86,G,bronze,true)
    b.beam(end(7.39),end(7.6),1.01,1.01,I,bronze,true)
    b.beam(end(7.6),end(7.64),.83,.83,A,light,true)
    b.ball(...pivot,.69,.69,.69,G,bronze)
  },(g,t)=>{g.rotation.y=-.41+.77*sin(.073*t)})
}
export function rift() {
  const k = landmark('rift'),
    u = plan.rift,
    r = u.diameter / 2,
    h = u.deck,
    run = h / Math.tan((u.slope * pi) / 180)
  k.cyl(0, h / 2, 0, r, h, C, 0, 48)
  k.cyl(0, h - 0.2, 0, r + 0.2, 0.4, I, 0, 48)
  k.band(0, h + 0.01, 0, 5.9, 0.04, 0.1, G, bronze)
  k.at(0, 0, 5.3 + run, 0, () => {
    k.stairs(u.width, run, h)
    k.beam([0, -0.7, 0], [0, h - 0.72, -run], u.width, 1.36, C, 0)
  })
  for (const sign of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      const z = 5.22 + (run * j) / 3,
        y = h * (1 - j / 3)
      const x = sign * (u.width * 0.5 + 0.45)
      k.box(x, y - 0.35, z, 0.82, 1.72, 0.8, C)
      k.box(x, y + 0.42, z, 0.98, 0.16, 0.94, I)
      k.box(x, y + 0.53, z, 0.94, 0.08, 0.89, G, bronze)
      lamp(k, x, y + 0.6, z)
    }
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 32; i++) {
      const a = rand() * pi * 2,
        x = 7 * s + cos(a) * rand() * 3,
        z = 2 + sin(a) * rand() * 2.6
      k.ball(x, 1.5, z, 1.4 + rand(), 3.6 + rand() * 1.1, 1.65, 0x786b62, rock)
      if (i % 3 === 0) k.ball(x, 5.02, z, 1.45, 0.62, 1.3, 0x6b8444, green)
    }
    k.box(s * 4.65, h + 0.45, 0, 2.5, 0.9, 2.4, C)
    k.box(s * 4.65, h + 1, 0, 2.8, 0.22, 2.65, I)
    const from = s > 0 ? 0.26 : -2.7,
      to = s > 0 ? 2.7 : -0.26
    for (const [rad, w, d, c, mat] of [
      [5.81, 0.9, 1.38, 0x315661, 0],
      [6.26, 0.13, 1.49, G, bronze],
      [5.4, 0.12, 1.25, 0x286270, 0],
      [4.87, 0.82, 1.1, 0x192e4a, 0],
      [4.42, 0.12, 1.27, G, bronze],
      [4.1, 0.21, 0.7, I, 0],
    ] as const)
      k.arch(0, 11, 0, rad, w, d, c, mat, from, to, 38)
    tidePearl(k, s < 0 ? 'CrystalOuterL' : 'CrystalOuterR', 3.76)
    tidePearl(k, s < 0 ? 'CrystalInnerL' : 'CrystalInnerR', 1.86)
    for (const x of [4.38, 8.02]) {
      k.cyl(s * x, 5.28, x < 5 ? 4.28 : 3.4, 0.66, 0.29, G, bronze)
      k.cyl(s * x, 5.45, x < 5 ? 4.28 : 3.4, 0.53, 0.05, A, light)
    }
    k.cyl(s * 7, 0.07, 5.38, 3.14, 0.27, C)
    k.cyl(s * 7, 0.22, 5.38, 2.92, 0.05, 0x499daa, glass)
  }
  tidePearl(k, 'CrystalCrown', 3.18)
  tideGate(k)
  carve(k)
  k.finish('rift')
}
function glazing(k: Kit, r: number, y: number, h: number, w: number) {
  const spring = y + h - w * 0.5
  k.box(0, y + (h - w * 0.5) / 2, r, w, h - w * 0.5, 0.16, 0xea994e, light)
  k.arch(0, spring, r, w * 0.25, w * 0.5, 0.14, 0xf4b866, light, -pi / 2, pi / 2, 14)
  k.arch(0, spring, r + 0.13, w * 0.52, 0.18, 0.28, I, 0, -pi / 2, pi / 2, 14)
  for (const x of [-0.5, -0.23, 0, 0.23, 0.5])
    k.box(w * x, y + (h - w * 0.5) / 2, r + 0.11, 0.08, h - w * 0.5, 0.1, B, bronze)
  for (const h1 of [y + 0.8, spring - 1.45, spring]) k.box(0, h1, r + 0.11, w, 0.075, 0.1, B, bronze)
  for (const a of [-1, -0.52, 0, 0.52, 1])
    k.beam(
      [0, spring, r + 0.11],
      [w * 0.5 * sin(a), spring + w * 0.5 * cos(a), r + 0.11],
      0.066,
      0.056,
      D,
      bronze,
    )
}
export function spire() {
  const k = landmark('spire'),
    u = plan.spire,
    h = u.terrace,
    d = u.dome
  k.cyl(0, 4, 0, 8, 8, D, rock, 16, 0.94)
  circle(31, (a) => {
    k.ball(7.3 * sin(a), -3, 7.3 * cos(a), 2.2, 11 + rand() * 2.65, 2.25, 0x777274, rock)
  })
  k.cyl(0, 10.5, 0, 5.68, 6.9, C, 0, 36)
  k.cyl(0, (d + h) / 2, 0, 4.85, d - h, 0x876d57, 0, 36)
  for (const [y, r, w] of [
    [7.1, 7.6, 0.54],
    [7.48, 7.45, 0.24],
    [13.55, 7.3, 0.44],
    [13.84, 7.63, 0.2],
    [14.07, 7.6, 0.26],
    [14.5, 5.42, 0.46],
    [22.25, 5.4, 0.48],
    [22.67, 5.63, 0.26],
  ] as const) {
    k.cyl(0, y, 0, r, w, I, 0, 48)
    k.cyl(0, y - 0.5 * w, 0, r + 0.03, 0.075, G, bronze, 48)
  }
  circle(u.columns, (a) =>
    k.at(0, 0, 0, a, () => {
      k.column(0, 7.6, 6.74, 5.8, 0.81)
      k.column(0, h, 5.01, d - h - 0.7, 0.52)
      k.at(0, 0, 0, pi / 12, () => {
        glazing(k, 4.83, 14.96, 6.42, 1.96)
        glazing(k, 5.69, 8.13, 4.65, 1.64)
      })
    }),
  )
  k.balustrade(7.36, h, -1.65, 3.99, 34)
  for (const s of [-1, 1])
    k.at(0, h, 0, s * 1.07, () => {
      circle(3, (a) =>
        k.beam([0.49 * sin(a), 0, 6.38 + 0.49 * cos(a)], [0, 1.31, 6.38], 0.075, 0.075, G, bronze),
      )
      k.beam([0, 1.04, 5.62], [0, 1.85, 7.22], 0.29, 0.29, G, bronze, true)
      k.beam([0, 1.75, 7.02], [0, 1.88, 7.28], 0.33, 0.33, D, bronze, true)
    })
  // Latitude hoops and meridians follow a hemisphere of glass.
  circle(18, (a) => k.at(0, 0, 0, a, () => k.arch(0, d, 0, 5.13, 0.118, 0.102, G, bronze, 0, pi / 2, 15)))
  for (let j = 0; j < 12; j++) {
    const a = ((pi / 2) * j) / 12,
      b = ((pi / 2) * (j + 1)) / 12
    k.cyl(
      0,
      d + (5.08 * (sin(a) + sin(b))) / 2,
      0,
      5.08 * cos(a),
      5.08 * (sin(b) - sin(a)),
      0x8dbbd0,
      glass,
      36,
      cos(b) / cos(a),
    )
    if (j % 3 === 0) k.band(0, d + 5.08 * sin(a), 0, 5.13 * cos(a), 0.086, 0.12, G, bronze, -pi, pi, 36)
  }
  k.cyl(0, 25.3, 0, 1.05, 5, L, light, 16, 0.24)
  k.cyl(0, 28, 0, 0.99, 0.5, G, bronze, 12, 0.68)
  k.ball(0, 28.65, 0, 0.63, 0.78, 0.63, G, bronze)
  k.cyl(0, 31.45, 0, 0.26, u.height - 28.4, G, bronze, 10, 0.01)
  sextant(k)
  const route = new Kit()
  u.approach.forEach((e, i) => {
    const [x, z, y] = e as P
    route.cyl(x, y - 0.24, z, 1.7, 0.48, C)
    const next = u.approach[i + 1]
    if (!next) return
    const [nx, nz, ny] = next as P,
      full = Math.hypot(nx - x, nz - z),
      len = full - 2.52,
      slope = ny - y
    route.at(
      x + ((nx - x) * 1.26) / full,
      y,
      z + ((nz - z) * 1.26) / full,
      Math.atan2(x - nx, z - nz),
      () => {
        route.stairs(3.04, len, slope)
        route.beam([0, -0.4, 0], [0, slope - 0.4, -len], 3.48, 0.62, C, 0)
        for (const t of [0.3, 0.79]) {
          const top = y + slope * t - 0.43
          route.box(0, top / 2 - y, -len * t, 3.02, top, 0.88, C)
        }
      },
    )
  })
  route.finish('causeway')
  carve(k)
  k.finish('spire')
}
export function lamp(k: Kit, x: number, y: number, z: number, post = false) {
  if (post) {
    k.mod('Foot', x, y, z, 0.44, 0.46, D, bronze, 1)
    k.cyl(x, y + 1.47, z, 0.072, 2.9, B, bronze, 7)
    y += 2.86
  }
  k.mod('Lantern', x, y, z, 0.48, 0.73, L, light, 1)
  for (const dy of [0.085, 0.56]) k.cyl(x, y + dy, z, 0.26, 0.086, G, bronze, 6, 0.72)
  for (let i = 0; i < 6; i++) {
    const dx = sin((i * pi) / 3) * 0.203,
      dz = cos((i * pi) / 3) * 0.203
    k.beam(
      [x + dx * 0.88, y + 0.08, z + dz * 0.88],
      [x + dx * 1.19, y + 0.56, z + dz * 1.19],
      0.018,
      0.018,
      B,
      bronze,
    )
  }
  if (!post) {
    k.cyl(x, y - 0.045, z, 0.025, 0.24, G, bronze, 6)
    k.cyl(x, y - 0.181, z, 0.048, 0.155, 0xb33624, 0, 7, 0.31)
  }
  k.cyl(x, y + 0.696, z, 0.25, 0.23, B, bronze, 6, 0.14)
  if (!k.site) lights.push(k.point(x, y + 0.27, z))
}
export { glazing }
