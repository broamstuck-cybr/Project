import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { sites, socketPosition, type Site } from './landmarkLayout.ts'
import plan from '../data/hub_layout.json' with { type: 'json' }
export { T, plan }
export type P = [number, number, number]
export const pi = Math.PI,
  tau = pi * 2,
  sin = Math.sin,
  cos = Math.cos
export const C = 0xd8c4a0,
  W = 0x865332,
  B = 0x57372c,
  G = 0xd8a15a,
  D = 0x635460,
  I = 0xf6dfb4,
  A = 0x43ebff,
  L = 0xffbb60
export const v = (p: P) => new T.Vector3(...p)
let seed = 173
export const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
export const pick = (arr: number[]) => arr[Math.floor(rand() * arr.length)]!
export const circle = (n: number, f: (a: number, i: number) => void, start = 0, end = tau) => {
  for (let i = 0; i < n; i++) f(start + ((end - start) * i) / n, i)
}
export const stone = 0,
  bronze = 1,
  wood = 2,
  light = 3,
  glass = 4,
  green = 5,
  tiles = 6,
  rock = 7
const cube = new T.BoxGeometry(),
  chamferBeam = new RoundedBoxGeometry(1, 1, 1, 1, 0.16),
  round = new T.SphereGeometry(1, 12, 8),
  up = new T.Vector3(0, 1, 0)
const bevelCache = new Map<string, T.BufferGeometry>()
function beveledBox(w: number, h: number, d: number) {
  const minSide = Math.min(w, h, d)
  const r = Math.min(0.036, minSide * 0.22)
  const key = `${w.toFixed(3)}/${h.toFixed(3)}/${d.toFixed(3)}/${r.toFixed(3)}`
  let g = bevelCache.get(key)
  if (!g) {
    g = new RoundedBoxGeometry(w, h, d, 1, r)
    bevelCache.set(key, g)
  }
  return g
}
// A plush, normal-transferred foliage cluster (Genshin / Zelda sphere-normal dome)
// keeping flat/non-indexed attributes for the light baker.
function makeCrown() {
  const p: number[] = [],
    normals: number[] = [],
    rgb: number[] = []
  function vertex(v: T.Vector3, shade: number, faceN?: T.Vector3) {
    const domeN = v.clone().normalize()
    const blended = faceN ? faceN.clone().lerp(domeN, 0.78).normalize() : domeN
    p.push(...v.toArray())
    normals.push(...blended.toArray())
    rgb.push(shade, shade, shade)
  }
  const core = new T.IcosahedronGeometry(0.75, 1)
  const src = core.getAttribute('position')
  for (let j = 0; j < src.count; j++) {
    const pt = new T.Vector3().fromBufferAttribute(src, j)
    vertex(pt.multiplyScalar(0.95 + 0.09 * sin(pt.x * 11 + pt.z * 7)), 0.72 + pt.y * 0.2)
  }
  for (let i = 0; i < 24; i++) {
    const a = i * 2.399963,
      h = (i + 0.5) / 12 - 1,
      r = Math.sqrt(1 - h * h)
    const n = new T.Vector3(r * cos(a), h, r * sin(a))
    const s = new T.Vector3(-sin(a), 0, cos(a))
    const t = new T.Vector3().crossVectors(n, s)
    const base = n.clone().multiplyScalar(0.56).addScaledVector(t, 0.08)
    const mid = n.clone().multiplyScalar(0.84).addScaledVector(t, -0.05)
    const tip = n.clone().multiplyScalar(0.96 + 0.08 * sin(7 * i)).addScaledVector(t, -0.18)
    const left = n.clone().multiplyScalar(0.78).addScaledVector(s, 0.24)
    const right = n.clone().multiplyScalar(0.76).addScaledVector(s, -0.22)
    vertex(base, 0.58, n); vertex(left, 0.94, n); vertex(mid, 1.0, n)
    vertex(base, 0.58, n); vertex(mid, 1.0, n); vertex(right, 0.88, n)
    vertex(left, 0.94, n); vertex(tip, 1.06, n); vertex(mid, 1.0, n)
    vertex(mid, 1.0, n); vertex(tip, 1.06, n); vertex(right, 0.88, n)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  g.setAttribute('uv1', new T.Float32BufferAttribute(new Float32Array((p.length / 3) * 2).fill(-1), 2))
  return g
}
const foliageGeometry = makeCrown()
const cylinders = new Map<string, T.BufferGeometry>()
export const modules = new Map<string, T.BufferGeometry>()
// Read only static geometry. The kit is also a stand-alone, textured glTF for other engines.
export function readKit(bytes: ArrayBuffer) {
  const len = new DataView(bytes).getUint32(12, true)
  const glb = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, len)))
  for (const m of glb.meshes) {
    const g = new T.BufferGeometry(),
      p = m.primitives[0]
    for (const [k, i] of Object.entries({
      position: p.attributes.POSITION,
      normal: p.attributes.NORMAL,
      uv: p.attributes.TEXCOORD_0,
      uv1: p.attributes.TEXCOORD_1,
      index: p.indices,
    })) {
      const a = glb.accessors[i as number],
        b = glb.bufferViews[a.bufferView],
        stride = k === 'index' ? 1 : k.startsWith('uv') ? 2 : 3
      const Type =
        a.componentType === 5126 ? Float32Array : a.componentType === 5123 ? Uint16Array : Uint32Array
      const attr = new T.BufferAttribute(
        new Type(bytes, 28 + len + (b.byteOffset || 0) + (a.byteOffset || 0), a.count * stride),
        stride,
      )
      if (k === 'index') g.setIndex(attr)
      else g.setAttribute(k, attr)
    }
    modules.set(m.name, g)
  }
}
export type Region = { inv: T.Matrix4; w: number; d: number; rise: number; block: number }
export const paths: Region[] = []
export const regions: string[] = []
export const lights: P[] = []
export const scene = new T.Scene()
export const ticks: ((t: number) => void)[] = []
export const atlas = 512
let charts = 0
const matrix = new T.Matrix4(),
  normal = new T.Matrix3(),
  vec = new T.Vector3(),
  col = new T.Color()
