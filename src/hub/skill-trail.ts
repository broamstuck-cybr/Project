import * as T from 'three'

// WHY: All clips use one 0.5 s gameplay clock, even when the source drawings have different lengths.
export const strikes = [
  { start: 0, end: .68, stop: 0 },
  { start: 13 / 45, end: 22 / 45, stop: .045 },
  { start: 11 / 48, end: 24 / 48, stop: .05 },
  { start: 16 / 54, end: 32 / 54, stop: .04 },
  { start: 21 / 70, end: 38 / 70, stop: .065 },
] as const

const capacity = 24, subdivisions = 4
const pairs = (capacity - 1) * subdivisions + 1
const ribbon = () => new T.ShaderMaterial({
  transparent: true, side: T.DoubleSide, forceSinglePass: true, depthWrite: false,
  vertexShader: `
    varying vec2 stroke;
    void main() {
      stroke = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
    }`,
  fragmentShader: `
    varying vec2 stroke;
    void main() {
      float time = stroke.x, r = stroke.y;
      float edge = max(.012, fwidth(r));
      float seam = 1. - smoothstep(.013, .018 + edge, abs(r - .927));
      float core = smoothstep(.17, .90, r);
      vec3 sapphire = mix(vec3(.012,.035,.44), vec3(.045,.52,1.82), core*core);
      vec3 glow = sapphire + vec3(.41,1.,1.33)*pow(r,15.);
      vec3 color = mix(glow, vec3(2.8,1.42,.23), seam);
      float alpha = smoothstep(0.,.72,time) * smoothstep(.0,.53,r);
      gl_FragColor = vec4(color, alpha * (.32 + .45*core + .23*seam));
    }`,
})

export class SkillTrail {
  private readonly positions = new T.BufferAttribute(new Float32Array(pairs * 6), 3).setUsage(T.DynamicDrawUsage)
  private readonly uv = new T.BufferAttribute(new Float32Array(pairs * 4), 2).setUsage(T.DynamicDrawUsage)
  private readonly samples = Array.from({ length: capacity }, () => ({
    hilt: new T.Vector3(), tip: new T.Vector3(), time: 0,
  }))
  private readonly hilt = new T.Vector3()
  private readonly tip = new T.Vector3()
  private count = 0
  readonly mesh = new T.Mesh(new T.BufferGeometry(), ribbon())

  constructor() {
    const indices: number[] = []
    for (let i = 0; i < (pairs - 1) * 2; i += 2) indices.push(i, i+1, i+2, i+2, i+1, i+3)
    this.mesh.geometry.setIndex(indices).setAttribute('position', this.positions).setAttribute('uv', this.uv)
    this.mesh.name = 'Sapphire · grip trail'
    this.mesh.frustumCulled = this.mesh.visible = false
    this.mesh.renderOrder = 5
  }

  clear() {
    this.mesh.visible = false
    this.count = 0
  }

  sample(item: T.Group, name: string, time: number, active: boolean) {
    if (!active) this.clear()
    const last = this.samples[this.count - 1]
    if (last && time - last.time < 1e-7) this.count--
    // WHY: Keep the last pre-contact pose to start a continuous strip even at low frame rates.
    while (this.count === capacity || (this.count > 1 && this.samples[1]!.time < time - .105)) {
      this.samples.push(this.samples.shift()!)
      this.count--
    }
    const next = this.samples[this.count++]!
    next.time = time
    item.updateWorldMatrix(true, false)
    next.hilt.set(0,.11,0).applyMatrix4(item.matrixWorld)
    if (item.name === 'Astrolabe' || name === 'Roxie') next.tip.set(0,1.16,0)
    else if (name === 'Yuna') next.tip.set(.108,.84,0)
    else if (name === 'Mira' || name === 'Orla') next.tip.set(0,.644,-.132)
    else next.tip.set(.022,1.03,0)
    next.tip.applyMatrix4(item.matrixWorld)
    if (!active || this.count < 2) return
    const start = this.samples[0]!.time
    let v = 0
    for (let i = 1; i < this.count; i++) {
      const a = this.samples[Math.max(0, i-2)]!, b = this.samples[i-1]!
      const c = this.samples[i]!, d = this.samples[Math.min(this.count-1, i+1)]!
      for (let j = i === 1 ? 0 : 1; j <= subdivisions; j++) {
        const t = j / subdivisions
        const u = (T.MathUtils.lerp(b.time, c.time, t) - start) / (time - start)
        const tip = cubic(this.tip, a.tip, b.tip, c.tip, d.tip, t)
        const edge = cubic(this.hilt, a.hilt, b.hilt, c.hilt, d.hilt, t).lerp(tip, .88 * (1 - Math.sqrt(u)))
        this.positions.setXYZ(v, edge.x, edge.y, edge.z).setXYZ(v+1, tip.x, tip.y, tip.z)
        this.uv.setXY(v, u, 0).setXY(v+1, u, 1)
        v += 2
      }
    }
    this.positions.needsUpdate = this.uv.needsUpdate = true
    this.mesh.geometry.setDrawRange(0, (v-2) * 3)
    this.mesh.visible = true
  }
}

function cubic(out: T.Vector3, a: T.Vector3, b: T.Vector3, c: T.Vector3, d: T.Vector3, t: number) {
  const t2 = t*t, t3 = t2*t
  return out.copy(b).multiplyScalar(1 - 2.5*t2 + 1.5*t3)
    .addScaledVector(a, t2 - .5*(t + t3))
    .addScaledVector(c, .5*t + 2*t2 - 1.5*t3)
    .addScaledVector(d, .5*(t3 - t2))
}
