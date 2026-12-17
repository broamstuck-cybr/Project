import { T, A, G, Kit, bronze, light } from './kit.ts'
import type { Actor } from './cast.ts'

type Thread = { mesh: T.Group; from: T.Vector3; to: T.Vector3; start: number; duration: number; arch: number }

export class BowVfx {
  readonly root = new T.Group()
  readonly shots: Thread[] = []
  private readonly target = new T.Vector3()
  constructor() {
    this.root.name = 'Roxie · celestial arrows'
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
    for (let i=0;i<7;i++) {
      const mesh = i ? prototype.clone(true) : prototype
      if (i) this.root.add(mesh)
      mesh.visible = false
      mesh.traverse(node => { if (node instanceof T.Mesh) node.castShadow=false })
      this.shots.push({mesh,from:new T.Vector3(),to:new T.Vector3(),start:0,duration:0,arch:0})
    }
  }
  release(actor: Actor, camera: T.PerspectiveCamera, targets: T.Vector3[], clock: number, reach: number, slot: number) {
    const origin = actor.item.getWorldPosition(new T.Vector3())
    origin.y += .28
    const forward = camera.getWorldDirection(new T.Vector3())
    forward.y = 0
    forward.normalize()
    const max = slot === 4 ? 5 : slot === 2 ? 3 : 1
    const count = targets.length ? Math.min(this.shots.length, targets.length) : max
    const chosen = this.shots.filter(s=>!s.mesh.visible)
    for (let i=0;i<count;i++) {
      const shot=chosen[i] ?? this.shots[i]!
      shot.from.copy(origin)
      if (targets[i]) shot.to.copy(targets[i]!)
      else {
        const yaw=(i-(count-1)/2)*.095
        const direction=forward.clone().applyAxisAngle(new T.Vector3(0,1,0),yaw)
        shot.to.copy(origin).addScaledVector(direction,Math.min(reach,13))
      }
      const length=shot.from.distanceTo(shot.to)
      shot.start=clock+i*.028
      shot.duration=T.MathUtils.clamp(length/25,.13,.5)
      shot.arch=T.MathUtils.clamp(length*.022,.025,.27)
      shot.mesh.scale.setScalar(slot===4 ? .92 : slot===3 ? 1.13 : .73)
      shot.mesh.visible=true
    }
    this.root.visible = true
  }
  update(clock: number, visible: boolean) {
    this.root.visible = visible && this.shots.some(s=>s.mesh.visible)
    const look = this.target
    for (const shot of this.shots) if (shot.mesh.visible) {
      const t = Math.max(0,(clock-shot.start)/shot.duration)
      if (t > 1) { shot.mesh.visible=false; continue }
      shot.mesh.position.lerpVectors(shot.from,shot.to,t)
      shot.mesh.position.y += 4*shot.arch*t*(1-t)
      look.copy(shot.to)
      // Stable orientation near terminal samples; extrapolate beyond the aim
      // position to avoid a lookAt at the mesh origin.
      look.add(shot.to).sub(shot.from)
      shot.mesh.lookAt(look)
    }
  }
  clear() { this.root.visible=false; this.shots.forEach(s=>{s.mesh.visible=false}) }
}
