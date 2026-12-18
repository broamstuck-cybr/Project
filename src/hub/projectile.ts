import { T, A, G, Kit, bronze, light } from './kit.ts'
import type { Actor } from './cast.ts'
import { frostArc, frostEcho, frostTail, ArcherFrost } from './archer-frost.ts'

// Only the rendered trajectory order changes. Callers keep the untouched
// accepted list for damage application, cooldowns and encounter progression.
export function archerLead<T extends {name:string}>(targets: readonly T[], slot: number, boss: string): readonly T[] {
  if (slot !== 4) return targets
  const index = targets.findIndex(t => t.name === boss)
  if (index < 1) return targets
  return [targets[index]!, ...targets.slice(0,index), ...targets.slice(index+1)]
}

const capacity = 7
type Thread = {
  mesh: T.Group; from: T.Vector3; to: T.Vector3; start: number; duration: number; arch: number
  active: boolean; signature: boolean; primary: boolean; scale: number
}
type Echo = { origin: T.Vector3; start: number; direction: T.Vector3 }

export class BowVfx {
  readonly root = new T.Group()
  readonly shots: Thread[] = []
  private readonly target = new T.Vector3()
  private readonly frost = new ArcherFrost(capacity)
  private echo: Echo | undefined
  private lastClock = -Infinity
  private disposed = false
  constructor() {
    this.root.name = 'Archer · celestial arrows'
    this.root.visible = false
    const kit = new Kit()
    // Meshes, not a painted sprite: the shaft and fletching hold up from all sides.
    kit.beam([0,0,-.42],[0,0,.19],.015,.018,0xaab6c3,bronze,true)
    kit.beam([0,0,-.94],[0,0,.19],.021,.018,A,light,true)
    kit.beam([0,0,-.57],[0,0,.1],.045,.022,0x39a0bf,light,true)
    for (const side of [-1,1]) {
      kit.beam([0,0,-.28],[side*.065,0,-.44],.012,.02,G,bronze,true)
      kit.beam([0,0,.23],[side*.026,0,.09],.015,.012,A,light,true)
    }
    const prototype = kit.finish('Celestial shaft', this.root)
    for (let i=0;i<capacity;i++) {
      const mesh = i ? prototype.clone(true) : prototype
      if (i) this.root.add(mesh)
      mesh.visible = false
      mesh.traverse(node => { if (node instanceof T.Mesh) node.castShadow=false })
      this.shots.push({
        mesh, from: new T.Vector3(), to: new T.Vector3(), start: 0, duration: 0, arch: 0,
        active: false, signature: false, primary: false, scale: 1,
      })
    }
    this.root.add(this.frost.root)
  }
  release(actor: Pick<Actor, 'item'>, camera: T.PerspectiveCamera, targets: T.Vector3[], clock: number, reach: number, slot: number) {
    if (this.disposed || !Number.isFinite(clock) || !Number.isFinite(reach) || reach < 0) return
    const signature = slot === 4
    if (signature) this.clearSignature()
    const origin = actor.item.getWorldPosition(new T.Vector3())
    origin.y += .28
    const forward = camera.getWorldDirection(new T.Vector3())
    forward.y = 0
    if (forward.lengthSq() < 1e-8) forward.set(0, 0, -1)
    forward.normalize()
    if (signature) {
      const direction = targets[0]?.clone().sub(origin).normalize() ?? forward.clone()
      this.echo = { origin, start: clock, direction }
    }
    const max = slot === 4 ? 5 : slot === 2 ? 3 : 1
    const count = targets.length ? Math.min(this.shots.length, targets.length) : max
    // Pending shafts reserve their slot without rendering at a stale origin.
    const chosen = this.shots.slice().sort((a,b) => Number(a.active) - Number(b.active) || a.start - b.start)
    for (let i=0;i<count;i++) {
      const shot = chosen[i]!
      shot.from.copy(origin)
      if (targets[i]) shot.to.copy(targets[i]!)
      else {
        const yaw=(i-(count-1)/2)*.095
        const direction=forward.clone().applyAxisAngle(new T.Vector3(0,1,0),yaw)
        shot.to.copy(origin).addScaledVector(direction,Math.min(reach,13))
      }
      const length=shot.from.distanceTo(shot.to)
      shot.start = clock + i * .028
      shot.duration=T.MathUtils.clamp(length/25,.13,.5)
      shot.arch=T.MathUtils.clamp(length*.022,.025,.27)
      shot.scale = signature ? .92 : slot === 3 ? 1.13 : .73
      shot.mesh.scale.setScalar(shot.scale)
      shot.active = true
      shot.signature = signature
      shot.primary = signature && i === 0
      shot.mesh.visible = shot.primary
      // The hit resolves on this caller's event. Put the primary cyan shaft
      // at its nock immediately; only the secondary fan and wake unfold later.
      if (shot.primary) {
        this.place(shot, 0, 0)
        this.root.visible = true
      }
    }
  }
  update(clock: number, visible: boolean, reducedMotion = false) {
    if (this.disposed) return
    if (!Number.isFinite(clock) || clock < this.lastClock || !visible) {
      this.clear()
      return
    }
    this.lastClock = clock
    this.frost.begin()
    const echo = this.echo
    if (echo) {
      const age = clock - echo.start
      if (!reducedMotion) this.frost.nock(echo.origin, echo.direction, age)
      if (age >= frostEcho) this.echo = undefined
    }
    let any = false
    for (const shot of this.shots) {
      if (!shot.active) continue
      const age = clock - shot.start
      if (age < 0) continue
      const t = age / shot.duration
      shot.mesh.visible = t < 1
      if (shot.mesh.visible) {
        this.place(shot, t, age)
        any = true
      }
      if (shot.signature && !reducedMotion) this.frost.trail(shot.from, shot.to, shot.arch, age, shot.duration)
      if (age >= shot.duration + (shot.signature && !reducedMotion ? frostTail : 0)) shot.active = false
    }
    this.frost.finish()
    this.root.visible = any || this.frost.root.visible
  }
  private place(shot: Thread, t: number, age: number) {
    frostArc(shot.mesh.position, shot.from, shot.to, t, shot.arch)
    this.target.subVectors(shot.to, shot.from)
    this.target.y += 4 * shot.arch * (1 - 2 * t)
    if (this.target.lengthSq() > 1e-8) shot.mesh.lookAt(this.target.add(shot.mesh.position))
    // Small one-way pulse on existing geometry, not another pass or a hiding flash.
    if (shot.primary) shot.mesh.scale.setScalar(shot.scale * (1 + .13 * (1 - T.MathUtils.smoothstep(age, 0, .052))))
  }
  private clearSignature() {
    this.echo = undefined
    for (const shot of this.shots) {
      if (!shot.signature) continue
      shot.mesh.visible = shot.active = shot.signature = false
    }
    this.frost.clear()
  }
  clear() {
    this.root.visible = false
    this.echo = undefined
    this.lastClock = -Infinity
    for (const shot of this.shots) shot.mesh.visible = shot.active = shot.signature = false
    this.frost.clear()
  }
  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.clear()
    const geometries = new Set<T.BufferGeometry>()
    for (const shot of this.shots) {
      shot.mesh.traverse(node => { if (node instanceof T.Mesh) geometries.add(node.geometry) })
    }
    // Kit materials are shared with the scene; own/dispose only the geometries.
    for (const g of geometries) g.dispose()
    this.frost.dispose()
    this.root.removeFromParent()
    this.root.clear()
  }
}
