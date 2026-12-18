import { memberAt, type Member } from './company.ts'
import { loadHero } from '../character/heroLoader.ts'
import { heroState } from '../character/heroMotion.ts'
import { Kit, T, G, A, D, bronze, light, scene, cos, sin, pi } from './kit.ts'
import Kai from './kit/Kai.vrm?url'
import Lyra from './kit/Lyra.vrm?url'
import Iris from './kit/Iris.vrm?url'
import Sena from './kit/Sena.vrm?url'
const kits={Kai,Lyra,Sena,Iris}
import data from '../data/roster.json'
export const roster = data.heroes
export const mission = data.mission
export function weapon(archer: boolean) {
  const k = new Kit()
  if (archer) {
    // Authored in left-hand grip space: +Y top limb, -Y bottom limb, +Z belly forward, -Z string back.
    k.cyl(0, 0, 0, 0.024, 0.22, D, bronze, 10)
    for (const s of [-1, 1]) {
      k.cyl(0, s * 0.11, 0, 0.028, 0.03, G, bronze, 10)
      k.beam([0, s * 0.11, 0.004], [0, s * 0.27, 0.082], 0.034, 0.024, G, bronze)
      k.beam([0, s * 0.27, 0.082], [0, s * 0.43, 0.125], 0.028, 0.02, G, bronze)
      k.beam([0, s * 0.43, 0.125], [0, s * 0.56, 0.025], 0.02, 0.016, G, bronze)
      k.beam([0, s * 0.15, 0.036], [0, s * 0.39, 0.132], 0.012, 0.012, A, light)
      k.beam([0, s * 0.39, 0.132], [0, s * 0.53, 0.056], 0.01, 0.01, A, light)
      k.ball(0, s * 0.42, 0.135, 0.024, 0.044, 0.022, A, light)
      k.ball(0, s * 0.565, 0.024, 0.02, 0.02, 0.02, G, bronze)
      k.beam([0, s * 0.555, 0.02], [0, 0, -0.04], 0.005, 0.005, A, light)
    }
  } else {
    // Hilt along -Y..+0.08, bronze tsuba at +0.09, slim tapered blade extending along +Y.
    k.cyl(0, -0.04, 0, 0.021, 0.22, D, bronze, 10)
    k.cyl(0, -0.16, 0, 0.027, 0.035, G, bronze, 10)
    k.box(0, 0.082, 0, 0.16, 0.024, 0.055, G, bronze)
    k.box(0, 0.095, 0, 0.06, 0.022, 0.042, G, bronze)
    k.beam([0, 0.105, 0], [0, 0.94, 0], 0.022, 0.044, 0xa8c0dd, bronze)
    k.beam([0, 0.94, 0], [0, 1.07, 0], 0.014, 0.028, 0xc7dcf2, bronze)
    k.beam([0, 0.12, 0.018], [0, 0.92, 0.018], 0.007, 0.007, A, light)
  }
  return k.finish('relic', new T.Group())
}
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
  const { model, rig, source, sockets, motion, rejected, face } = await loadHero(name,kits[name],connect)
  const item = weapon(!!index)
  const side = index ? 'L' : 'R'
  const wrist = rig.get('Hand' + side)
  const hand = wrist ?? rig.get('Elbow' + side)!
  // Prefer the authored hand socket or actual wrist. Keep prop dimensions
  // in hub metres, even when the imported model was fitted from centimetres.
  const socket = new T.Group()
  const gripNode = sockets.get('grip')
  const mount = gripNode ?? hand.bone
  mount.add(socket)
  const size = mount.getWorldScale(new T.Vector3())
  socket.scale.set(1 / size.x, 1 / size.y, 1 / size.z)
  if (!gripNode) {
    if (!wrist) socket.position.set(index ? 0.003 : -0.003, -0.256, 0.05).applyQuaternion(hand.poseBasis.clone().invert()).divide(size)
    socket.quaternion.copy(hand.poseBasis).invert()
  }
  const grip = new T.Group()
  socket.add(grip)
  grip.add(item)
  // A brass astrolabe keeps three independently fletched shafts at the archer's shoulder.
  const quiver = new Kit()
  if (index) {
    quiver.arch(0, 0, 0, 0.143, 0.013, 0.019, G, bronze, -pi, pi, 48)
    for (let j = 0; j < 4; j++) {
      const a = j * pi * 0.5
      quiver.arch(0, 0, 0, 0.117, 0.006, 0.011, A, light, a + 0.09, a + 1.34, 14)
      quiver.beam([0.138 * sin(a), 0.138 * cos(a), 0], [0.172 * sin(a), 0.172 * cos(a), 0],
        0.018, 0.016, G, bronze)
    }
    for (const i of [-1, 0, 1]) {
      const x = 0.052 * i, top = 0.223 - 0.038 * Math.abs(i), z = -0.013 * Math.abs(i)
      quiver.beam([x * 0.44, -0.207, z], [x * 1.47, top, z], 0.01, 0.01, 0xa5acbf, bronze, true)
      for (const side of [-1, 1]) {
        const wing = x * 1.47 + side * 0.019
        quiver.beam([x * 1.26, top - 0.097, z], [wing, top - 0.025, z],
          0.012, 0.007, i ? 0x68d5fc : 0xffecd2, light)
        quiver.beam([x * 1.47, top, z], [wing, top - 0.025, z], 0.009, 0.007, G, bronze)
        quiver.beam([x * 0.44, -0.207, z], [x * 0.49 + side * 0.011, -0.167, z], 0.009, 0.008, G, bronze)
      }
    }
  }
  const quiverNode = sockets.get('quiver')
  const star = quiver.finish('celestial quiver', quiverNode ?? model)
  if (quiverNode) {
    const size = quiverNode.getWorldScale(new T.Vector3())
    star.scale.set(1 / size.x, 1 / size.y, 1 / size.z)
  }

  star.visible = !!index
  const spring = new Map<string, [number, number]>()
  const qTarget = new T.Quaternion(), qEuler = new T.Euler()
  const move = (key: string, x: number, y: number, z: number, weight = 1) => {
    const r = rig.get(key)
    if (!r || weight <= 0) return
    const rot = qTarget.setFromEuler(qEuler.set(x, y, z))
    const goal = r.poseQ.clone().multiply(r.poseBasis.clone().invert()).multiply(rot).multiply(r.poseBasis)
    if (weight >= 1) r.bone.quaternion.copy(goal)
    else r.bone.quaternion.slerp(goal, weight)
  }
  const curlFingers = (side: 'left' | 'right', bend: number, thumbBend: number) => {
    for (const finger of ['index', 'middle', 'ring', 'little']) {
      const curl = bend * (finger === 'index' ? 0.92 : finger === 'little' ? 1.12 : 1)
      const s = side === 'left' ? 1 : -1
      move(side + finger + 'proximal', 0, 0, s * curl * 0.72)
      move(side + finger + 'intermediate', 0, 0, s * curl * 0.9)
      move(side + finger + 'distal', 0, 0, s * curl * 0.55)
    }
    const s = side === 'left' ? 1 : -1
    move(side + 'thumbmetacarpal', 0.14 * thumbBend, s * 0.25 * thumbBend, 0)
    move(side + 'thumbproximal', 0, s * 0.35 * thumbBend, s * -0.28 * thumbBend)
    move(side + 'thumbdistal', 0, 0, s * -0.35 * thumbBend)
  }
  let stride = 0,
    seat = 0,
    weaponPose = 0,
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
    stride = approach(stride, speed, 11)
    seat = approach(seat, +sit, 10)
    weaponPose = approach(weaponPose, show || attack > 0 ? 1 : 0, 14)
    turnSmooth = approach(turnSmooth, T.MathUtils.clamp(turnRate, -2.5, 2.5), 9)
    phase += dt * (5.8 + speed * 4.4)
    const breath = sin(t * 2.15 + index),
      breathLag = sin(t * 2.15 + index - 0.65),
      swing = sin(phase) * stride,
      counterSwing = cos(phase) * stride
    const relaxed = (1 - seat) * (1 - Math.min(1, stride * 1.85)) * (1 - weaponPose)
    const rest = (showcase ? 1 : cinema ? 0.85 : 0.62) * relaxed
    const balance = index ? 1 : -1
    const turn = rest * (index ? -0.22 : 0.25)
    const aim = index ? weaponPose : 0
    const slash = !index ? weaponPose : 0
    const drawBack = aim * (0.72 + 0.34 * Math.max(0, -attack) + 0.14 * skill)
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
          (air ? (s > 0 ? 0.72 : 0.32) : 0)
        const calfX = (s === balance ? 0.082 * rest : 0.02 * rest) +
          seat * 1.57 +
          Math.max(0, legStride) * 0.76 +
          0.13 * stride +
          aim * 0.06 +
          (air ? 0.66 : 0)
        move(
          'Thigh' + key,
          thighX,
          rest * 0.14 * s + aim * s * 0.12,
          (s > 0 ? 0.064 : 0.054) * s + balance * rest * 0.028,
        )
        move('Calf' + key, calfX, 0, 0)
        const footRoll = -(thighX + calfX) * (1 - seat * 0.65) + (air ? 0.38 : Math.max(0, -legStride) * 0.28 * stride)
        move('Foot' + key, footRoll, s * 0.04 * rest, 0)
        move('Toes' + key, air ? -0.25 : Math.max(0, -legStride) * 0.24 * stride, 0, 0)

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
          armX = T.MathUtils.lerp(armX, -1.32 + 0.06 * attack, aim)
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
        curlFingers(s > 0 ? 'left' : 'right', weaponSide ? 0.88 : (isDrawArm && drawBack > 0.3 ? 0.72 : 0.32), weaponSide ? 0.85 : 0.28)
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
    if (!quiverNode) {
      star.position.set(0.352 + rest * 0.085, 1.434 + 0.027 * breath - seat * 0.17, -0.234)
      star.rotation.set(-0.09 + swing * 0.08, 0.21 * sin(1.54 * t), -0.33 + 0.063 * sin(t * 1.93))
    }

    const lift = motion.apply(animState, dt)
    if (clipsReady) {
      // Lock weapon hand grip & layer upper-body archery draw cleanly over live CC0 clips.
      curlFingers(index ? 'left' : 'right', 0.9, 0.88)
      if (index === 1 && aim > 0.01) {
        move('Spine', 0.02, 0.24, 0, aim)
        move('Chest', 0.02, 0.14, 0, aim)
        move('Neck', 0, -0.18, 0, aim)
        move('Head', -0.02, -0.2, 0, aim)
        move('ShoulderL', -0.1, 0, 0.06, aim)
        move('ArmL', -1.32 + 0.06 * attack, 0.24, -0.14, aim)
        move('ElbowL', -0.18, 0, 0, aim)
        move('HandL', -0.04, 0, 0.1, aim)
        move('ShoulderR', -0.12, 0, -0.14, aim)
        move('ArmR', 0.08, 0.28, -1.42, aim)
        move('ElbowR', -2.28 + 0.36 * Math.max(0, attack), 0.12, 0.06, aim)
        move('HandR', -0.16, 0.22, 0, aim)
      }
      if (index === 0 && slash > 0.01 && show && attack <= 0) {
        move('ShoulderR', -0.1, 0, -0.06, 0.65 * slash)
        move('ArmR', -0.58, -0.18, -0.52, 0.65 * slash)
        move('ElbowR', -0.54, 0.22, 0, 0.65 * slash)
      }
      model.position.y = -0.004 - 0.18 * seat
    } else {
      model.position.y = -0.004 + (model.position.y + 0.004) * (1 - Math.min(1, lift))
    }

    // Rock-solid grip alignment in hand space: eliminate swing bobbing so bow & katana stay locked in palm.
    if (index) {
      grip.rotation.set(
        T.MathUtils.lerp(0.18, 1.32, aim),
        T.MathUtils.lerp(0.06, -0.06, aim),
        T.MathUtils.lerp(0.14, -0.18, aim),
      )
    } else {
      grip.rotation.set(
        clipsReady ? Math.PI * 0.54 : T.MathUtils.lerp(Math.PI * 0.54, 0.92 + attack * 0.85, slash),
        0.04,
        clipsReady ? 0 : T.MathUtils.lerp(0.08, -0.24 + attack * 0.45, slash),
      )
    }
    face(t, dt, show || showcase)
    item.visible = seat < 0.5
  }
  return { model, pose, rig, item, source, motion, rejected }
}
export type Actor = Awaited<ReturnType<typeof actor>>
