// Render-only signature accent for Archer's R. World-metre geometry, no textures.
import * as T from 'three'
export const frostEcho = 0.18
export const frostTail = 0.19
const segments = 7
const facets = 8

// All timing comes from the caller's action clock; no independently running timers.
export function frostArc(out: T.Vector3, from: T.Vector3, to: T.Vector3, t: number, arch: number) {
  out.lerpVectors(from, to, t)
  out.y += 4 * arch * t * (1 - t)
  return out
}
export function frostWindow(age: number, flight: number) {
  if (!Number.isFinite(age) || age < 0 || !Number.isFinite(flight) || flight <= 0 || age >= flight + frostTail)
    return null
  const head = Math.min(1, age / flight)
  const tail = Math.min(1, Math.max(0, (age - frostTail) / flight))
  const fade = age > flight ? 1 - (age - flight) / frostTail : 1
  return { head, tail, opacity: fade * fade * Math.min(age / 0.04, 1) }
}

export class ArcherFrost {
  readonly root = new T.Group()
  readonly embers: T.InstancedMesh
  readonly ribbons: T.Mesh<T.BufferGeometry, T.ShaderMaterial>
  private readonly position: T.BufferAttribute
  private readonly opacity: T.BufferAttribute
  private count = 0
  private readonly direction = new T.Vector3()
  private readonly x = new T.Vector3()
  private readonly y = new T.Vector3()
  private readonly point = new T.Vector3()
  private readonly scratch = new T.Object3D()
  private readonly tint = new T.Color()
  private disposed = false

  constructor(capacity = 7) {
    this.root.name = 'Archer · celestial frost release'
    this.position = new T.BufferAttribute(new Float32Array(capacity * segments * 12 * 3), 3)
      .setUsage(T.DynamicDrawUsage)
    this.opacity = new T.BufferAttribute(new Float32Array(capacity * segments * 12), 1)
      .setUsage(T.DynamicDrawUsage)
    const geometry = new T.BufferGeometry().setAttribute('position', this.position).setAttribute('strength', this.opacity)
    const trail = new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true,
      blending: T.AdditiveBlending, toneMapped: false,
      vertexShader: [
        'attribute float strength; varying float vStrength;',
        'void main(){ vStrength=strength; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      ].join('\n'),
      fragmentShader: [
        'varying float vStrength;',
        'void main(){ gl_FragColor=vec4(.23,.94,1.26,vStrength); }',
      ].join('\n'),
    })
    this.ribbons = new T.Mesh(geometry, trail)
    this.ribbons.name = 'Cross-section frost wakes'
    this.ribbons.frustumCulled = false
    this.embers = new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial(), facets)
    this.embers.name = 'Cyan frost facets and gold nock pins'
    this.embers.frustumCulled = false
    this.embers.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.root.add(this.embers, this.ribbons)
    this.clear()
  }
  begin() {
    this.count = 0
    this.embers.visible = false
  }

  // Eight tiny flecks follow the already launched shaft. They drift from
  // the captured nock; there is no screen flash, extra light or camera distortion.
  nock(center: T.Vector3, direction: T.Vector3, age: number) {
    if (this.disposed || age < 0.019 || age >= frostEcho) return
    const spread = T.MathUtils.smoothstep(age, 0.019, frostEcho)
    const strength = T.MathUtils.smoothstep(age, 0.019, 0.044) * (1 - spread)
    if (strength < 0.012) return
    this.axes(direction)
    const radius = 0.052 + 0.19 * spread
    for (let i = 0; i < facets; i++) {
      const phase = i * Math.PI / 4 + 1.4 + 0.36 * spread
      const s = this.scratch
      s.position.copy(center).addScaledVector(this.x, Math.cos(phase) * radius)
        .addScaledVector(this.y, Math.sin(phase) * radius)
        .addScaledVector(this.direction, spread * (0.08 + (i % 3) * 0.03))
      s.rotation.set(0.4 * i + spread, phase, i * 0.82 - spread * 0.6)
      s.scale.set(0.014, 0.036, 0.013).multiplyScalar(strength * (i % 4 === 0 ? 0.76 : 1))
      s.updateMatrix()
      this.embers.setMatrixAt(i, s.matrix)
      this.tint.set(i % 4 === 0 ? 0xf3c47c : 0x65deef).multiplyScalar(0.81 + 0.43 * strength)
      this.embers.setColorAt(i, this.tint)
    }
    this.embers.instanceMatrix.needsUpdate = true
    this.embers.instanceColor!.needsUpdate = true
    this.embers.visible = true
  }
  private axes(direction: T.Vector3) {
    this.direction.copy(direction)
    if (this.direction.lengthSq() < 1e-8) this.direction.set(0, 0, 1)
    this.direction.normalize()
    this.x.set(this.direction.z, 0, -this.direction.x)
    if (this.x.lengthSq() < 1e-8) this.x.set(1, 0, 0)
    this.x.normalize()
    this.y.crossVectors(this.direction, this.x).normalize()
  }
  private v(point: T.Vector3, axis: T.Vector3, width: number, opacity: number) {
    this.position.setXYZ(this.count, point.x + axis.x * width, point.y + axis.y * width, point.z + axis.z * width)
    this.opacity.setX(this.count++, opacity)
  }
  trail(from: T.Vector3, to: T.Vector3, arch: number, age: number, flight: number) {
    const window = frostWindow(age, flight)
    if (this.disposed || !window || window.head <= window.tail || window.opacity <= 0 ||
        this.count + segments * 12 > this.position.count) return
    this.axes(this.direction.subVectors(to, from))
    // Two narrow intersecting ribbons instead of camera-facing quads. On a
    // quartering orbit there is always a thin edge, never a thick opaque cone.
    for (let i = 0; i < segments; i++) {
      const a = i / segments, b = (i + 1) / segments
      const at = window.tail + (window.head - window.tail) * a
      const bt = window.tail + (window.head - window.tail) * b
      const wa = 0.026 * a, wb = 0.026 * b
      const alpha = window.opacity * 0.56
      for (let plane = 0; plane < 2; plane++) {
        const axis = plane ? this.y : this.x
        frostArc(this.point, from, to, at, arch)
        this.v(this.point, axis, -wa, alpha * a * a)
        this.v(this.point, axis, wa, alpha * a * a)
        frostArc(this.point, from, to, bt, arch)
        this.v(this.point, axis, -wb, alpha * b * b)
        this.v(this.point, axis, -wb, alpha * b * b)
        frostArc(this.point, from, to, at, arch)
        this.v(this.point, axis, wa, alpha * a * a)
        frostArc(this.point, from, to, bt, arch)
        this.v(this.point, axis, wb, alpha * b * b)
      }
    }
  }
  finish() {
    if (this.disposed) return
    this.ribbons.geometry.setDrawRange(0, this.count)
    this.ribbons.visible = this.count > 0
    if (this.count > 0) {
      for (const attr of [this.position, this.opacity]) {
        attr.clearUpdateRanges()
        attr.addUpdateRange(0, this.count * attr.itemSize)
        attr.needsUpdate = true
      }
    }
    this.root.visible = this.embers.visible || this.ribbons.visible
  }
  clear() {
    this.count = 0
    this.embers.visible = this.ribbons.visible = this.root.visible = false
    this.ribbons.geometry.setDrawRange(0, 0)
  }
  dispose() {
    if (this.disposed) return
    this.clear()
    this.disposed = true
    this.root.removeFromParent()
    this.embers.geometry.dispose()
    ;(this.embers.material as T.Material).dispose()
    this.embers.dispose()
    this.ribbons.geometry.dispose()
    this.ribbons.material.dispose()
  }
}
