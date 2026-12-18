import { T, sin, cos } from './kit.ts'

const size = 128
const spark = new T.OctahedronGeometry()
const glow = new T.MeshBasicMaterial({ blending:T.AdditiveBlending, transparent:true, depthWrite:false })
const axis = new T.Vector3(0,1,0)

export class Impact {
  readonly mesh = new T.InstancedMesh(spark, glow, size)
  private cursor = 0
  private shard = new T.Object3D()
  private direction = new T.Vector3()
  private pool = Array.from({length:size}, () => ({
    origin:new T.Vector3(), speed:new T.Vector3(), tint:new T.Color(), start:0, life:0,
  }))

  constructor(){
    this.mesh.visible = this.mesh.frustumCulled = false
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  }

  emit(at:T.Vector3, height:number, time:number, kind:'break'|'hit'|'hurt'){
    const n = kind==='break' ? 19 : 9
    for(let i=0;i<n;i++){
      const p = this.pool[this.cursor++ % size]!
      const a = i*2.4 + 6*time
      const speed = 2.1 + 1.9*sin(7.3*i)**2
      p.origin.copy(at).y += height
      p.speed.set(cos(a)*speed, 1.5+sin(3.77*i)*2.96, sin(a)*speed)
      p.tint.setHex(kind==='hurt' ? 0xff3815 : i%3 ? 0x92f8ff : 0xffb752).multiplyScalar(3)
      p.start = time
      p.life = (kind==='break' ? .43 : .21) + .03*cos(i)
    }
  }

  update(time:number, active:boolean){
    const {mesh,shard,direction} = this
    mesh.count = 0
    for(const p of this.pool){
      if(!p.life) continue
      const age = time-p.start
      if(!active || age>=p.life){ p.life=0; continue }
      const r = 1-age/p.life
      shard.position.copy(p.origin).addScaledVector(p.speed,age)
      shard.position.y -= age*age*6
      if(shard.position.y < .08) continue
      direction.copy(p.speed).y -= age*12
      shard.quaternion.setFromUnitVectors(axis,direction.normalize())
      shard.scale.set(.027*r,.14*r,.027*r)
      shard.updateMatrix()
      mesh.setColorAt(mesh.count,p.tint)
      mesh.setMatrixAt(mesh.count++,shard.matrix)
    }
    mesh.visible = mesh.count > 0
    if(mesh.visible){
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor!.needsUpdate = true
    }
  }
}
