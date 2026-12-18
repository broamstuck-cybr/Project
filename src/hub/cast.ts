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
    k.at(
      -0.624,
      0,
      0,
      0,
      () => {
        k.arch(0, 0, 0, 0.623, 0.054, 0.061, G, bronze, -1.16, 1.16, 24)
        k.arch(0, 0, 0.006, 0.58, 0.018, 0.026, A, light, -1.14, 1.14, 21)
        for (const s of [-1, 1]) {
          k.beam([s * 0.56, 0.26, 0], [0, 0.14, 0], 0.009, 0.009, A, light)
          k.beam([s * 0.34, 0.536, 0.016], [s * 0.49, 0.61, 0.016], 0.041, 0.037, G, bronze)
          k.beam([s * 0.49, 0.61, 0.016], [s * 0.43, 0.448, 0.016], 0.027, 0.037, A, light)
          k.ball(s * 0.39, 0.52, 0.025, 0.04, 0.073, 0.049, A, light)
          k.ball(s * 0.56, 0.26, 0, 0.112, 0.036, 0.035, G, bronze)
        }
      },
      0,
      -pi / 2,
    )
    k.beam([0, -0.082, 0], [0, 0.082, 0], 0.071, 0.055, D, bronze)
  } else {
    k.beam([0, -0.9, 0], [0, 0.08, 0], 0.058, 0.036, 0x96afd2, bronze)
    k.beam([0, -0.871, 0.021], [0, 0.01, 0.021], 0.012, 0.008, A, light)
    k.beam([-0.145, 0.075, 0], [0.145, 0.075, 0], 0.034, 0.062, G, bronze)
    k.beam([0, 0.08, 0], [0, 0.376, 0], 0.048, 0.048, D, bronze)
    for (let i = 0; i < 6; i++) k.box(0, 0.12 + i * 0.05, 0, 0.052, 0.018, 0.054, G, bronze)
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
  const wrist = rig.get('HandR')
  const hand = wrist ?? rig.get('ElbowR')!
  // Prefer the authored hand socket or actual wrist. Keep prop dimensions
  // in hub metres, even when the imported model was fitted from centimetres.
  const socket = new T.Group()
  const gripNode = sockets.get('grip')
  const mount = gripNode ?? hand.bone
  mount.add(socket)
  const size = mount.getWorldScale(new T.Vector3())
  socket.scale.set(1 / size.x, 1 / size.y, 1 / size.z)
  if (!gripNode) {
    if (!wrist) socket.position.set(-0.003, -0.256, 0.05).applyQuaternion(hand.poseBasis.clone().invert()).divide(size)
    socket.quaternion.copy(hand.poseBasis).invert()
  }
  const grip = new T.Group()
  socket.add(grip)
  grip.add(item)
  if (!index) item.position.y = -0.22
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
  const move = (key: string, x: number, y: number, z: number) => {
    const r = rig.get(key)
    if (!r) return
    const rot = new T.Quaternion().setFromEuler(new T.Euler(x, y, z))
    r.bone.quaternion.copy(r.poseQ).multiply(r.poseBasis.clone().invert()).multiply(rot).multiply(r.poseBasis)
  }
  let stride = 0,
    seat = 0,
    weaponPose = 0,
    phase = 0,
    last = 0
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
  ) {
    const dt = T.MathUtils.clamp(t - last, 0, 0.08)
    last = t
    motion.begin()
    const approach = (a: number, b: number) => T.MathUtils.damp(a, b, 12, dt)
    stride = approach(stride, speed)
    seat = approach(seat, +sit)
    weaponPose = approach(weaponPose, show || attack > 0 ? 1 : 0)
    phase += dt * (6 + speed * 4)
    const breath = sin(t * 2.35 + index),
      swing = sin(phase) * stride
    // Different supporting legs and independent timing keep the two silhouettes readable in the wide shot.
    const relaxed = (1 - seat) * (1 - Math.min(1, stride * 1.96)) * (1 - weaponPose)
    const rest = (showcase ? 1 : cinema ? 0.82 : 0.34) * relaxed
    const balance = index ? 1 : -1
    const turn = rest * (index ? -0.234 : 0.29)
    const glance = cinema ? (0.5 + 0.5 * cos(t * 1.74 + index * 1.2)) * 0.14 : 0
    model.position.x = -balance * rest * 0.024
    model.position.y = -0.004 - (1 - Math.abs(cos(phase))) * 0.014 * stride + Math.max(0, Math.abs(swing) - 0.65) * 0.015 - 0.351 * seat
    move(
      'Spine',
      0.014 * breath + stride * 0.2,
      turn - 0.13 * swing + attack * 0.58,
      attack * 0.22 + rest * (0.038 * balance + 0.013 * breath),
    )
    move('Head', -0.014 * breath - 0.08 * stride - glance * 0.39,
      -turn * 0.82 + 0.062 * sin(t * 1.11 + index) + balance * glance, 0.027 * sin(t * 1.61 + index))
    for (const s of [-1, 1]) {
      const key = s > 0 ? 'L' : 'R'
      const thighX = (s === balance ? -0.105 * rest : 0.032 * rest) -
        seat * 1.54 -
        s * swing * 0.67 -
        0.23 * stride -
        (air ? (s > 0 ? 0.72 : 0.32) : 0)
      const calfX = (s === balance ? 0.071 * rest : 0) + seat * 1.57 + Math.max(0, s * swing) * 0.72 + 0.12 * stride + (air ? 0.66 : 0)
      move(
        'Thigh' + key,
        thighX,
        rest * 0.12 * s,
        (s > 0 ? 0.061 : 0.051) * s + balance * rest * 0.03,
      )
      move('Calf' + key, calfX, 0, 0)
      move('Foot' + key, -(thighX + calfX) * (1 - seat * 0.65) + (air ? 0.38 : Math.max(0, -s * swing) * 0.22 * stride), 0, 0)
      move(
        'Arm' + key,
        (s > 0 ? (index ? 0.14 : -0.13) : index ? -0.08 : 0.12) * rest +
          s * swing * 0.65 -
          0.46 * seat -
          weaponPose * (s < 0 ? 1.04 : 0.21) -
          attack * (0.63 + skill * 0.18),
        0,
        s * ((s > 0 ? (index ? 0.19 : 0.09) : 0.15) * rest + 0.056 + 0.021 * breath + attack * 0.36),
      )
      move(
        'Elbow' + key,
        -0.12 - 0.64 * stride - 0.54 * seat - attack * 0.38 - rest * (s > 0 ? (index ? 0.39 : 0.18) : index ? 0.09 : 0.29),
        0,
        rest * (s > 0 ? (index ? -0.57 : -0.16) : -0.03),
      )
      for (const name of ['Lock', 'Ribbon', 'Silk']) {
        const id = name + key
        const [val, vel] = spring.get(id) || [0, 0]
        const target =
          name === 'Lock'
            ? 0.048 * sin(t * 2.5 + s)
            : 0.25 + stride * 0.48 + 0.141 * sin(2.72 * t + s + name.length) + 0.11 * attack + seat * 0.22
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
    grip.rotation.set(
      index ? 0.13 : 0.86 + attack * 2,
      0.17 + attack * 0.96,
      index ? -0.14 + rest * 0.46 : -0.35 + attack * 2,
    )
    const lift = motion.apply(heroState(speed, sit, attack, skill, show, air), dt)
    model.position.y = -0.006 + (model.position.y + 0.006) * (1 - Math.min(1, lift))
    face(t, dt, show || showcase)
    item.visible = seat < 0.5
  }
  return { model, pose, rig, item, source, motion, rejected }
}
export type Actor = Awaited<ReturnType<typeof actor>>
