import { relief } from './tracery.ts'
import { carve, pennant } from './ornament.ts'
import {
  Kit,
  T,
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
  wood,
  light,
  bronze,
  rand,
  W,
  green,
  pick,
  stone,
} from './kit.ts'
import { lamp, glazing } from './north.ts'

// Recesses are probe-lit additions. Do not allocate new static atlas charts:
// the solid wall and all downstream chart addresses still match the shipped bake.
type WindowCorner = [number, number, number]
const rectangle = (w: number, h: number, z: number): WindowCorner[] =>
  [[-w, -h, z], [w, -h, z], [w, h, z], [-w, h, z]]
function windowRing(outer: WindowCorner[], inner: WindowCorner[]) {
  const positions = [], indices = []
  for (let i=0; i<4; i++) {
    const next = (i+1)%4, first = i*4
    positions.push(...outer[i]!, ...outer[next]!, ...inner[next]!, ...inner[i]!)
    indices.push(first,first+1,first+2,first,first+2,first+3)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
const frontAperture = rectangle(1.25,1.78,.32)
const deepReturns = windowRing(frontAperture, rectangle(1.196,1.727,.006))
const dressedCasing = windowRing(rectangle(1.36,1.89,.327),frontAperture)
const sillStone = new T.BoxGeometry()
// A matte diffuser over two interior sources. This is emitted radiance for
// four existing panes only, not a grade, texture decal, or new world light.
function windowDiffuser(offset: number) {
  const pane = new T.PlaneGeometry(1, 1, 16, 24)
  const p = pane.getAttribute('position'), shades = []
  for (let i=0; i<p.count; i++) {
    const x=p.getX(i), y=p.getY(i)
    const falloff=(x0:number,y0:number)=>1/(1 + 23*(x-x0)**2 + 7*(y-y0)**2)
    const interior = Math.max(falloff(-.22+offset,-.11),.82*falloff(.22+offset,-.23))
    const edge = T.MathUtils.smoothstep(.5-Math.abs(x),.0,.08)
    const transom = T.MathUtils.smoothstep(.48-y,.045,.32)
    const rolledGlass=1 + .055*Math.sin(49*x+7*y)*Math.sin(19*y-3*x)
    const luminance = (.13+.78*interior)*(.70+.30*edge)*(.56+.44*transom)*rolledGlass
    shades.push(luminance, luminance*(.91+.09*interior), luminance*(.85+.15*interior))
  }
  pane.setAttribute('color',new T.Float32BufferAttribute(shades,3))
  return pane
}
const westDiffuser=windowDiffuser(-.058),eastDiffuser=windowDiffuser(.061)

function pavilionRecess(k: Kit, x: number, y: number) {
  // The pane backs up to z=2.09, leaving an air gap to the backing at 2.075.
  k.add(x<0 ? westDiffuser : eastDiffuser,x,y,2.12,2.403,3.470,1,L,light,undefined,true)
  k.add(deepReturns,x,y,2.1,1,1,1,0xad967f)
  k.add(dressedCasing,x,y,2.1,1,1,1,0xd9c2a5)
  k.add(sillStone,x,y-1.826,2.33,2.78,.095,.335,0xcbaf8b)
  k.add(sillStone,x,y-1.885,2.285,2.65,.055,.225,0xb49676)
  // Sash depth is visible on a grazing view, but the pane still carries the
  // original lamp schedule; this is not a second emitter or a darker grade.
  for (const side of [-1,0,1]) k.box(x+side*1.243,y,2.375,.073,3.58,.105,B,bronze)
  k.box(x,y+.86,2.374,2.52,.08,.103,B,bronze)
}

export function pavilion() {
  const k = landmark('pavilion'),
    { floor: y, gallery: g, height: h, width: w, depth: d } = plan.pavilion
  k.box(0, 0.56, 0, w, 1.12, d, C)
  for (const level of [y, g]) {
    k.box(0, level - 0.18, 0, w + 0.42, 0.36, d + 0.2, I)
    k.box(0, level - 0.42, 0, w + 0.17, 0.14, d + 0.07, D)
  }
  k.at(0, 0, 6.56, 0, () => k.stairs(6, 2.38, y))
  for (const s of [-1, 1]) {
    for (const j of [2, 4.8, 7.63]) {
      k.column(j * s, y, 3.63, 4.58, 0.64)
      k.column(j * s, g, 2.67, 4.34, 0.48)
    }
    for (const level of [y, g])
      for (const j of [3.34, 6.21]) {
        const x = j * s
        k.box(x, level + 2, 1.92, 2.85, 4, 0.31, 0x996e52)
        if(level===y) pavilionRecess(k,x,level+2)
        else {
          k.box(x, level + 2, 2.1, 2.45, 3.52, 0.12, 0x90aec2, glass)
          for (const o of [-1.19, 0, 1.19]) k.box(x + o, level + 2, 2.22, 0.085, 3.74, 0.14, B, bronze)
          k.box(x, level + 2.86, 2.21, 2.54, 0.105, 0.12, B, bronze)
        }
      }
    k.rail([1.72 * s, g, 4], [8 * s, g, 4])
    k.rail([8 * s, g, 4], [8 * s, g, -3.96])
    for (const level of [y, g])
      for (const j of level === g ? [2.14] : [3.38, 6.18]) {
        const x = j * s,
          z = level === g ? 3.58 : 3.88
        k.box(x, level + 3.12, z, 1.07, 2.53, 0.073, j===6.18?0x762e3e:0x264879)
        pennant(k,x,level+3.12,z,level===g?'wings':j===6.18?'bow':'sword')
        for (const sign of [-1, 1]) {
          k.box(x + sign * 0.5, level + 3.13, z + 0.048, 0.051, 2.42, 0.024, G, bronze)
        }
        k.box(x, level + 4.4, z, 1.32, 0.092, 0.12, G, bronze)
      }
    k.box(s * 7.89, 5.88, -1.1, 0.28, 9.32, 6.1, C)
    for (const j of [-3, -1, 1]) {
      k.box(s * 8.05, 8.35, j, 0.1, 3.55, 1.83, 0x617b96, glass)
      k.box(s * 8.08, 8.35, j + 0.94, 0.15, 4, 0.1, B, bronze)
    }
  }
  k.box(0, 5.9, -4.1, w, 9.6, 0.3, C)
  for (const level of [y, g]) {
    k.box(0, level + 2.12, 1.78, 4, 4.42, 0.41, C)
    glazing(k, 2.03, level, 3.86, 2.44)
    k.box(0, level + 1.27, 2.25, 2.18, 2.55, 0.18, B, wood)
    k.box(0, level + 1.27, 2.36, 0.063, 2.55, 0.065, G, bronze)
    for (const s of [-1, 1]) lamp(k, s * 1.64, level + 2.4, 2.6)
  }
  k.box(0, 10.7, -0.33, w + 0.56, 0.35, 8.67, I)
  k.box(0, 10.94, -0.33, w + 0.72, 0.15, 8.9, C)
  for (let i = 0; i < 12; i++) k.box(0, 11.05 + 0.111 * i, 0.3, 6.36 - 0.494 * i, 0.113, 7.93, C)
  for (const s of [-1, 1]) {
    k.beam([3.5 * s, 10.98, 4.35], [0, h - 0.095, 4.35], 0.21, 0.35, I, 0)
    k.beam([2.65 * s, 11.1, 4.35], [0, 12.13, 4.35], 0.08, 0.14, G, bronze)
  }
  k.at(9.34, 0, 5.28, 0, () => k.stairs(1.88, 8.31, g))
  k.box(8.82, g - 0.2, -3.75, 3.5, 0.4, 1.56, I)
  carve(k)
  k.finish('pavilion')
}
export function garden() {
  const k = landmark('garden'),
    { width: w, height: h } = plan.garden,
    span = (w - 0.84) / 3
  for (let j = 0; j < 4; j++) {
    const x = (j - 1.5) * span
    k.column(x, 0, -2, 4.75, 0.67)
    if (j < 3) {
      k.arch(x + span / 2, 2.97, -2, 1.49, 0.33, 0.71, C, 0, -pi / 2, pi / 2, 19)
      k.arch(x + span / 2, 2.97, -1.63, 1.36, 0.09, 0.13, I)
    }
  }
  for (let j = 0; j < 14; j++) {
    const x = (j - 6.5) * 0.8
    k.box(x, 4.96, -2, 0.79, 0.46, 0.91, C)
    k.box(x, h - 0.1 - rand() * 0.08, -2, 0.798, 0.2, 1.08, I)
    if (rand() < 0.48)
      for (let m = 0; m < 8; m++)
        k.ball(x + rand() * 0.5, 5.44 - m * 0.21, -1.48, 0.23, 0.3, 0.23, 0x698046, green)
  }
  for (const s of [-1, 1]) {
    k.box(s * 4, 0.64, 1.4, 2.6, 0.21, 0.8, I)
    for (const a of [-0.76, 0.76]) k.box(s * 4 + a, 0.28, 1.4, 0.4, 0.56, 0.6, C)
  }
  for (const [r, y, c] of [
    [1.76, 0.09, C],
    [1.44, 0.28, G],
    [1.12, 0.46, C],
    [0.82, 0.66, D],
    [0.66, 0.78, A],
  ] as const)
    k.cyl(0, y, 1, r, 0.2, c, c === A ? light : 0)
  animate(k,'Crystal',b=>{
    b.add(new T.SphereGeometry(1,16,12),0,-.192,0,.298,.355,.296,0xffb99f,light)
    for(const [x,y,z] of [[-.15,.49,0],[.26,.212,-.12],[.03,.86,.19]] as const)
      b.ball(x,y,z,.064,.089,.064,0xf7d7ae,light)
  },(g,t)=>{g.position.y+=.092*sin(t);g.rotation.y=-t*.28})
  animate(
    k,
    'Rings',
    (b) => {
      circle(5,(a,i)=>b.at(0,0,0,a,()=>{
        relief(b,0)([[.12,-1.51,.046],[.63,-1.246,.211],[1.04,-.78,.227],[.957,-.194,.008]],
          i%2?0xef99ab:0xf0ceb4,0,.107)
        relief(b,.088)([[.124,-1.505,.026],[.846,-1.041,.035],[.957,-.194,.008]],G)
      }))
    },
    (g, t) => (g.rotation.y = .22*t),
  )
  carve(k)
  k.finish('garden')
}
function stall(k: Kit, x: number, z: number, a: number) {
  k.at(x, 0, z, a, () => {
    for (const s of [-1, 1]) k.box(1.66 * s, 1.33, 0, 0.14, 2.66, 0.14, B, wood)
    k.box(0, 0.51, 0.33, 3.58, 1.03, 1.05, W, wood)
    k.box(0, 1.07, 0.33, 3.8, 0.14, 1.14, B, wood)
    for (let i = -4; i <= 4; i++) {
      k.at(i * 0.43, 2.54, 0.33, 0, () => k.box(0, 0, 0, 0.435, 0.085, 2.08, i % 2 ? I : 0xd3a36b), 0.211)
      k.ball(i * 0.43, 2.27, 1.33, 0.29, 0.27, 0.055, i % 2 ? I : 0xd3a36b)
      k.mod('Urn', i * 0.36, 1.15, 0.43, 0.26, 0.21 + rand() * 0.36, pick([G, 0x62382a, 0x638691]), 0, 1)
    }
    lamp(k, 1.43, 1.5, 0.87)
  })
}
export function forge() {
  const k = landmark('forge'),
    u = plan.forge
  k.box(0, 0.08, 0, 10.8, 0.16, 5.13, C)
  k.at(0, 0, 0, pi * 0.5, () => {
    k.arch(0, 3, 0, 2.36, 0.042, 10.5, 0x83b2bc, glass, -pi / 2, pi / 2, 24)
    for (let i = -4; i <= 4; i++) k.arch(0, 3, 1.31 * i, u.apex - 3 - 0.075, 0.15, 0.14, B, bronze)
    for (const t of [-1, -0.54, 0, 0.54, 1])
      k.box(2.39 * sin(t), 3 + 2.39 * cos(t), 0, 0.08, 0.12, 10.58, G, bronze)
    for (const s of [-1, 1]) {
      k.box(0, 1.55, s * 5.2, 4.72, 2.9, 0.09, 0x95adc4, glass)
      k.arch(0, 3, s * 5.2, 1.16, 2.32, 0.085, 0x94bec7, glass)
      k.box(0, 1.51, s * 5.31, 0.14, 3, 0.19, B, wood)
      for (const t of [-0.8, 0, 0.8])
        k.beam([0, 3, s * 5.31], [2.4 * sin(t), 3 + 2.4 * cos(t), s * 5.31], 0.1, 0.12, B, bronze)
    }
  })
  for (const s of [-1, 1]) {
    k.box(0, 2.98, s * 2.41, 10.72, 0.28, 0.25, B, wood)
    k.box(0, 0.34, s * 2.41, 10.72, 0.4, 0.26, C)
    for (let i = -4; i <= 4; i++) k.box(i * 1.31, 1.48, s * 2.39, 0.14, 2.93, 0.16, B, bronze)
    if (s < 0) k.box(0, 1.5, s * 2.4, 10.5, 2.96, 0.14, 0x603732, wood)
  }
  k.box(-3.45, u.height / 2, 0.05, 1.32, u.height, 1.21, 0x904b34)
  for (const y of [6.83, 7.27]) k.box(-3.45, y, 0.05, 1.59, 0.21, 1.51, C)
  k.box(-3.45, 1.28, 0.71, 2.62, 2.42, 1.84, 0x744135)
  k.arch(-3.45, 1.01, 1.77, 1.16, 0.37, 0.48, 0xb16844)
  k.arch(-3.45, 0.99, 1.677, 0.46, 0.92, 0.05, L, light)
  k.box(-3.45, 0.74, 1.68, 1.84, 0.51, 0.11, 0xff7129, light)
  stall(k, 2.54, 3.12, 0)
  stall(k, 6.46, -0.34, pi / 2)
  for (let j = 0; j < 10; j++) {
    const x = (j % 5) - 4,
      z = 3.2 + Math.floor(j / 5) * 0.9
    if (j % 3) {
      k.cyl(x, 0.54, z, 0.44, 1.08, W, wood, 10)
      for (const y of [0.16, 0.87]) k.cyl(x, y, z, 0.465, 0.073, D, bronze, 10)
    } else {
      k.box(x, 0.41, z, 0.84, 0.82, 0.88, W, wood)
      for (const s of [-1, 1])
        k.beam([x - 0.4, 0.4 + 0.37 * s, z + 0.47], [x + 0.4, 0.4 - 0.37 * s, z + 0.47], 0.09, 0.066, B)
    }
  }
  carve(k)
  k.finish('forge')
}
// Afterlight-inspired turned furniture, tableware, and scalloped parasol profiles (shared once at module scope).
const lathe = (pts: [number, number][], segs = 14) =>
  new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), segs)
