import { memberAt, type Member } from './company.ts'
import { loadHero } from '../character/heroLoader.ts'
import { heroState } from '../character/heroMotion.ts'
import { bowstring, quiver, weapon } from '../character/relic.ts'
import { T, scene, cos, sin } from './kit.ts'
import Ren from './kit/Ren.vrm?url'
import Mira from './kit/Mira.vrm?url'
import Orla from './kit/Orla.vrm?url'
import Yuna from './kit/Yuna.vrm?url'
const kits={Ren,Mira,Yuna,Orla}
import data from '../data/roster.json'
export const roster = data.heroes
export const mission = data.mission
type Lighting = (m:T.MeshStandardMaterial,k:number)=>void
export async function actor(index:number,connect:Lighting){
  const root=new T.Group()
  const members=new Map<Member,ReturnType<typeof outfit>>()
  function acquire(name:Member) {
    const cached=members.get(name)
    if(cached)return cached
    const pending=outfit(index,connect,name).catch(error=>{members.delete(name);throw error})
    members.set(name,pending)
    return pending
  }
  root.name=memberAt(index).name
  const initial=await acquire(memberAt(index).name)
  root.add(initial.model)
  scene.add(root)
  const slot={...initial,root,prepare}
  async function prepare(name:Member):Promise<()=>void>{
    const next=await acquire(name)
    return ()=>{
      root.remove(slot.model)
      root.add(next.model)
      root.name=name
      Object.assign(slot,next)
    }
  }
  return slot
}
async function outfit(index:number,connect:Lighting,name:Member){
  const { model, rig, source, sockets, motion, rejected, face, external } = await loadHero(name,kits[name],connect)
  const item = weapon(name)
  const side = index ? 'L' : 'R'
  const wrist = rig.get('Hand' + side)
  const hand = wrist ?? rig.get('Elbow' + side)!
  const palm = index ? 'left' : 'right'
  const finger = (id:string) => rig.get(palm+id+'proximal')?.origin
  const fore = finger('index'), middle = finger('middle'), little = finger('little')
  const socket = new T.Group()
  const gripNode = sockets.get('grip')
  const mount = gripNode ?? hand.bone
  mount.add(socket)
  const size = mount.getWorldScale(new T.Vector3())
  socket.scale.set(1 / size.x, 1 / size.y, 1 / size.z)
  if (!gripNode && wrist && fore && middle && little) {
    // WHY: The thumb side of the knuckles defines the blade axis even on a rolled wrist.
    const axis = fore.clone().sub(little).normalize()
    const along = middle.clone().sub(wrist.origin)
    const span = axis.clone().cross(along).normalize()
    const center = middle.clone().lerp(wrist.origin,.26)
      .addScaledVector(span, (index ? -.29 : .29) * along.length())
    socket.position.copy(mount.worldToLocal(center))
    socket.quaternion.copy(hand.basis).invert().multiply(
      new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(span,axis,span.clone().cross(axis))))
  } else if (!gripNode) {
    if (!wrist) socket.position.set(index ? .003 : -.003, -.256, .05)
      .applyQuaternion(hand.poseBasis.clone().invert()).divide(size)
    socket.quaternion.copy(hand.poseBasis).invert()
  }
  socket.add(item)
  const drawHand = rig.get('rightindexintermediate') ?? rig.get('HandR') ?? rig.get('ElbowR')!
  const draw = index ? bowstring(name,item,drawHand.bone) : undefined
  const chest = rig.get('Chest') ?? rig.get('Spine')!
  if(index) {
    const mount = sockets.get('quiver') ?? chest.bone
    const holder = quiver(name,mount)
    const scale = mount.getWorldScale(new T.Vector3())
    holder.scale.set(1 / scale.x, 1 / scale.y, 1 / scale.z)
    if(!sockets.has('quiver')){
      const basis = chest.basis.clone().invert()
      holder.position.set(-.064,.005,-.195).applyQuaternion(basis).divide(scale)
      holder.quaternion.copy(basis).multiply(new T.Quaternion().setFromEuler(new T.Euler(-.22,0,.74)))
    }
  }
  const feet = ['FootL','FootR','ToesL','ToesR'].flatMap(id=>rig.get(id) ?? [])
  const footPoint = new T.Vector3()
  const folds = external ? [] : [...rig.values()].filter(({bone})=>
    bone.name.includes('_Skirt') && !bone.name.endsWith('_end'))
  const spring = new Map<string, [number, number]>()
  const qTarget = new T.Quaternion(), qEuler = new T.Euler(), goal = new T.Quaternion()
  const rotation = (basis: T.Quaternion, x: number, y: number, z: number) =>
    goal.copy(basis).invert().multiply(qTarget.setFromEuler(qEuler.set(x,y,z))).multiply(basis)
  const offset = (key: string, x: number, y: number, z: number) => {
    const joint = rig.get(key)
    if (joint) joint.bone.quaternion.multiply(rotation(joint.poseBasis,x,y,z))
  }
  const move = (key: string, x: number, y: number, z: number, weight = 1) => {
    const r = rig.get(key)
    if (!r || weight <= 0) return
    rotation(r.poseBasis,x,y,z).premultiply(r.poseQ)
    if (weight >= 1) r.bone.quaternion.copy(goal)
    else r.bone.quaternion.slerp(goal, weight)
  }
  const curlFingers = (side: 'left' | 'right', bend: number, thumbBend: number, weight = 1) => {
    for (const finger of ['index', 'middle', 'ring', 'little']) {
      const curl = bend * (finger === 'index' ? 0.92 : finger === 'little' ? 1.12 : 1)
      const s = side === 'left' ? -1 : 1
      move(side + finger + 'proximal', 0, 0, s * curl * 1.26, weight)
      move(side + finger + 'intermediate', 0, 0, s * curl * 1.38, weight)
      move(side + finger + 'distal', 0, 0, s * curl * 0.98, weight)
    }
    const s = side === 'left' ? -1 : 1
    move(side + 'thumbmetacarpal', .6 * thumbBend, -s * .16 * thumbBend, s * .22 * thumbBend, weight)
    move(side + 'thumbproximal', 0, -s * 1.06 * thumbBend, s * .12 * thumbBend, weight)
    move(side + 'thumbdistal', 0, -s * .65 * thumbBend, 0, weight)
  }
  let stride = 0,
    seatPhase = 0,
    airPhase = 0,
    guardPhase = 0,
    effort = 0,
    follow = 0,
    weaponPhase = 0,
    phase = 0,
    last = 0,
    turnSmooth = 0
  function pose(
    t: number,
    speed: number,
    sit: boolean,
    attack: number,
    skill: number,
    show: boolean,
    air = false,
    showcase = false,
    cinema = false,
    turnRate = 0,
  ) {
    const dt = T.MathUtils.clamp(t - last, 0, 0.08)
    last = t
    motion.begin()
    const approach = (a: number, b: number, rate = 12) => T.MathUtils.damp(a, b, rate, dt)
    const advance = (value: number, active: boolean) => T.MathUtils.clamp(value + (active ? dt : -dt) / .2, 0, 1)
    stride = approach(stride, speed, 11)
    seatPhase = advance(seatPhase, sit)
    airPhase = advance(airPhase, air)
    guardPhase = advance(guardPhase, show && attack <= 0)
    weaponPhase = advance(weaponPhase, show || attack > 0)
    const seat = T.MathUtils.smoothstep(seatPhase, 0, 1)
    const airborne = T.MathUtils.smoothstep(airPhase, 0, 1)
    const guard = T.MathUtils.smoothstep(guardPhase, 0, 1)
    const weaponPose = T.MathUtils.smoothstep(weaponPhase, 0, 1)
    effort = approach(effort, attack, 22)
    follow = approach(follow, effort, 9)
    const inertia = effort - follow
    turnSmooth = approach(turnSmooth, T.MathUtils.clamp(turnRate, -2.5, 2.5), 9)
    const cadence = .93 + stride * .68
    phase += dt * cadence * 2 * Math.PI
    const inhale = t * 1.76 + index + .23 * sin(t * .71 + index)
    const breath = sin(inhale),
      breathLag = sin(inhale - .65),
      swing = sin(phase) * stride,
      counterSwing = cos(phase) * stride
    const relaxed = (1 - seat) * (1 - airborne) * (1 - T.MathUtils.smoothstep(stride, 0, .51)) * (1 - weaponPose)
    const rest = (showcase ? 1 : cinema ? 0.85 : 0.62) * relaxed
    const balance = index ? 1 : -1
    const turn = rest * (index ? -0.22 : 0.25)
    const aim = index ? weaponPose : 0
    const slash = !index ? weaponPose : 0
    const drawBack = aim * (.84 + .16 * follow)
    const glance = (cinema ? 0.14 : showcase ? 0.07 : 0.03) * (0.5 + 0.5 * cos(t * 1.45 + index * 1.2)) * relaxed
    const bank = T.MathUtils.clamp(turnSmooth * 0.11, -0.16, 0.16) * stride

    const animState = attack > 0 && skill === 0 ? (index ? 'Skill2' : 'Skill1') : heroState(speed, sit, attack, skill, show, air)
    const clipsReady = motion.clips.length > 0
    if (!clipsReady) {
      model.position.x = -balance * rest * 0.028
      model.position.y = -0.004 - (1 - Math.abs(counterSwing)) * 0.015 * stride + Math.max(0, Math.abs(swing) - 0.65) * 0.016 - 0.351 * seat

      const hipYaw = turn * 0.85 - 0.16 * swing + drawBack * 0.52 + slash * (-0.38 + attack * 0.92)
      const hipRoll = rest * 0.055 * balance + 0.052 * swing + bank * 0.45
      move('Hips', 0.035 * stride - 0.12 * seat, hipYaw, hipRoll)
      move(
        'Spine',
        0.024 * breath + stride * 0.11 - 0.08 * seat + slash * attack * 0.14,
        -turn * 0.42 - 0.09 * swing + drawBack * 0.12 + slash * (0.14 + attack * 0.34),
        -hipRoll * 0.48 + 0.016 * breath + bank * 0.55,
      )
      move(
        'Chest',
        0.022 * breathLag + stride * 0.07 - 0.05 * seat,
        -turn * 0.32 - 0.06 * swing - drawBack * 0.16 + slash * (0.12 + attack * 0.25),
        -hipRoll * 0.25 + 0.012 * breathLag + bank * 0.4,
      )
      move(
        'UpperChest',
        0.016 * breathLag + stride * 0.03,
        -turn * 0.18 - drawBack * 0.14,
        0.008 * breathLag + bank * 0.25,
      )
      const headCounterYaw = -(hipYaw * 0.48) - drawBack * 0.26 + balance * glance
      move('Neck', -0.01 * breathLag - 0.05 * stride, headCounterYaw * 0.42, 0.012 * sin(t * 1.4 + index) - bank * 0.2)
      move('Head', -0.014 * breath - 0.05 * stride - glance * 0.28, headCounterYaw * 0.58, 0.018 * sin(t * 1.61 + index) - bank * 0.25)

      for (const s of [-1, 1]) {
        const key = s > 0 ? 'L' : 'R'
        const legStride = s * swing
        const thighX = (s === balance ? -0.115 * rest : 0.045 * rest) -
          seat * 1.54 -
          legStride * 0.68 -
          0.22 * stride -
          aim * (s > 0 ? 0.12 : -0.08) -
          slash * (s > 0 ? -0.1 : 0.14) -
          airborne * (s > 0 ? 0.72 : 0.32)
        const calfX = (s === balance ? 0.082 * rest : 0.02 * rest) +
          seat * 1.57 +
          Math.max(0, legStride) * 0.76 +
          0.13 * stride +
          aim * 0.06 +
          airborne * .66
        move(
          'Thigh' + key,
          thighX,
          rest * 0.14 * s + aim * s * 0.12,
          (s > 0 ? 0.064 : 0.054) * s + balance * rest * 0.028,
        )
        move('Calf' + key, calfX, 0, 0)
        const footRoll = -(thighX + calfX) * (1 - seat * 0.65) + T.MathUtils.lerp(Math.max(0, -legStride) * .28 * stride, .38, airborne)
        move('Foot' + key, footRoll, s * 0.04 * rest, 0)
        move('Toes' + key, T.MathUtils.lerp(Math.max(0, -legStride) * .24 * stride, -.25, airborne), 0, 0)

        const isBowArm = index === 1 && s > 0
        const isDrawArm = index === 1 && s < 0
        const isSwordArm = index === 0 && s < 0
        const shX = (s * swing * 0.08) - (isBowArm ? aim * 0.12 : isDrawArm ? drawBack * 0.16 : isSwordArm ? slash * 0.14 : 0)
        const shZ = s * (-0.075 + 0.018 * breath + (isBowArm ? aim * 0.08 : isDrawArm ? drawBack * 0.18 : 0))
        move('Shoulder' + key, shX, 0, shZ)

        let armX = (s > 0 ? (index ? 0.08 : -0.14) : (index ? -0.09 : 0.18)) * rest +
          s * swing * 0.62 -
          0.46 * seat +
          0.04 * stride
        let armY = (isBowArm ? 0.16 * rest : 0)
        let armZ = s * (0.085 + 0.024 * breath + (s > 0 ? (index ? 0.12 : 0.08) : 0.11) * rest + 0.05 * stride)
        let elbowX = -0.22 - 0.58 * stride - 0.54 * seat - rest * (s > 0 ? (index ? 0.36 : 0.22) : (index ? 0.28 : 0.34))
        let elbowY = 0
        let elbowZ = s * (-0.04 - 0.08 * rest)
        let handX = 0.06 * breathLag - 0.12 * swing
        let handY = s * 0.08 * rest
        let handZ = s * (-0.06 - 0.04 * rest)

        if (isBowArm) {
          armX = T.MathUtils.lerp(armX, -1.67 + 0.06 * attack, aim)
          armY = T.MathUtils.lerp(armY, 0.24, aim)
          armZ = T.MathUtils.lerp(armZ, -0.14, aim)
          elbowX = T.MathUtils.lerp(elbowX, -0.18, aim)
          elbowY = T.MathUtils.lerp(elbowY, 0, aim)
          handX = T.MathUtils.lerp(handX, -0.04, aim)
          handZ = T.MathUtils.lerp(handZ, 0.1, aim)
        } else if (isDrawArm) {
          armX = T.MathUtils.lerp(armX, 0.08, drawBack)
          armY = T.MathUtils.lerp(armY, 0.28, drawBack)
          armZ = T.MathUtils.lerp(armZ, -1.42, drawBack)
          elbowX = T.MathUtils.lerp(elbowX, -2.28 + 0.36 * Math.max(0, attack), drawBack)
          elbowY = T.MathUtils.lerp(elbowY, 0.12, drawBack)
          elbowZ = T.MathUtils.lerp(elbowZ, 0.06, drawBack)
          handX = T.MathUtils.lerp(handX, -0.16, drawBack)
          handY = T.MathUtils.lerp(handY, 0.22, drawBack)
        } else if (isSwordArm) {
          armX = T.MathUtils.lerp(armX, -0.58 - attack * (0.72 + skill * 0.16), slash)
          armY = T.MathUtils.lerp(armY, -0.18 + attack * 0.48, slash)
          armZ = T.MathUtils.lerp(armZ, -0.52 - attack * 0.42, slash)
          elbowX = T.MathUtils.lerp(elbowX, -0.54 - attack * 0.34, slash)
          elbowY = T.MathUtils.lerp(elbowY, 0.22, slash)
          handX = T.MathUtils.lerp(handX, -0.14 + attack * 0.38, slash)
          handZ = T.MathUtils.lerp(handZ, 0.16, slash)
        }

        move('Arm' + key, armX, armY, armZ)
        move('Elbow' + key, elbowX, elbowY, elbowZ)
        move('Hand' + key, handX, handY, handZ)
        const weaponSide = (index === 1 && s > 0) || (index === 0 && s < 0)
        curlFingers(s > 0 ? 'left' : 'right', weaponSide ? .88 : .32 + (isDrawArm ? .4 * drawBack : 0), weaponSide ? .85 : .28)
      }
    }

    // Cloth/hair secondary spring chains always sway cleanly alongside skeletal motion.
    for (const s of [-1, 1]) {
      const key = s > 0 ? 'L' : 'R'
      for (const name of ['Lock', 'Ribbon', 'Silk']) {
        const id = name + key
        const [val, vel] = spring.get(id) || [0, 0]
        const target =
          name === 'Lock'
            ? 0.048 * sin(t * 2.5 + s)
            : 0.25 + stride * 0.48 + 0.141 * sin(2.72 * t + s + name.length) + 0.11 * Math.abs(attack) + seat * 0.22
        const force = (target - val) * 83 - vel * 14
        const nv = vel + force * dt,
          angle = val + dt * nv
        spring.set(id, [angle, nv])
        move(id, angle, 0.04 * s, s * (0.078 + 0.062 * cos(2.48 * t + name.length + s)))
      }
    }
    const lift = motion.apply(animState, dt, cadence)
    if (clipsReady) {
      curlFingers(palm,1.08 + .05 * weaponPose,1)
      const freeCurl = .285 + .035 * breathLag + .055 * stride + .39 * drawBack
      curlFingers(index ? 'right' : 'left',freeCurl,.28+drawBack*.4,.69+.31*aim)
      if(!external){
        const still = relaxed
        if(guard > .0001){
          move('Hips', .02, -.12, 0, guard)
          for(const side of [-1,1]){
            const suffix=side>0?'L':'R'
            const knee=side>0?.44:.35
            const forward=side>0?.09:-.11
            move('Thigh'+suffix,-.5*knee-forward,side*.33,.305*side,guard)
            move('Calf'+suffix,knee,0,0,guard)
            move('Foot'+suffix,-.5*knee+forward,.08*side,-.25*side,guard)
            move('Toes'+suffix,0,0,0,guard)
          }
        }
        if (index) {
          move('ArmL',-.19+.023*breath,.05,.16,still)
          move('ElbowL',-.25,-.27,.02,still)
          move('HandL',-.24,-.4,0,still)
        } else {
          move('ArmR',.27+.023*breath,-.41,-.07,still)
          move('ElbowR',-.21,-.14,.05,still)
          move('HandR',.1,-.07,.01,still)
        }
      }
      if (index === 1) {
        move('Spine', 0.02, 0.24, 0, aim)
        move('Chest', 0.02, 0.14, 0, aim)
        move('Neck', 0, -0.18, 0, aim)
        move('Head', -0.02, -0.2, 0, aim)
        move('ShoulderL', -0.1, 0, 0.06, aim)
        move('ArmL', -1.84 + 0.06 * effort, 0.24, -0.14, aim)
        move('ElbowL', -0.18, 0, 0, aim)
        move('HandL', .05, 0, -.08, aim)
        move('ShoulderR', -0.12, 0, -0.14, aim)
        move('ArmR', 0.08, 0.28, -1.42, aim)
        move('ElbowR', -2.28 + 0.36 * effort, 0.12, 0.06, aim)
        move('HandR', -0.16, 0.22, 0, aim)
      }
      if (index === 0) {
        move('ShoulderR', -0.1, 0, -0.06, 0.65 * guard)
        move('ArmR', -0.58, -0.18, -0.52, 0.65 * guard)
        move('ElbowR', -0.54, 0.22, 0, 0.65 * guard)
      }
      const shift = relaxed * sin(.83 * t + index + .31 * sin(t * .48))
      const { lead, transfer } = motion.gait
      const sway = stride * transfer
      const twist = stride * lead
      const lean = bank * (1 - airborne) * (1 - seat)
      offset('Hips', 0, .019 * shift, .024 * shift + .021 * sway)
      offset('Spine', .009 * breath, -.012 * shift - .027 * twist, -.018 * shift - .031 * sway + .42 * lean)
      offset('Chest', .014 * breathLag, -.018 * shift - .033 * twist, -.015 * shift + .38 * lean)
      offset('Neck', -.009 * breath, .009 * shift + .023 * twist, -.19 * lean)
      offset('Head', -.012 * breathLag, balance * glance + .02 * twist, .007 * shift - .26 * lean)
      for (const sign of [-1,1]) {
        const suffix = sign > 0 ? 'L' : 'R'
        offset('Shoulder' + suffix, sign * .02 * twist, 0, sign * .014 * breathLag * (1 - .75 * aim))
        const heel = Math.max(0,sign * lead)
        const toe = Math.max(0,-sign * lead)
        offset('Foot' + suffix, stride * (.095 * toe - .06 * heel), 0, 0)
        offset('Toes' + suffix, -.12 * toe * stride, 0, 0)
      }
      model.position.y = -0.004 - 0.18 * seat
    } else {
      model.position.y = -0.004 + (model.position.y + 0.004) * (1 - Math.min(1, lift))
    }

    if (index) {
      offset('ShoulderR', .08 * inertia, -.09 * follow, 0)
      offset('HandR', -.14 * inertia, .06 * follow, 0)
    } else {
      offset('Chest', 0, -.12 * inertia, 0)
      offset('ElbowR', .19 * inertia, 0, 0)
      offset('HandR', -.26 * inertia, .08 * follow, .12 * inertia)
    }
    const contact = (1 - airborne) * (1 - T.MathUtils.smoothstep(seat, 0, .55))
    if(!external && feet.length && contact > .0001) {
      // WHY: Different heels and leg lengths need a shared contact plane after retargeting.
      const origin = model.getWorldPosition(footPoint).y
      let ground = Infinity
      for(const foot of feet) ground = Math.min(ground,foot.bone.getWorldPosition(footPoint).y - foot.origin.y - origin)
      model.position.y = T.MathUtils.lerp(model.position.y,T.MathUtils.clamp(-ground,-.12,.14),contact)
    }
    if (!gripNode && fore && middle && little) {
      item.rotation.set(index ? .08 * (1-aim) : .24 * (1-slash), index ? -.19*(1-aim) : .5, 0)
    }
    draw?.(T.MathUtils.smoothstep(aim - .19 * inertia,.08,.9))
    face(t, dt, show || showcase, relaxed)
    // WHY: Original skirts are thigh children. Limit spring lag so hems follow the lift of the knee.
    const drape = Math.max(seat*.99,.74+.17*stride)
    for(const joint of folds) {
      const {bone,q,position} = joint
      bone.quaternion.slerp(q,drape)
      if (bone.name.endsWith('SkirtFront1')) bone.rotateX(-.39*seat)
      if (bone.name.endsWith('SkirtBack1')) bone.rotateX(.32*seat)
      if (bone.name.endsWith('SkirtFront')) {
        bone.position.y = position.y-.046*seat
        bone.position.z = position.z-.026*seat
      }
      if (!bone.matrixAutoUpdate) bone.updateMatrix()
    }
    item.visible = seat < 0.5
  }
  return { model, pose, rig, item, source, motion, rejected }
}
export type Actor = Awaited<ReturnType<typeof actor>>
