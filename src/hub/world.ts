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
  animate,
  paths,
  T,
  type P,
} from './kit.ts'
import { rift, spire, lamp } from './north.ts'
import { cafe, forge, garden, pavilion, pergola } from './quarters.ts'
const leaves = [0x425934, 0x587743, 0x798d44, 0x9d9b4c]
export function tree(k: Kit, x: number, y: number, z: number, size: number, tone = 0) {
  const colors =
    tone === 1
      ? [0xdf7e98, 0xfcb1be, 0xf48eae, 0xf6cacc]
      : tone === 2
        ? [0xffb241, 0xe66b39, 0xff9837]
        : leaves
  const p = (a: number, h: number, r: number): P => [
    x + size * r * sin(a),
    y + size * h,
    z + size * r * cos(a),
  ]
  k.beam([x, y, z], p(1, 0.65, 0.096), 0.082 * size, 0.078 * size, B, wood, true)
  circle(8, (a) => {
    const h = 0.62 + rand() * 0.43,
      r = (1.35 - h) * 0.64,
      q = p(a, h, r)
    k.beam(p(1, 0.44 + rand() * 0.16, 0.064), q, 0.034 * size, 0.032 * size, B, wood, true)
    for (let j = 0; j < 23; j++) {
      const w = (0.051 + 0.109 * rand()) * size
      k.ball(
        q[0] + (rand() - 0.5) * size * 0.36,
        q[1] + (rand() - 0.4) * 0.26 * size,
        q[2] + (rand() - 0.5) * size * 0.36,
        w * 1.26,
        w * 0.79,
        w * 1.19,
        pick(colors),
        green,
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
        k.cyl(
          0,
          0,
          -1.22,
          w,
          12.28 - rand() * 2,
          pick([0x8c7d72, 0x73645c, 0x776764, 0x4d4654]),
          rock,
          5,
          0.59,
        )
        k.ball(0, -2.86, 0.6, w, 4 + rand() * 2.7, 2.99, 0x514e55, rock)
        k.ball(0, 6.3, -0.04, w * 0.7, 0.76, 1.74, 0x8e8073, rock)
        k.ball(0, 6.96, 0, w * 0.67, 0.34, 1.46, pick(leaves), green)
        for (let j = 0; j < 4; j++)
          k.ball(rand(), 6.4 - j * 0.35, 1.04, 0.46, 0.61, 0.41, pick(leaves), green)
      })
    })
  })
  k.finish('headland')
  const back = new Kit()
  circle(65, (a) => {
    const r = 58 + rand() * 112
    const x = sin(a) * r,
      z = cos(a) * r,
      h = rand() ** 2 * 15 + 1
    for (let i = 0; i < 6; i++) {
      const w = rand() * 7 + 3,
        dx = x + rand() * 18,
        dz = z + rand() * 11,
        b = h * (0.56 + rand() * 0.41) - 12
      back.cyl(dx, b / 2 - 7, dz, w, b + 14, 0x544e61, rock, 5, 0.32)
      back.ball(dx, b - 1.95, dz, w * 0.57, w * 0.18, w * 0.62, 0x3e6056, green)
    }
  })
  circle(45, (a) => {
    const r = 31 + rand() * 24
    back.ball(r * sin(a), -12, r * cos(a), 1.91, rand() * 6.2, 2.7, 0x6b6270, rock)
  })
  for (let i = 0; i < 42; i++) {
    const a = i * 2.39996,
      r = 110 + 47 * sin(i * 0.19) ** 2,
      h = 17 + 19 * sin(a * 4.6) ** 4
    if (cos(a - 2.28) > 0.89) continue
    for (let j = 0; j < 6; j++) {
      const az = a + 0.052 * (j - 3),
        w = 8 + 4 * cos(j * 1.93)
      const peak = h * (0.41 + 0.54 * sin(j * 0.91 + i) ** 2)
      const x = r * sin(az),
        z = r * cos(az)
      back.ball(x, -12 + peak * 0.27, z, w * 1.31, peak * 0.69, w, 0x605c7c, rock)
      back.ball(
        x + w * 0.43,
        -12 + peak * 0.23,
        z - w * 0.15,
        w * 1.18,
        peak * 0.51,
        w * 1.43,
        0x635675,
        rock,
      )
    }
  }
  const stacks = back.finish('sea stacks')
  for (const part of stacks.children) {
    if (!(part instanceof T.Mesh) || part.userData.kind !== rock) continue
    const a = part.geometry.getAttribute('position')
    for (let j = 0; j < a.count; j++) {
      const x = a.getX(j),
        y = a.getY(j),
        z = a.getZ(j)
      const strength = Math.min(1, Math.max(0, (y + 11) * 0.22))
      a.setXYZ(
        j,
        x + 1.4 * sin(x * 0.63 + z * 0.21) * strength,
        y + strength * 2.37 * cos(x * 0.39 - z * 0.28),
        z + strength * sin(y * 0.15 + x * 0.31),
      )
    }
    part.geometry.computeVertexNormals()
  }
}
function plaza() {
  const k = landmark('plaza'),
    r = plan.plaza.basin
  k.cyl(0, -0.19, 0, r, 0.368, 0x3b6573, tiles, 96)
  for (const a of [1.74, 2.66, 3.15, 7.86, 8.37, 10.37, 10.62, 13.82])
    k.band(0, 0.027, 0, a, 0.04, 0.068, G, bronze, -pi, pi, 72)
  circle(24, (a, i) =>
    k.at(0, 0, 0, a, () => {
      for (const s of [-1, 1]) k.beam([0, 0.044, 3.14], [s * 0.28, 0.044, 2.7], 0.043, 0.035, G, bronze)
      if (i % 3 === 0) k.ball(0, 0.053, 2.66, 0.15, 0.034, 0.09, A, light)
    }),
  )
  circle(4, (t, i) => {
    const a = t + 0.38,
      b = t + 1.19
    k.band(0, 0.09, 0, r + 0.78, 0.2, 1.64, C, 0, a, b, 17)
    k.band(0, 0.26, 0, r + 1.12, 0.31, 0.87, W, wood, a, b, 17)
    for (let j = 0; j < 5; j++)
      k.band(0, 0.49, 0, r + 0.56 + 0.19 * j, 0.16, 0.175, j % 2 ? B : W, wood, a, b, 17)
    k.band(0, 0.26, 0, r + 0.637, 0.066, 0.061, L, light, a, b, 17)
    for (const u of [a, b])
      k.at(0, 0, 0, u, () => {
        k.box(0, 0.38, r + 0.82, 1.69, 0.81, 1.82, C)
        k.box(0, 0.85, r + 0.82, 1.82, 0.18, 1.95, I)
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
        if (u === a) tree(k, 0, 1, r + 0.86, 2.21 + rand(), (i % 2) + 1)
        k.path(0, 0, r + 0.82, 1.77, 1.96, 0, 1.32)
      })
    k.at(0, 0, 0, t + pi / 4, () => {
      for (let j = 0; j < 5; j++)
        k.box(0.23 * (j % 2), 0.088, 3.74 + j * 0.984, 1.25, 0.17, 0.817, pick([I, C, 0xad9a86]))
    })
    k.at(0, 0, 0, t + 0.37, () => lamp(k, 0, 0, 11.73, true))
  })
  k.balustrade(13.94, 0, -0.51, 0.43, 12)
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
  ] as const)
    tree(k, x, 0, z, 3.31 + rand() * 2.1, rand() < 0.57 ? 0 : 1)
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
    k.box(x, 0.21, z, 2.71, 0.44, 1.16, C)
    k.box(x, 0.43, z, 2.82, 0.11, 1.26, I)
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
    for (const p of [a, b]) k.cyl(p[0], p[1] / 2, p[2], 0.064, p[1] + 0.33, B, wood, 8)
    for (let j = 0; j < 12; j++) {
      const p = pt(j / 12)
      k.beam(p, pt((j + 1) / 12), 0.035, 0.035, D)
      if (j) lamp(k, p[0], p[1] - 0.8, p[2])
    }
  }
  for (const x of [-12, 12]) {
    k.box(x, 1.37, -4, 0.87, 1.52, 0.12, 0x1a4a5b, bronze)
    for (const s of [-1, 1]) {
      k.box(x + s * 0.42, 1.37, -3.91, 0.035, 1.53, 0.03, A, light)
      k.beam([x, 1.88, -3.89], [x + s * 0.29, 1.34, -3.89], 0.036, 0.036, A, light)
      k.beam([x, 0.85, -3.89], [x + s * 0.29, 1.34, -3.89], 0.036, 0.036, A, light)
    }
    k.mod('Urn', x + 1, 0, -4, 0.84, 0.75, 0x324b56)
    tree(k, x + 1, 0.75, -4, 1.12)
  }
  k.finish('streets')
  for (let i = 0; i < 8; i++) {
    const a = 0.39 + (i * pi) / 4
    animate(
      k,
      [0, 0, 0],
      (b) => {
        const cloth = pick([0x95454b, 0x354766, 0x6e988a, 0x806581])
        b.cyl(0, 0.72, 0, 0.302, 0.67, cloth, 0, 12, 0.55)
        b.cyl(0, 1.16, 0, 0.16, 0.29, cloth, 0, 12, 1.37)
        b.cyl(0, 1.035, 0, 0.185, 0.093, B, wood, 12)
        b.cyl(0, 0.41, 0, 0.312, 0.042, G, bronze, 12)
        b.cyl(0, 1.319, 0, 0.21, 0.076, I, 0, 12, 0.52)
        b.cyl(0, 1.37, 0, 0.087, 0.115, 0xd99869, 0, 9)
        for (const s of [-1, 1]) {
          b.beam([s * 0.172, 1.259, 0], [s * 0.291, 0.97, 0.05], 0.16, 0.16, cloth, 0, true)
          b.beam([s * 0.291, 0.986, 0.05], [s * 0.233, 0.804, 0.13], 0.115, 0.11, I, 0, true)
          b.ball(s * 0.233, 0.79, 0.13, 0.062, 0.065, 0.055, 0xd99869)
          b.ball(s * 0.055, 1.479, 0.149, 0.019, 0.013, 0.016, B)
          b.ball(s * 0.117, 1.459, -0.076, 0.076, 0.148, 0.113, B)
          b.ball(s * 0.113, 0.058, 0.027, 0.099, 0.078, 0.143, B)
        }
        b.ball(0, 1.48, 0, 0.158, 0.194, 0.173, 0xd99869)
        b.ball(0, 1.58, -0.04, 0.19, 0.166, 0.2, B)
        for (const s of [-1, 1]) {
          b.cyl(s * 0.11, 0.27, 0, 0.086, 0.58, D, 0, 7)
          b.beam([s * 0.18, 1.23, 0], [s * 0.27, 0.72, 0.09], 0.146, 0.14, cloth, 0, true)
        }
      },
      (g, t) => {
        const f = a + 0.065 * sin(t * 0.61 + i)
        g.position.set(11.92 * sin(f), 0.024 * Math.abs(sin(t * 3)), 11.92 * cos(f))
        g.rotation.y = pi / 2 + f + (cos(t * 0.27 + i) < 0 ? pi : 0)
      },
    )
  }
}
export function buildWorld() {
  coast()
  plaza()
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
export function ground(x: number, y: number, z: number) {
  let h = islands.some(([u = 0, v = 0, r = 0]) => Math.hypot(x - u, z - v) < r - 0.32) ? 0 : -Infinity
  if (Math.abs(x) < 4 && z < -12.4) h = -Infinity
  for (const a of paths) {
    p.set(x, y, z).applyMatrix4(a.inv)
    if (Math.abs(p.x) > a.w / 2 || Math.abs(p.z) > a.d / 2) continue
    if (a.block) {
      if (p.y > -0.22 && p.y < a.block - 0.05) return null
      continue
    }
    const f = y - p.y - (p.z * a.rise) / a.d
    if (f < y + 0.42) h = Math.max(h, f)
  }
  return !Number.isFinite(h) || h < y - 0.72 ? null : h
}
