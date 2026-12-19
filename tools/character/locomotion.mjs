import * as T from 'three'
import { bake, leg, rotation, sides } from './poses.mjs'

const { sin, cos, PI } = Math
const tau = 2 * PI
const vector = (...v) => new T.Vector3(...v)
const smooth = (x, a, b) => T.MathUtils.smoothstep(x, a, b)
for (const [name, duration, count, speed, contact] of [
  ['Walk', 1.05, 126, 1.18, 0.56],
  ['Run', 0.68, 82, 4.4, 0.22],
]) {
  const run = name === 'Run'
  // In-place clips assume forward root travel at speed metres per second.
  // Hold heel or toe fixed during roll, then return with matching endpoint velocities.
  function ankle(p, s) {
    const u = Math.max(0, (p - contact) / (1 - contact))
    const swing = run ? sin(PI*u)**1.5 : sin(PI*u)**2
    const stride = duration*speed
    const H = stride*contact/2
    // Match ground velocity at both ends. Localise the sprint kick to early recovery.
    const recovery = u * (1-u)
    const z = H - stride*p + stride*smooth(u,0,1)
      + (run ? 1.24 * recovery**2 * (1-2*u) * 5 - .025 : 0)
    const pitch = -(run ? 0.07 : 0.19)*(1-smooth(p,0,0.12))
      + (run ? 0.79 : 0.43)*smooth(p,contact*0.64,contact)*(1-smooth(u,0.16,0.83))
      - (run ? 0.07 : 0.19)*smooth(u,0.72,1)
    const pivot = pitch < 0 ? -0.052 : 0.15
    const lift = run ? (.28 + .069*cos(PI*u)) * smooth(u,0,.29) * (1-smooth(u,.59,1)) : swing*0.064
    const target = vector(s*((run ? 0.067 : 0.036)+0.022*swing),
      0.125*cos(pitch)+pivot*sin(pitch)+lift,
      z+pivot*(1-cos(pitch))-0.125*sin(pitch))
    return { target, pitch }
  }
  let maxError = 0
  await bake(name, duration, count, (pose, phase) => {
    const a = tau*phase
    const sway = sin(a-0.21) + .07*sin(3*a-.64)
    const yaw = -(run ? 0.122 : 0.103)*cos(a)
    const roll = (run ? 0.038 : 0.065)*sway
    const lean = run ? 0.207 : 0.028
    const base = vector((run ? 0.017 : 0.031)*sway,
      run ? 0.875-0.034*cos(2*a-1.75) : 0.922-0.016*cos(2*a-0.36),
      (run ? .009 : .014)*sin(2*a-0.48))
    const pelvis = rotation(0,yaw,roll)
    pose('Hips', pelvis)
    const spineQ = rotation(lean*0.47,-yaw*0.89,-roll*0.71)
    const chestQ = rotation(lean*0.53,-yaw*1.19,-roll*0.62)
    pose('Spine', spineQ)
    pose('Chest', chestQ)
    const upright = pelvis.clone().multiply(spineQ).multiply(chestQ).invert()
    const neckQ = new T.Quaternion().slerp(upright,0.55)
    pose('Neck',neckQ)
    pose('Head',neckQ.clone().invert().multiply(upright).multiply(rotation(0.012*sin(2*a))))
    for (const [side,s] of sides) {
      const swing = s*cos(a-.14)
      const trailing = s*cos(a-.49)
      const wrist = s*cos(a-.82)
      pose('Arm'+side, (run ? .39 : .078) + (run ? .64 : .34)*swing,
        -s*(.11 - .084*swing), s*((run ? .31 : .215) + .045*trailing))
      pose('Elbow'+side, (run ? -1.21 : -.29) + (run ? .28 : .105)*trailing, -.08*s, -.045*s)
      pose('Hand'+side, .032 + (run ? .104 : .067)*wrist, s*(.09 + .055*trailing), -s*(.101 + .045*wrist))
      const {target,pitch} = ankle((phase+(s<0 ? 0.5 : 0))%1,s)
      maxError = Math.max(maxError, leg(pose, side, s, pelvis, base, target, pitch))
    }
    return base
  }, true)
  console.log(name, 'max ankle error (m)', maxError)
}