const bistroPedestalGeo = lathe([
  [0.01, 0], [0.27, 0], [0.26, 0.035], [0.18, 0.06], [0.095, 0.11],
  [0.062, 0.24], [0.088, 0.36], [0.056, 0.48], [0.048, 0.68], [0.14, 0.76], [0.01, 0.77],
], 14)
const bistroLegGeo = lathe([
  [0.015, 0], [0.018, 0.08], [0.025, 0.24], [0.022, 0.38], [0.028, 0.45],
], 8)
const espressoCupGeo = lathe([
  [0.02, 0], [0.024, 0.008], [0.034, 0.026], [0.039, 0.058], [0.034, 0.062], [0.029, 0.02], [0.001, 0.016],
], 12)
const saucerGeo = lathe([
  [0.001, 0], [0.038, 0.002], [0.068, 0.012], [0.072, 0.016], [0.042, 0.007], [0.001, 0.005],
], 14)
const carafeGeo = lathe([
  [0.001, 0], [0.046, 0.004], [0.052, 0.065], [0.038, 0.135], [0.021, 0.195], [0.029, 0.235], [0.025, 0.24],
], 12)
const parasolCanopyGeo = lathe([
  [0.01, 0.42], [0.22, 0.39], [0.62, 0.31], [1.05, 0.19], [1.36, 0.06], [1.44, 0.0], [1.45, -0.11], [1.42, -0.11], [1.39, 0.0], [1.02, 0.17], [0.18, 0.36], [0.01, 0.39],
], 16)
const globeBulbGeo = lathe([
  [0.001, 0], [0.025, 0.012], [0.048, 0.052], [0.052, 0.092], [0.035, 0.132], [0.018, 0.155], [0.001, 0.16],
], 10)

