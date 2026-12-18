import { writeFileSync } from 'node:fs'
import * as T from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'

globalThis.FileReader ??= class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer()
    this.onloadend()
  }
}
const root = new T.Group()
function joint(parent, name, x, y, z = 0) {
  const bone = new T.Bone()
  bone.position.set(x, y, z)
  bone.name = name
  parent.add(bone)
  return bone
}
const hips = joint(root, 'Hips', 0, 1)
const spine = joint(hips, 'Spine', 0, 0.1)
const chest = joint(spine, 'Chest', 0, 0.18)
joint(joint(chest, 'Neck', 0, 0.17), 'Head', 0, 0.095)
for (const [side, s] of [
  ['L', 1],
  ['R', -1],
]) {
  const arm = joint(chest, 'Arm' + side, s * 0.155, 0.135)
  joint(joint(arm, 'Elbow' + side, 0, -0.255), 'Hand' + side, 0, -0.245)
  const thigh = joint(hips, 'Thigh' + side, s * 0.083, -0.04)
  joint(joint(thigh, 'Calf' + side, 0, -0.4), 'Foot' + side, 0, -0.435)
}
// WHY: Match the 1-triangle anchor convention of the other animation clips; heroLoader strips meshes at runtime.
const anchor = new T.BufferGeometry()
anchor.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 0.001, 0, 0, 0, 0.001, 0], 3))
const marker = new T.Mesh(anchor, new T.MeshStandardMaterial())
marker.name = 'Anchor'
root.add(marker)
const exporter = new GLTFExporter()

const { sin, cos, PI, acos, atan2, hypot } = Math
const tau = 2 * PI
const vector = (...v) => new T.Vector3(...v)
const rotation = (x, y = 0, z = 0) => new T.Quaternion().setFromEuler(new T.Euler(x, y, z, 'YXZ'))
const smooth = (x, a, b) => T.MathUtils.smoothstep(x, a, b)
for (const [name, duration, count, speed, contact] of [
  ['Walk', 1.05, 126, 1.18, 0.56],
  ['Run', 0.68, 82, 4.4, 0.22],
]) {
  const run = name === 'Run'
  const times = [], positions = [], tracks = new Map()
  function pose(id, q) {
    if (!tracks.has(id)) tracks.set(id, [])
    tracks.get(id).push(...q.toArray())
  }
  // In-place clips assume forward root travel at speed metres per second.
  // Hold heel or toe fixed during roll, then return with matching endpoint velocities.
  function ankle(p, s) {
    const u = Math.max(0, (p - contact) / (1 - contact))
    const swing = run ? sin(PI*u)**1.5 : sin(PI*u)**2
    const stride = duration*speed
    const H = stride*contact/2
    const m = -stride*(1-contact)*0.45
    const z = run
      ? (p <= contact
          ? H - stride*p
          : (2*u**3 - 3*u**2 + 1)*(-H) + (u**3 - 2*u**2 + u)*m + (-2*u**3 + 3*u**2)*H + (u**3 - u**2)*m) - 0.025
      : stride*(contact/2 - p + smooth(u, 0, 1))
    const pitch = -(run ? 0.07 : 0.19)*(1-smooth(p,0,0.12))
      + (run ? 0.79 : 0.43)*smooth(p,contact*0.64,contact)*(1-smooth(u,0.16,0.83))
      - (run ? 0.07 : 0.19)*smooth(u,0.72,1)
    const pivot = pitch < 0 ? -0.052 : 0.15
    const lift = run ? 0.24 * Math.sqrt(Math.max(0, sin(PI*u))) : swing*0.064
    const target = vector(s*((run ? 0.067 : 0.036)+0.022*swing),
      0.125*cos(pitch)+pivot*sin(pitch)+lift,
      z+pivot*(1-cos(pitch))-0.125*sin(pitch))
    return { target, pitch }
  }
  let maxError = 0
  for (let i=0; i<=count; i++) {
    times.push(duration*i/count)
    const phase = (i%count)/count
    const a = tau*phase
    const sway = sin(a-0.21)
    const yaw = -(run ? 0.122 : 0.103)*cos(a)
    const roll = (run ? 0.038 : 0.065)*sway
    const lean = run ? 0.165 : 0.022
    const base = vector((run ? 0.017 : 0.031)*sway,
      run ? 0.875-0.034*cos(2*a-1.75) : 0.922-0.016*cos(2*a-0.36),
      0.009*sin(2*a-0.48))
    const pelvis = rotation(0,yaw,roll)
    positions.push(...base.toArray())
    pose('Hips', pelvis)
    const spineQ = rotation(lean*0.47,-yaw*0.84,-roll*0.65)
    const chestQ = rotation(lean*0.53,-yaw*1.05,-roll*0.52)
    pose('Spine', spineQ)
    pose('Chest', chestQ)
    const upright = pelvis.clone().multiply(spineQ).multiply(chestQ).invert()
    const neckQ = new T.Quaternion().slerp(upright,0.55)
    pose('Neck',neckQ)
    pose('Head',neckQ.clone().invert().multiply(upright).multiply(rotation(0.012*sin(2*a))))
    for (const [side,s] of [['L',1],['R',-1]]) {
      const swing = s*cos(a-0.17)
      pose('Arm'+side,rotation((run ? 0.38 : 0.07)+(run ? 0.52 : 0.32)*swing,
        -s*0.09,s*(run ? 0.32 : 0.23)))
      pose('Elbow'+side,rotation((run ? -1.17 : -0.21)+(run ? 0.24 : 0.078)*swing))
      pose('Hand'+side,rotation(-0.089+0.035*s*sin(a),s*0.084,-s*0.096))
      const {target,pitch} = ankle((phase+(s<0 ? 0.5 : 0))%1,s)
      const origin = vector(s*0.083,-0.04,0).applyQuaternion(pelvis).add(base)
      const d = target.clone().sub(origin)
      const length = d.length()
      const knee = acos(T.MathUtils.clamp((length**2-0.4**2-0.435**2)/(2*0.4*0.435),-1,1))
      const thigh = new T.Quaternion().setFromEuler(new T.Euler(
        atan2(-d.z,hypot(d.x,d.y))-atan2(0.435*sin(knee),0.4+0.435*cos(knee)),
        0,atan2(d.x,-d.y),'ZXY'))
      const calf = rotation(knee)
      pose('Thigh'+side,pelvis.clone().invert().multiply(thigh))
      pose('Calf'+side,calf)
      const shin = thigh.clone().multiply(calf)
      pose('Foot'+side,shin.clone().invert().multiply(rotation(pitch)))
      const solved = origin.add(vector(0,-0.4,0).applyQuaternion(thigh))
        .add(vector(0,-0.435,0).applyQuaternion(shin))
      maxError = Math.max(maxError,solved.distanceTo(target))
    }
  }
  console.log(name,'max ankle error (m)',maxError)
  const clip = new T.AnimationClip(name,-1,[
    new T.VectorKeyframeTrack('Hips.position',times,positions),
    ...Array.from(tracks,([id,q])=>new T.QuaternionKeyframeTrack(id+'.quaternion',times,q)),
  ])
  const bytes = await exporter.parseAsync(root,{binary:true,animations:[clip]})
  writeFileSync(new URL('../../public/models/animations/'+name+'.glb',import.meta.url),new Uint8Array(bytes))
}