export class Kit {
  site?: Site
  frame = new T.Matrix4()
  foliage: { m: T.Matrix4; c: number; previewColor?: number }[] = []
  bins = new Map<number, { pos: number[]; norm: number[]; rgb: number[]; uv: number[]; ix: number[] }>()
  at(x: number, y: number, z: number, yaw: number, f: () => void, pitch = 0, roll = 0) {
    const old = this.frame
    this.frame = old
      .clone()
      .multiply(
        new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch, yaw, roll, 'YXZ')).setPosition(x, y, z),
      )
    f()
    this.frame = old
  }
  point(x: number, y: number, z: number): P {
    return new T.Vector3(x, y, z).applyMatrix4(this.frame).toArray()
  }
  path(x: number, y: number, z: number, w: number, d: number, rise = 0, block = 0) {
    paths.push({
      inv: this.frame
        .clone()
        .multiply(new T.Matrix4().makeTranslation(x, y, z))
        .invert(),
      w,
      d,
      rise,
      block,
    })
  }
  add(
    g: T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: number,
    k = 0,
    q?: T.Quaternion,
    useTint = false,
  ) {
    let b = this.bins.get(k)
    if (!b) {
      b = { pos: [], norm: [], rgb: [], uv: [], ix: [] }
      this.bins.set(k, b)
    }
    matrix.makeScale(w, h, d)
    if (q) matrix.premultiply(new T.Matrix4().makeRotationFromQuaternion(q))
    matrix.setPosition(x, y, z).premultiply(this.frame)
    normal.getNormalMatrix(matrix)
    col.setHex(c)
    const offset = b.pos.length / 3,
      p = g.getAttribute('position'),
      n = g.getAttribute('normal'),
      uv = g.getAttribute('uv'),
      tint = useTint ? g.getAttribute('color') : undefined
    const chart =
      g === cube &&
      (k === stone || k === tiles || k === wood) &&
      Math.max(w, d, h) > 1.8 &&
      charts + 6 <= (atlas * atlas) / 64
        ? charts
        : -1
    if (chart >= 0) charts += 6
    for (let i = 0; i < p.count; i++) {
      vec.fromBufferAttribute(p, i).applyMatrix4(matrix)
      b.pos.push(vec.x, vec.y, vec.z)
      vec.fromBufferAttribute(n, i).applyNormalMatrix(normal)
      b.norm.push(vec.x, vec.y, vec.z)
      const f = 1 - 0.13 * Math.max(0, -vec.y)
      b.rgb.push(col.r * f * (tint?.getX(i) ?? 1), col.g * f * (tint?.getY(i) ?? 1), col.b * f * (tint?.getZ(i) ?? 1))
      if (chart >= 0) {
        const cell = chart + Math.floor(i / 4)
        b.uv.push(
          ((cell % 64) * 8 + 1 + uv.getX(i) * 6) / atlas,
          (Math.floor(cell / 64) * 8 + 1 + uv.getY(i) * 6) / atlas,
        )
      } else b.uv.push(-1, -1)
    }
    if (g.index) for (const j of g.index.array) b.ix.push(j + offset)
    else for (let i = 0; i < p.count; i++) b.ix.push(i + offset)
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, c = C, k = 0) {
    // Preserve exact 24-vertex cube for static baked lightmap atlas consumers (> 1.8m).
    const bakedChart = (k === stone || k === tiles || k === wood) && Math.max(w, h, d) > 1.8
    if (bakedChart || k === light || k === glass || Math.min(w, h, d) < 0.03) {
      this.add(cube, x, y, z, w, h, d, c, k)
    } else {
      this.add(beveledBox(w, h, d), x, y, z, 1, 1, 1, c, k)
    }
  }
  mod(name: string, x: number, y: number, z: number, w: number, h: number, c: number, k = 0, lod = 0) {
    this.add(modules.get(name + '_LOD' + lod)!, x, y, z, w, h, w, c, k)
  }
  ball(x: number, y: number, z: number, w: number, h: number, d: number, c: number, k = 0, previewColor?: number) {
    if (k === green) {
      const m = new T.Matrix4()
        .makeScale(w, h, d)
        .multiply(new T.Matrix4().makeRotationY(x * 37 + z * 19))
        .setPosition(x, y, z)
        .premultiply(this.frame)
      this.foliage.push({ m, c, previewColor })
      return
    }
    this.add(round, x, y, z, w, h, d, c, k)
  }
  cyl(x: number, y: number, z: number, r: number, h: number, c = C, k = 0, n = 24, top = 1) {
    const key = n + '_' + top
    if (!cylinders.has(key)) cylinders.set(key, new T.CylinderGeometry(top, 1, 1, n))
    this.add(cylinders.get(key)!, x, y, z, r, h, r, c, k)
  }
  beam(a: P, b: P, w: number, d: number, c: number, k = wood, tube = false) {
    const t = v(b).sub(v(a)),
      m = v(a).lerp(v(b), 0.5),
      length = t.length()
    if (!length) return
    const bakedChart = !tube && (k === stone || k === tiles || k === wood) && Math.max(w, length, d) > 1.8
    this.add(
      tube ? pole : bakedChart || Math.min(w, length, d) < 0.025 ? cube : chamferBeam,
      m.x,
      m.y,
      m.z,
      w,
      length,
      d,
      c,
      k,
      new T.Quaternion().setFromUnitVectors(up, t.normalize()),
    )
  }
  band(
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    d: number,
    c: number,
    k = 0,
    a = -pi,
    b = pi,
    n = 48,
  ) {
    const step = (b - a) / n
    for (let i = 0; i < n; i++) {
      const t = a + step * (i + 0.5)
      this.at(x, y, z, t, () => this.box(0, 0, r, 2 * Math.tan(step / 2) * (r + d * 0.46), h, d, c, k))
    }
  }
  arch(
    x: number,
    y: number,
    z: number,
    r: number,
    thick: number,
    depth: number,
    c = C,
    k = 0,
    a = -pi / 2,
    b = pi / 2,
    n = 24,
  ) {
    this.at(x, y, z, 0, () => this.band(0, 0, 0, r, depth, thick, c, k, a, b, n), -pi / 2)
  }
  column(x: number, y: number, z: number, h: number, w: number) {
    this.box(x, y + 0.08, z, w * 1.42, 0.16, w * 1.42, C)
    this.mod('Foot', x, y + 0.15, z, w * 1.36, 0.32, I, 0, 1)
    this.mod('Shaft', x, y + 0.46, z, w, h - 0.86, C)
    this.cyl(x, y + h - 0.4, z, w * 0.52, 0.09, G, bronze, 18)
    this.cyl(x, y + h - 0.27, z, w * 0.49, 0.22, I, 0, 18, 1.28)
    this.box(x, y + h - 0.09, z, w * 1.4, 0.18, w * 1.4, C)
  }
  rail(a: P, b: P, timber = false) {
    const len = v(a).distanceTo(v(b)),
      n = Math.ceil(len / (timber ? 0.48 : 0.47)),
      k = timber ? wood : 0
    this.beam([a[0], a[1] + 0.12, a[2]], [b[0], b[1] + 0.12, b[2]], 0.16, 0.15, timber ? W : C, k)
    this.beam([a[0], a[1] + 0.98, a[2]], [b[0], b[1] + 0.98, b[2]], timber ? 0.13 : 0.17, timber ? 0.13 : 0.16, timber ? W : C, k, timber)
    for (let i = 0; i < n; i++) {
      const { x, y, z } = v(a).lerp(v(b), i / n)
      if (i % 7 === 0) {
        this.box(x, y + 0.53, z, 0.24, 1.06, 0.24, timber ? B : C, k)
        if (timber) this.ball(x, y + 1.09, z, 0.095, 0.08, 0.095, G, bronze)
      } else if (timber) {
        this.cyl(x, y + 0.53, z, 0.042, 0.91, W, k, 10)
      } else {
        this.mod('Baluster', x, y + 0.2, z, 0.24, 0.72, I, 0, 1)
      }
    }
  }
  balustrade(r: number, h: number, a = -pi, b = pi, n = 32, timber = false) {
    const p = (t: number): P => [r * sin(t), h, r * cos(t)]
    circle(n, (t) => this.rail(p(t), p(t + (b - a) / n), timber), a, b)
  }
  // Origin is the low landing. Local -Z is uphill.
  stairs(w: number, run: number, rise: number, timber = false) {
    const n = Math.ceil(rise / 0.18),
      k = timber ? wood : 0
    for (let i = 0; i < n; i++) {
      const h = (rise * (i + 1)) / n,
        z = (-run * (i + 0.5)) / n
      this.box(0, h - 0.12, z, w, 0.24, run / n + 0.015, timber ? W : C, k)
      this.box(0, h - 0.038, z + (run / n) * 0.49, w, 0.062, 0.072, timber ? B : I, k)
    }
    for (const s of [-1, 1]) {
      const x = s * (w / 2 + 0.12)
      for (const offset of [-0.18, 0.12])
        this.beam([x, offset, 0], [x, rise + offset, -run], 0.27, 0.33, timber ? B : C, k)
      if (w < 6) this.rail([x, 0.13, 0], [x, rise + 0.13, -run], timber)
      else for (const t of [0, 0.5, 1]) this.box(x, t * rise + 0.17, -t * run, 0.41, 0.78, 0.41, I)
    }
  }
  finish(name: string, target: T.Object3D = scene) {
    const out = new T.Group()
    out.name = name
    if (this.foliage.length) {
      // Disjoint sectors keep the far side of the island out of the main and reflected frusta.
      const buckets = new Map<number, typeof this.foliage>()
      for (const leaf of this.foliage) {
        const e = leaf.m.elements
        const sector = name === 'plaza' ? Math.floor(4 + (4 * Math.atan2(e[12], e[14])) / pi) : 0
        if (!buckets.has(sector)) buckets.set(sector, [])
        buckets.get(sector)!.push(leaf)
      }
      for (const group of buckets.values()) {
        const leaves = new T.InstancedMesh(foliageGeometry, materials[green]!, group.length)
        group.forEach(({ m, c }, i) => {
          leaves.setMatrixAt(i, m)
          leaves.setColorAt(i, col.setHex(c))
        })
        if (group.some(({previewColor}) => previewColor !== undefined)) {
          leaves.userData.previewColors = group.map(({previewColor}) => previewColor)
        }
        leaves.name = name + ' foliage'
        leaves.castShadow = leaves.receiveShadow = true
        leaves.userData.kind = green
        out.add(leaves)
      }
      this.foliage = []
    }
    for (const [k, b] of this.bins) {
      const g = new T.BufferGeometry()
      for (const [id, a] of Object.entries({ position: b.pos, normal: b.norm, color: b.rgb, uv1: b.uv }))
        g.setAttribute(id, new T.Float32BufferAttribute(a, id === 'uv1' ? 2 : 3))
      g.setIndex(b.ix)
      const obj = new T.Mesh(g, materials[k]!)
      obj.userData.kind = k
      obj.name = name + ' ' + k
      obj.castShadow = k !== light && k !== glass
      obj.receiveShadow = true
      out.add(obj)
    }
    this.bins.clear()
    target.add(out)
    return out
  }
}
const pole = new T.CylinderGeometry(0.5, 0.5, 1, 12)
export const materials = Array.from(
  { length: 8 },
  (_, k) =>
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: [0.78, 0.32, 0.59, 0.4, 0.14, 0.83, 0.68, 0.92][k]!,
      metalness: k === bronze ? 0.74 : 0,
      ...(k === green ? { side: T.DoubleSide } : {}),
      ...(k === glass ? { transparent: true, opacity: 0.58, side: T.DoubleSide, depthWrite: false } : {}),
    }),
)
export function animate(base: Kit, p: P | string, draw: (b: Kit) => void, update: (g: T.Group, t: number) => void) {
  const b = new Kit()
  draw(b)
  const g = b.finish('kinetic')
  const anchor = typeof p === 'string' ? socketPosition(base.site!, p) : base.point(...p)
  g.position.fromArray(anchor)
  g.quaternion.setFromRotationMatrix(base.frame)
  ticks.push((t) => {
    if (typeof p === 'string') g.position.fromArray(anchor)
    update(g, t)
  })
  return g
}
export function landmark(name: keyof typeof plan) {
  const site = plan[name] as { x: number; z: number; yaw?: number }
  const k = new Kit()
  k.frame.makeRotationY(site.yaw || 0).setPosition(site.x, 0, site.z)
  const id = sites.find(id => id === name)
  if (id) {
    k.site = id
    // One local-space contract for both ground() and Rapier. The model only changes the art.
    for (const row of plan[id].colliders) {
      const [x, y, z, yaw, w, d, rise, block] = row as [number, number, number, number, number, number, number, number]
      k.at(x, y, z, yaw, () => k.path(0, 0, 0, w, d, rise, block))
    }
    for (const socket of Object.keys(plan[id].sockets))
      if (socket.startsWith('Lantern')) lights.push(socketPosition(id, socket))
  }
  regions.push(name)
  return k
}