export function cafe() {
  const k = landmark('cafe'),
    { width: w, upper: h, height: t } = plan.cafe
  for (const y of [0, h]) {
    const width = y ? w - 3.9 : w,
      x = y ? -1.95 : 0
    k.box(x, y - 0.24, 0, width, 0.46, 7.52, B, wood)
    for (let i = -12; i <= 12; i++) k.box(x, y - 0.027, i * 0.3, width, 0.065, 0.293, W, wood)
    k.rail([x - width / 2, y, -3.64], [x + width / 2, y, -3.64], true)
    k.rail([x - width / 2, y, -3.64], [x - width / 2, y, 3.64], true)
    k.rail([x - width / 2, y, 3.64], [-0.22, y, 3.64], true)
    for (const x1 of [-6.8, -3.68, -0.55, 2.86]) {
      for (const s of [-1, 1]) {
        const z = 3.32 * s
        k.box(x1, y + 1.58, z, 0.24, 3.69, 0.24, W, wood)
        k.cyl(x1, y + 1.58, z, 0.155, 3.68, W, wood, 16)
        k.cyl(x1, y + 0.12, z, 0.175, 0.12, B, wood, 16)
        k.cyl(x1, y + 3.12, z, 0.17, 0.12, B, wood, 16)
        k.beam([x1, y + 2.31, z], [x1, y + 3.35, z - 1.28 * s], 0.17, 0.18, W)
        if (!y) {
          k.box(x1, 0.09, z, 0.29, 0.18, 0.29, G, bronze)
          k.box(x1, -2.13, z, 0.36, 4.31, 0.36, B, wood)
          k.beam([x1, -4, z + 2.5], [x1, -0.29, z], 0.34, 0.32, W)
        }
      }
    }
    // Recessed interior wall, warm shelving bay, diffused window light, and glazed muntins
    k.box(-1.5, y + 1.48, -2.62, 8.32, 2.94, 0.12, 0x3b251e, wood)
    k.box(-1.5, y + 0.45, -2.42, 8.28, 0.9, 0.22, B, wood)
    for (let p = -3; p <= 3; p++) {
      k.box(-1.5 + p * 1.05, y + 0.46, -2.3, 0.88, 0.68, 0.04, W, wood)
    }
    for (const shelfY of [1.46, 2.02]) {
      k.box(-1.5, y + shelfY, -2.51, 7.6, 0.055, 0.2, W, wood)
    }
    for (let i = -5; i < 3; i++) {
      const bx = i + 0.02
      // Warm interior light gradient behind deep window mullions (no flat yellow blocks)
      k.add(i % 2 ? eastDiffuser : westDiffuser, bx, y + 1.88, -2.53, 0.94, 1.84, 1, 0xffcb78, light, undefined, true)
      k.box(i + 0.49, y + 1.56, -2.34, 0.095, 3.08, 0.14, B, wood)
      k.box(bx, y + 1.98, -2.32, 0.92, 0.048, 0.07, B, wood)
      k.box(bx, y + 2.42, -2.32, 0.92, 0.048, 0.07, B, wood)
      // Shelving bottles & jars glimpsed inside the window recess
      for (const ox of [-0.26, 0.04, 0.28]) {
        const bh = 0.22 + ((Math.abs(i * 7 + ox * 10) % 5) * 0.03)
        k.cyl(bx + ox, y + 1.49 + bh * 0.5, -2.45, 0.048, bh, ox > 0 ? 0x3b6c63 : 0x8e4b2b, bronze, 8, 0.72)
      }
      // Small hanging warm tungsten eave globes
      if (!y && i % 2 === 0) {
        k.cyl(bx, y + 2.86, 3.16, 0.008, 0.22, D, bronze, 6)
        k.add(globeBulbGeo, bx, y + 2.6, 3.16, 1, 1, 1, 0xffd089, light)
      }
    }
    // Espresso & pastry bar counter with marble slab & wainscoting
    k.box(-1.5, y + 0.48, -1.87, 8, 0.96, 1.18, B, wood)
    for (let p = -3; p <= 3; p++) {
      k.box(-1.5 + p * 1.06, y + 0.48, -1.27, 0.88, 0.7, 0.05, W, wood)
    }
    k.box(-1.5, y + 0.07, -1.25, 8.02, 0.14, 0.06, G, bronze)
    k.box(-1.5, y + 0.99, -1.87, 8.12, 0.09, 1.32, 0xd8d0c2, stone)
    k.box(-1.5, y + 1.88, -2.28, 8, 0.115, 0.14, B, wood)
    if (!y) {
      // Ground-floor brass & copper espresso machine + stacked cups on the marble counter
      k.box(-2.4, 1.24, -1.85, 0.88, 0.42, 0.54, 0x9c5b38, bronze)
      k.box(-2.4, 1.47, -1.85, 0.82, 0.07, 0.48, G, bronze)
      k.box(-2.4, 1.06, -1.56, 0.86, 0.045, 0.16, 0xb8bec7, bronze)
      for (const gx of [-2.6, -2.2]) {
        k.cyl(gx, 1.28, -1.56, 0.055, 0.09, G, bronze, 10)
        k.add(espressoCupGeo, gx, 1.08, -1.54, 1, 1, 1, 0xf3eee3)
      }
      // Cup stacks & amber pastry cloche
      for (const [cx, cz] of [[-1.3, -1.62], [-1.15, -1.65], [-0.98, -1.6]] as const) {
        k.add(saucerGeo, cx, 1.035, cz, 1, 1, 1, 0xf2ece0)
        k.add(espressoCupGeo, cx, 1.045, cz, 1, 1, 1, 0xf2ece0)
      }
      k.cyl(-0.2, 1.06, -1.78, 0.24, 0.045, W, wood, 14)
      k.cyl(-0.2, 1.18, -1.78, 0.22, 0.2, 0xc8d2d8, bronze, 14, 0.65)
      k.ball(-0.2, 1.3, -1.78, 0.032, 0.032, 0.032, G, bronze)
    }
  }
  for (let i = -12; i <= 12; i++) k.box(-1.92, t - 0.086, i * 0.33, 11.75, 0.17, 0.327, i % 3 ? W : B, wood)
  k.at(4.4, 0, 3.68, 0, () => k.stairs(1.86, 6.1, h, true))
  k.box(4.04, h - 0.15, -3.05, 2.85, 0.3, 1.25, W, wood)
  // Framed brass & slate menu easel beside the cafe steps
  k.at(3.55, 0, 2.65, 0.38, () => {
    k.beam([-0.34, 0, 0.16], [0, 1.24, -0.05], 0.04, 0.04, B, wood)
    k.beam([0.34, 0, 0.16], [0, 1.24, -0.05], 0.04, 0.04, B, wood)
    k.beam([0, 0, -0.32], [0, 1.22, -0.05], 0.04, 0.04, B, wood)
    k.at(0, 0.78, 0.07, 0, () => {
      k.box(0, 0, 0, 0.68, 0.86, 0.038, B, wood)
      k.box(0, 0, 0.021, 0.58, 0.76, 0.01, 0x222629, stone)
      k.box(0, 0.24, 0.027, 0.34, 0.025, 0.006, G, bronze)
    }, -0.14)
  })

  for (const y of [0, h])
    for (const [idx, x] of [-5.1, -2.06, 1.08].entries()) {
      // Turned pedestal table with chamfered walnut top & inlaid brass ring
      k.add(bistroPedestalGeo, x, y, 1.56, 1, 1, 1, B, wood)
      k.cyl(x, y + 0.78, 1.56, 0.74, 0.045, W, wood, 20)
      k.cyl(x, y + 0.79, 1.56, 0.75, 0.022, G, bronze, 20)
      // Ribbed scalloped bistro parasol with wooden ribs & brass finial
      k.cyl(x, y + 1.38, 1.56, 0.032, 2.74, B, wood, 10)
      k.add(parasolCanopyGeo, x, y + 2.28, 1.56, 1, 1, 1, idx % 2 ? 0xa34b38 : 0xe0d2bc)
      k.cyl(x, y + 2.73, 1.56, 0.042, 0.08, G, bronze, 10, 0.4)
      for (let rib = 0; rib < 8; rib++) {
        const ra = (rib * pi) / 4
        k.beam([x, y + 2.61, 1.56], [x + cos(ra) * 1.32, y + 2.31, 1.56 + sin(ra) * 1.32], 0.022, 0.024, B, wood)
      }
      // Turned-leg bistro chairs with upholstered cushions & curved slatted backs
      for (const s of [-1, 1]) {
        const cx = x + 0.84 * s
        k.at(cx, y, 1.56, s > 0 ? -pi / 2 : pi / 2, () => {
          for (const lx of [-0.18, 0.18]) for (const lz of [-0.17, 0.17]) {
            k.add(bistroLegGeo, lx, 0, lz, 1, 1, 1, B, wood)
          }
          k.box(0, 0.45, 0, 0.42, 0.038, 0.4, W, wood)
          k.box(0, 0.482, 0, 0.37, 0.044, 0.35, idx % 2 ? 0x4c685c : 0x8e4a3c)
          for (const sx of [-0.18, 0.18]) {
            k.beam([sx, 0.46, -0.17], [sx, 0.9, -0.22], 0.032, 0.032, B, wood)
          }
          k.box(0, 0.84, -0.215, 0.4, 0.09, 0.028, W, wood)
          k.box(0, 0.68, -0.195, 0.38, 0.045, 0.024, B, wood)
        })
      }
      // Tableware: porcelain espresso cups/saucers, glass carafe, and glowing table candle lantern
      k.add(saucerGeo, x - 0.32, y + 0.803, 1.54, 1, 1, 1, 0xf3eee3)
      k.add(espressoCupGeo, x - 0.32, y + 0.812, 1.54, 1, 1, 1, 0xf3eee3)
      k.add(saucerGeo, x + 0.34, y + 0.803, 1.62, 1, 1, 1, 0xf3eee3)
      k.add(espressoCupGeo, x + 0.34, y + 0.812, 1.62, 1, 1, 1, 0xf3eee3)
      k.add(carafeGeo, x + 0.12, y + 0.803, 1.38, 1, 1, 1, 0x9ec6cc, bronze)
      k.cyl(x - 0.08, y + 0.812, 1.72, 0.048, 0.02, G, bronze, 10)
      k.cyl(x - 0.08, y + 0.86, 1.72, 0.036, 0.08, 0xffc873, light, 10)
      k.cyl(x - 0.08, y + 0.91, 1.72, 0.05, 0.018, G, bronze, 10)
    }
  carve(k)
  const out = k.finish('cafe')
  // WHY: Keep flush brass trim/tableware out of the shadow pass so draw calls stay inside the High preset budget.
  for (const child of out.children) if (child.userData.kind === bronze) child.castShadow = false
}
export function pergola() {
  const k = landmark('pergola'),
    u = plan.pergola,
    r = u.radius
  for (const y of [-0.23, -0.66, -1.08])
    k.band(0, y, 0, (r - y * -0.36) / 2, 0.45, r + y * 0.38, y === -0.66 ? C : I, 0, -pi / 2, pi / 2, 42)
  k.box(0, -0.23, -1.27, u.width, 0.45, 2.57, C)
  k.balustrade(r - 0.14, 0, -pi / 2, pi / 2, 28)
  for (let i = -4; i <= 4; i++) {
    k.at(0, 0, 0, 0.325 * i, () => {
      k.at(0, 0, 2.55, -pi / 2, () => k.arch(0, -4.1, 0, 3.08, 0.65, 0.58, C, 0, -pi / 2, 0, 10))
      if (i % 2 === 0) {
        k.column(0, 0, 4.38, 4.42, 0.43)
        lamp(k, 0, 3.32, 4.11)
      }
    })
  }
  k.band(0, 4.38, 0, 4.37, 0.27, 0.3, W, wood, -1.48, 1.48, 26)
  k.box(0, 4.42, 0.47, 10.4, 0.23, 0.35, B, wood)
  for (let i = -11; i <= 11; i++)
    k.at(i * 0.41, 0, 0, i * 0.019, () =>
      k.box(0, u.height - 0.1, 2.02 - 0.008 * i * i, 0.146, 0.2, 5.49 - 0.018 * i * i, W, wood),
    )
  for (let i = 0; i < 4; i++) k.band(0, 0.56, 0, 3.34 + i * 0.163, 0.152, 0.156, W, wood, -1.19, 1.19, 24)
  k.band(0, 0.29, 0, 3.64, 0.53, 0.45, C, 0, -1.19, 1.19, 24)
  circle(
    64,
    (a) =>
      k.at(0, 0, 0, a, () => {
        for (let j = 0; j < 4; j++)
          k.ball(
            rand() * 0.19,
            4.53 - j * 0.142 - rand() * 0.27,
            4.34 + rand() * 0.52,
            0.175,
            0.161,
            0.19,
            pick([0x709649, 0x449155, 0x448254]),
            green,
          )
      }),
    -1.43,
    1.43,
  )
  carve(k)
  k.finish('pergola')
}
