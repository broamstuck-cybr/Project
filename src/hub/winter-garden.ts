import { Kit, T, type P, G, B, bronze, stone, glass, light, green, pi, cos, sin } from './kit.ts'
import { pipe as bend, turn } from './ironwork.ts'
import { cutStone } from './masonry.ts'
import { relief } from './tracery.ts'

const iron = 0x374143, verdigris = 0x42716b, worn = 0x98704b, oxide = 0x7b4930
const sides = [-1, 1]
const span = 5.18, ridge = 4.73, centre = .5, awning = 3
const pane = new T.PlaneGeometry()
const fanlight = new T.CircleGeometry(1, 26, 0, pi)
const casing = new T.BoxGeometry()
const latch = new T.SphereGeometry(1, 8, 5)
function stud(k: Kit, x: number, y: number, z: number, r: number, c = G) {
  k.add(latch, x, y, z, r, r, r, c, bronze)
}
function pipe(k: Kit, a: P, b: P, width: number, c = iron) {
  k.beam(a, b, width, width, c, bronze, true)
}
// WHY: Sweep a chamfered section along the ellipse so the returns and both metal lips catch grazing light.
function arch(k: Kit, x: number, y: number, z: number, rx: number, ry: number,
  thickness: number, depth: number, c: number, a = -pi / 2, b = pi / 2, material = bronze) {
  const h = thickness / 2, d = depth / 2, lip = Math.min(h * .53, d * .48, .018)
  const profile = [
    [-h + lip, d], [h - lip, d], [h, d - lip], [h, -d + lip],
    [h - lip, -d], [-h + lip, -d], [-h, -d + lip], [-h, d - lip],
  ] as const
  const vertices: number[] = [], indices: number[] = []
  const steps = Math.max(4, Math.ceil((b - a) * (4 + Math.min(rx, 2) * 3)))
  for (let i = 0; i <= steps; i++) {
    const theta = a + (b - a) * i / steps
    for (const [r, s] of profile) vertices.push((rx + r) * sin(theta), (ry + r) * cos(theta), s)
    if (!i) continue
    for (let j = 0; j < 8; j++) {
      const p = i * 8 + j, q = i * 8 + (j + 1) % 8
      indices.push(p - 8, p, q, p - 8, q, q - 8)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  k.add(g, x, y, z, 1, 1, 1, c, material)
}

function windowHead(k: Kit, rx: number, ry: number, drop: number, bars: number, tint: number) {
  arch(k, 0, 0, 0, rx, ry, .105, .161, iron)
  arch(k, 0, 0, .073, rx - .055, ry - .055, .021, .021, worn)
  arch(k, 0, 0, 0, rx * .48, ry * .48, .034, .065, verdigris)
  k.add(fanlight, 0, 0, -.012, rx, ry, 1, tint, glass)
  for (let n = 1; n < bars; n++) {
    const t = pi * (n / bars - .5)
    const dx = rx * sin(t), dy = ry * cos(t)
    const start = n % 2 ? .48 : .12
    pipe(k, [start * dx, start * dy, .023], [dx, dy, .023], n % 2 ? .021 : .032)
    stud(k, .48 * dx, .48 * dy, .047, .024, worn)
  }
  k.add(casing, 0, 0, 0, rx * 2 + .14, .082, .104, iron, bronze)
  k.add(casing, 0, -.048, .022, rx * 2 + .08, .014, .089, worn, bronze)
  k.at(0, 0, 0, 0, () => {
    k.cyl(0, 0, 0, .141, .15, iron, bronze, 16)
    k.cyl(0, .076, 0, .11, .025, G, bronze, 16, .87)
  }, pi / 2)
  for (const s of sides) {
    k.cyl(rx * s, -drop / 2, 0, .052, drop + .04, iron, bronze, 10)
    k.cyl(rx * s, 0, 0, .082, .163, verdigris, bronze, 12, .85)
  }
  for (let i = 1; i < bars; i++) {
    const x = rx * (2 * i / bars - 1)
    pipe(k, [x, 0, 0], [x, -drop, 0], i === bars / 2 ? .047 : .029)
  }
  const count = Math.ceil(drop / .57)
  for (let j = 1; j <= count; j++) {
    const low = -drop * j / count
    pipe(k, [-rx, low, .007], [rx, low, .007], j === count ? .081 : .031)
    if (j !== 1 && j !== count) continue
    for (let i = 0; i < bars; i++) {
      const x = rx * ((2 * i + 1) / bars - 1)
      if (j === count && i > 0 && i < bars - 1) continue
      k.add(pane, x, low + drop / (2 * count), -.013, 2 * rx / bars, drop / count, 1,
        i % 3 === 1 ? 0xc68c48 : tint, glass)
    }
  }
}

const shoe = turn([
  [.18, 0], [.183, .044], [.163, .066], [.144, .079], [.148, .13], [.131, .143],
  [.122, .223], [.095, .27], [.082, .39], [.067, .419],
])
const cap = turn([
  [.071, 0], [.087, .04], [.126, .09], [.132, .123], [.157, .162], [.157, .228],
  [.169, .243], [.163, .268], [.099, .301], [.077, .337],
])

function support(k: Kit, x: number) {
  const z = 1.667
  k.add(shoe, x, .74, z, .86, 1, .86, iron, bronze)
  k.cyl(x, 2.807, z, .074, 3.86, verdigris, bronze, 14, .89)
  k.add(cap, x, 3.17, z, 1, 1, 1, iron, bronze)
  for (const h of [.873, 1.036, 1.28, 3.208, 3.343, 3.42, 4.515])
    k.cyl(x, h, z, h < 1 || h > 3.3 ? .139 : .092, .032, worn, bronze, 14)
  k.at(x, 0, z, -pi / 2, () => {
    const brace = relief(k, 0)
    brace([[0, 2.94, .051], [.14, 3.6, .057], [.57, 4.19, .098], [1.37, 4.575, .048]], iron, bronze, .053)
    brace([[0, 3.51], [.17, 4.07], [.49, 4.28], [.62, 4.12], [.49, 4.06]], worn, bronze, .026)
    for (const [a, h] of [[.07, 3.35], [.21, 3.74], [.57, 4.16], [1.03, 4.448]] as const)
      stud(k, a, h, 0, .063)
  })
}

const glaze = [0x336c63, 0x316257, 0x659487, 0x639888, 0x608174, 0x538778]
function wainscot(k: Kit, width: number) {
  cutStone(k, [0, .246, 0], [width, .61, .738], 0x523d31)
  for (const side of sides) {
    k.at(0, .238, side * .374, side > 0 ? 0 : pi, () => {
      for (let j = -2; j <= 2; j++) for (let n = 0; n < 22; n++) {
        const x = (n - 10.5) * width / 22
        const tone = Math.floor((1 + cos(29 * x + j * 7.731)) * 2.97)
        const shade = j === 1 ? (n % 3 === 2 ? worn : 0xd8b178) : j === -2 ? 0x204439 : glaze[tone]!
        k.add(pane, x, j * .114, .003, width / 22 - .006, .108, 1, shade)
      }
      for (const h of [-.22, .24]) pipe(k, [-width / 2, h, .009], [width / 2, h, .009], .057, verdigris)
    })
  }
  cutStone(k, [0, .722, 0], [width + .058, .047, .848], 0xcdb488, .019)
  for (const side of sides) {
    pipe(k, [-width / 2, .635, side * .403], [width / 2, .635, side * .403], .038, G)
    for (let i = -3; i <= 3; i++)
      stud(k, .328 * i, .635, side * .406, .027, worn)
  }
}

const canopyTint = [0x919b92, 0x85a6ad, 0xa8b6b8]
function vault(k: Kit) {
  const pitch = span / 3, rx = awning - centre, ry = 1.86
  k.at(0, ridge, centre, -pi / 2, () => {
    for (let rib = -3; rib <= 3; rib++) {
      const z = rib * pitch
      arch(k, 0, 0, z, rx, ry, .119, .106, iron)
      arch(k, 0, 0, z, rx - .22, ry - .22, .074, .144, verdigris)
      for (let n = -9; n <= 9; n++) {
        const a = (n - .5) * pi / 19, b = (n + .5) * pi / 19
        const vx = (n % 2 ? rx : rx - .22), vy = (n % 2 ? ry : ry - .22)
        const wx = n % 2 ? rx - .22 : rx, wy = n % 2 ? ry - .22 : ry
        pipe(k, [vx * sin(a), vy * cos(a), z], [wx * sin(b), wy * cos(b), z], .047, iron)
      }
      for (const s of sides) k.add(casing, s * (rx - .11), 0, z, .418, .165, .278, iron, bronze)
      if (rib === 3) continue
      for (let panel = -5; panel < 5; panel++) {
        const a = panel * pi / 10, b = (panel + 1) * pi / 10
        if (panel === 2 || panel === -3 || (panel === 0 && rib % 2 === 0)) {
          const glassStrip = new T.CylinderGeometry(1, 1, 1, 5, 1, true, a, b - a).rotateX(-pi / 2)
          k.add(glassStrip, 0, 0, z + pitch / 2, rx, ry, pitch, canopyTint[(rib + 3) % 3]!, glass)
        } else {
          arch(k, 0, 0, z + pitch / 2, rx, ry, .062, pitch, (rib - panel) % 3 ? 0x908167 : 0x8e7259, a, b, stone)
        }
      }
    }
    for (let s = -5; s <= 5; s++) {
      const a = s * pi / 10, x = rx * sin(a), y = ry * cos(a)
      pipe(k, [x, y, -span - .119], [x, y, span + .119], .104, verdigris)
    }
  })
  for (const z of [awning, -2]) {
    k.add(casing, 0, ridge - .093, z, 10.76, .23, .226, iron, bronze)
    for (const h of [ridge - .207, ridge + .024])
      pipe(k, [-5.42, h, z + .102], [5.42, h, z + .102], .047, worn)
  }
  for (const x of [-5.14, 5.14]) {
    const end = Math.sign(x)
    k.at(x, 3.38, -.13, -pi / 2, () => {
      windowHead(k, 1.801, 1.17, 1.023, 8, end > 0 ? 0xbcbaa1 : 0x80aba5)
      k.add(casing, 0, 1.217, 0, 3.781, .198, .243, iron, bronze)
      for (const s of sides) {
        const flourish = relief(k, .09, s)
        flourish([[.61, 1.115], [1.23, .95], [1.58, .534], [1.416, .428], [1.369, .57]], G, bronze, .022)
      }
    })
  }
  for (const s of sides) {
    k.at(4 * s, 0, 1.39, 0, () => wainscot(k, 2.6))
    k.at(4 * s, 3.414, 1.667, 0, () => {
      windowHead(k, 1.112, 1.102, 2.344, 6, s > 0 ? 0xe0bc80 : 0x7faeae)
      k.add(casing, 0, -2.469, 0, 2.223, .34, .064, iron, bronze)
      for (const h of [-2.6, -2.357]) pipe(k, [-1.084, h, .048], [1.084, h, .048], .023, G)
    })
    support(k, 2.86 * s)
    support(k, 5.14 * s)
  }
  k.at(0, 3.05, 1.667, 0, () => {
    arch(k, 0, 0, 0, 2.842, 1.49, .124, .177, iron)
    arch(k, 0, 0, .036, 2.731, 1.391, .035, .068, G)
    for (const s of sides) {
      const frond = relief(k, .057, s)
      frond([[.739, 1.441], [1.798, 1.36], [2.42, .905], [2.297, .691], [2.174, .823]], worn, bronze, .047)
      frond([[1.726, 1.336], [2.312, 1.466], [2.693, 1.251], [2.47, 1.116], [2.463, 1.279]], G, bronze, .023)
    }
  })
  for (let j = 0; j <= 3; j++) {
    const x = span * (2 * j / 3 - 1)
    for (const h of [2.345, 2.951]) {
      k.cyl(x, h, -2, .361, .057, verdigris, bronze, 18)
      pipe(k, [x - .476, h, -1.84], [x + .476, h, -1.84], .075)
      for (const sign of sides) stud(k, x + sign * .398, h, -1.79, .04)
    }
    for (const y of [.506, .611]) k.cyl(x, y, -2, .358, .042, worn, bronze, 18)
  }
  for (let j = -1; j <= 1; j++)
    k.at(j * span * 2 / 3, 2.97, -1.84, 0, () => windowHead(k, 1.366, 1.366, .638, 6, 0x638795))
}

function ivyLeaf() {
  const vertices: number[] = [], indices: number[] = [], colors: number[] = []
  for (let j = 0; j <= 6; j++) {
    const t = j / 6
    const w = .02 + sin(t * pi) ** .67 * (.5 + 1.1 * (1 - t))
    for (const sign of [-1, 0, 1]) {
      const hue = .74 + .22 * t + .12 * sign
      vertices.push(sign * w, -t + .11 * w * Math.abs(sign), .25 * sin(5.57 * t) - .27 * Math.abs(sign) * w + t * .48)
      colors.push(hue, hue, hue * .85)
    }
    if (j === 0) continue
    for (let l = 0; l < 2; l++) {
      const v = 3 * j + l
      indices.push(v - 3, v, v + 1, v + 1, v - 2, v - 3)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
const leaf = ivyLeaf()
function garland(k: Kit, anchor: P, size: number, n: number) {
  const [x, y, z] = anchor
  for (let j = 0; j < n; j++) {
    const t = 2.399 * (j + x) + z, length = size * (.66 + .37 * cos(t * 1.533))
    const len = Math.ceil(length * 9)
    const vine: P[] = []
    for (let i = 0; i <= len; i++) {
      const u = i / len, a = t + 1.897 * i, w = .147 + .039 * sin(7 * u + t)
      const spot: P = [x + sin(t) * .213 + w * sin(a * .264), y - u * length, z + .183 * cos(t) + .059 * cos(a)]
      if (i % 3 === 0 || i === len) vine.push(spot)
      const scale = .84 + .19 * sin(i * 1.411 + t) - .28 * u
      k.at(...spot, a, () => {
        k.add(leaf, 0, 0, 0, .094 * scale, .228 * scale, .178 * scale, u > .75 ? 0x90ad52 : j % 2 ? 0x64823c : 0x487247, green, undefined, true)
      }, -.34 * cos(a), .49 * sin(a))
    }
    if (vine.length > 1) bend(k, vine, .009, 0x594329)
  }
}

const shade = turn([
  [.011, .164], [.076, .155], [.102, .12], [.141, .101], [.296, .064], [.351, .014],
  [.353, -.018], [.324, -.027], [.287, .026], [.155, .051], [.043, .091],
], 22)
const bulb = turn([
  [.005, -.23], [.091, -.21], [.128, -.164], [.151, -.089], [.148, -.015], [.113, .06], [.043, .097],
])
function pendant(k: Kit, top: number, drop: number, scale: number) {
  const y = top - drop
  pipe(k, [0, top, 0], [0, y, 0], .023)
  k.cyl(0, top, 0, .119, .146, iron, bronze, 13, 1.49)
  k.at(0, y, 0, 0, () => {
    k.frame.scale(new T.Vector3(scale, scale, scale))
    k.add(shade, 0, 0, 0, 1, 1, 1, verdigris, bronze)
    k.add(bulb, 0, 0, 0, 1, 1, 1, 0xffdc8b, light)
    k.cyl(0, .2, 0, .064, .14, G, bronze, 11, .71)
    k.cyl(0, -.235, 0, .069, .034, worn, bronze, 12)
    for (let j = 0; j < 3; j++) k.at(0, 0, 0, pi / 3 * j, () => {
      arch(k, 0, 0, 0, .216, .241, .016, .02, iron, pi / 2, pi * 1.5)
    })
    k.at(0, 0, 0, 0, () => {
      arch(k, 0, 0, 0, .349, .349, .018, .03, worn, 0, 2 * pi)
      arch(k, 0, 0, .148, .173, .173, .019, .019, iron, 0, 2 * pi)
    }, pi / 2)
  })
}

function spouts(k: Kit, x: number) {
  k.at(x, 0, 1.127, 0, () => {
    bend(k, [[0, .779, 0], [0, 4.07, 0], [0, 4.26, .07], [0, 4.35, .29], [0, 4.48, 1.61],
      [0, 4.55, 1.804], [0, 4.677, 1.875]], .058, oxide)
    for (const y of [1.058, 1.907, 2.03, 3.537, 4.011]) {
      k.cyl(0, y, 0, .079, .041, worn, bronze, 10)
      if (y === 1.907 || y === 3.537) pipe(k, [0, y, 0], [0, y, .527], .032, iron)
    }
  })
}

const finial = turn([
  [.04, .014], [.123, .013], [.112, .038], [.094, .062], [.073, .113],
  [.065, .275], [.134, .38], [.159, .42], [.158, .442], [.123, .44], [.124, .41], [.006, .36],
])
const vessel = turn([
  [.005, .012], [.119, .012], [.142, .038], [.158, .119], [.161, .298],
  [.134, .336], [.083, .347], [.078, .312], [.114, .293], [.11, .02],
])
function benchTools(k: Kit) {
  k.at(-4.387, .748, 1.344, -.5, () => {
    k.add(vessel, 0, 0, 0, 1, 1, 1, verdigris, bronze)
    for (const y of [.064, .264]) k.cyl(0, y, 0, .163, .018, worn, bronze, 18)
    bend(k, [[-.129, .144, 0], [-.236, .159, 0], [-.249, .312, 0], [-.15, .368, 0]], .018, worn)
    bend(k, [[-.112, .31, 0], [-.144, .522, 0], [.018, .606, 0], [.17, .536, 0], [.115, .309, 0]], .016, iron)
    k.beam([.088, .048, 0], [.441, .404, 0], .052, .052, verdigris, bronze, true)
    k.at(.431, .394, 0, 0, () => k.cyl(0, 0, 0, .039, .093, G, bronze, 14, 1.74), 0, -.81)
  })
  for (const [x, s] of [[-3.29, .83], [-3.54, .57], [4.835, .68], [3.354, .82]] as const) {
    k.add(finial, x, .748, 1.349, s, s, s, x < 0 ? 0xb67248 : 0x9a6641)
    k.cyl(x, .748 + .397 * s, 1.349, s * .129, .036, B)
    for (let i = 0; i < 8; i++) k.at(x, .748 + .409 * s, 1.349, i * 2.399, () => {
      k.add(leaf, 0, 0, 0, .064 * s, .284 * s, .157 * s, i % 2 ? 0x998b44 : 0x708453, green, undefined, true)
    }, -2.61 + .634 * cos(i * 1.64))
  }
}

const plinth = turn([
  [1.772, -.025], [1.804, .023], [1.808, .068], [1.788, .097], [1.765, .118],
  [1.765, .16], [1.725, .185], [1.699, .19], [1.628, .188], [1.618, .142],
], 56)
const flint = new T.DodecahedronGeometry(1)
function patina(k: Kit) {
  k.add(plinth, 0, 0, 1, 1, 1, 1, 0x81765e)
  for (const y of [.703, .857]) k.cyl(0, y, 1, .714, .058, y > .8 ? G : verdigris, bronze, 42, .972)
  for (let n = 0; n < 18; n++) k.at(0, 0, 1, 2 * pi * n / 18, () => {
    const web = relief(k, .663)
    web([[-.12, .718], [0, .838], [.12, .718]], worn, bronze, .02)
    stud(k, 0, .804, .682, .024)
  })
  for (const [r, y, c] of [[1.801,.068,verdigris],[1.478,.256,worn],[1.139,.429,verdigris],[.868,.652,G]] as const)
    k.cyl(0, y, 1, r, .036, c, bronze, 48, .98)
  for (let n = 0; n < 28; n++) k.at(0, 0, 1, 2 * pi * n / 28, () => {
    const c = n % 7 ? 0x528985 : 0xcf9252
    const emboss = relief(k, 1.096)
    emboss([[-.102, .394, .01], [0, .485, .049], [.102, .394, .012]], c, bronze, .044, .021)
    if (n % 7 === 0) stud(k, 0, .28, 1.48, .048)
  })
  for (const [x, z, len] of [[-1.726,-2,.71],[5.178,-2,1.21],[-4.76,1,.81],[4.751,1.78,.41]] as const)
    for (let i = 0; i < 22; i++) {
      const a = 2.39 * i, r = .22 + len * (1 - cos(21.043 * i)) * .5
      const h = .017 + .04 * sin(i * 1.647) ** 4
      k.at(x + sin(a) * r, -.019, z + cos(a) * r, a, () => {
        k.add(flint, 0, 0, 0, 1.86 * h, h, h, i % 2 ? 0x88694c : 0x605446)
      }, .34 * sin(i))
    }
}

export function winterGarden(k: Kit) {
  vault(k)
  for (const side of sides) {
    spouts(k, 5.14 * side)
    k.at(side * 3.45, 0, centre, 0, () => pendant(k, 6.384, side > 0 ? 2.466 : 2.107, 1.16))
    garland(k, [side * 4.98, 4.581, 2.746], 1.324, 5)
    garland(k, [side * 2.914, 4.453, 1.745], 1.715, 4)
    for (const x of [side * 2.86, side * 5.14])
      pipe(k, [x, 4.558, -1.738], [x, 4.558, awning], .074)
  }
  garland(k, [-1.74, 4.84, -1.5], 2.316, 6)
  garland(k, [2.53, 4.65, -1.532], 1.442, 5)
  garland(k, [.714, 4.532, 1.664], 1.137, 4)
  benchTools(k)
  patina(k)
}

export function teaRoom(k: Kit, level: number) {
  k.at(-6.812, level, 0, -pi / 2, () => {
    for (let j = -1; j <= 1; j++)
      k.at(j * 2.084, 2.038, 0, 0, () => windowHead(k, 1.022, .831, 1.033, 5, j ? 0x9cafa4 : 0xd5bd8f))
    for (const j of sides) {
      const x = 1.045 * j
      k.cyl(x, 1.532, 0, .054, 3.021, iron, bronze, 12)
      k.add(shoe, x, 0, 0, .623, 1, .623, verdigris, bronze)
    }
    pipe(k, [-3.25, 2.958, 0], [3.25, 2.958, 0], .158, verdigris)
  })
  if (!level) {
    for (const x of [-5.1, -2.06, 1.08]) k.at(x, 0, 1.56, 0, () => pendant(k, 3.068, .829, .82))
    for (const x of [-3.68, -.55, 2.86]) {
      k.at(x, 2.209, 0, -pi / 2, () => {
        arch(k, 0, 0, 0, 3.317, .72, .088, .124, iron)
        arch(k, 0, 0, .026, 3.254, .655, .026, .046, G)
        for (const sign of sides) {
          const flourish = relief(k, .059, sign)
          flourish([[3.272, .058], [3.047, .418], [2.46, .661], [1.351, .829]], verdigris, bronze, .034)
          flourish([[2.617, .585], [2.847, .794], [3.099, .702], [2.93, .542]], worn, bronze, .029)
        }
      })
    }
  }
  for (const x of [-4.82, -.894, 1.352]) k.at(x, level, -1.5, 0, () => pendant(k, 3.068, .642, .64))
}

const amberHeart = turn([[.006,-.378],[.088,-.357],[.191,-.279],[.248,-.181],[.278,-.009],
  [.261,.107],[.199,.227],[.132,.293],[.062,.346],[.005,.361]], 16)
const flutedFrame = turn([[.028, 0], [.184, .051], [.218, .089], [.238, .149], [.19, .102], [.041, .057]], 16)

export function magnoliaHeart(k: Kit) {
  k.add(amberHeart, 0, -.192, 0, 1, 1, 1, 0xffbc86, light)
  k.add(flutedFrame, 0, -.57, 0, 1, 1, 1, G, bronze)
  k.add(flutedFrame, 0, .18, 0, .64, .75, .64, worn, bronze,
    new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), pi))
  for (let j = 0; j < 6; j++) k.at(0, -.192, 0, j * pi / 3, () => {
    bend(k, [[0,-.297,.165],[.064,-.219,.241],[.085,.034,.27],[.04,.234,.193],[0,.328,.098]], .011, G)
    stud(k, .072, .146, .23, .025)
  })
  k.at(0, -.174, 0, 0, () => {
    arch(k, 0, 0, 0, .382, .382, .024, .031, G, 0, pi * 2)
  }, pi / 3)
  for (const [x,y,z] of [[-.15,.49,0],[.26,.212,-.12],[.03,.86,.19]] as const)
    k.add(latch, x, y, z, .064, .089, .064, 0xf7d7ae, light)
}

export function chalkboard(k: Kit) {
  const chalk = relief(k, .034)
  chalk([[-.165,.114],[-.152,.049],[-.09,.011],[.034,.011],[.108,.051],[.119,.114],[-.165,.114]], 0xf4eac7, stone, .009)
  chalk([[.119,.105],[.176,.118],[.177,.077],[.123,.054]], 0xf4eac7, stone, .009)
  chalk([[-.195,-.008],[0,-.019],[.184,-.005]], 0xf4eac7, stone, .008)
  for (const x of [-.071, -.021, .027]) chalk([[x,.126],[x-.017,.163],[x,.202]], 0xf4eac7, stone, .007)
  for (let j = 0; j < 3; j++) {
    const y = -.099 - j * .091
    chalk([[-.216, y],[-.125, y+.002],[.014+.039*cos(j*3.97),y-.003]], 0xddd3b7, stone, .005)
    k.add(latch, .178, y, .033, .014, .014, .009, G, bronze)
  }
}
