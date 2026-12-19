import * as T from 'three'
import { bake, leg, rotation, sides } from './poses.mjs'

// Source frames at 60 Hz. The game samples these takes by normalized combat time.
const attacks = [
  { frames: 45, start: 13, end: 22, wind: .42, sweep: .64, depth: .055, step: .12 },
  { frames: 48, start: 11, end: 24, wind: -.34, sweep: -.41, depth: .166, step: .262 },
  { frames: 54, start: 16, end: 32, wind: .59, sweep: .83, depth: .084, step: .15 },
  { frames: 70, start: 21, end: 38, wind: .78, sweep: 1.04, depth: .208, step: .21 },
]
for (const [index, { frames, start, end, wind, sweep, depth, step }] of attacks.entries()) {
  const thrust = index === 1, leap = index === 2, burst = index === 3
  await bake('Skill' + (index + 1), frames / 60, frames, (pose, t, i) => {
    const ease = (a, b) => T.MathUtils.smoothstep(i, a, b)
    // Uncoil from the centre. The wrist crests last, then carries past the hit.
    const coil = ease(0, start - 3) * (1 - ease(start - 3, end - 2))
    const drive = lag => ease(start - 5 + lag, end - 5 + lag) * (1 - ease(end + 1 + lag, frames))
    const hips = drive(0), chest = drive(2), arm = drive(4), wrist = drive(6)
    const recoil = ease(end - 2, end + 5) * (1 - ease(end + 5, frames - 2))
    const rise = leap ? ease(6, 22) * (1 - ease(27, 47)) : 0
    const absorb = leap ? ease(37, 47) * (1 - ease(47, 54)) : 0
    const gather = (burst ? .162 : .073) * coil
    const sink = leap ? depth * absorb : depth * (burst ? recoil : hips)
    const twist = wind * coil - sweep * hips
    const pelvis = rotation(.055 * coil, twist, -.068 * hips + .039 * coil)
    const base = new T.Vector3(.035 * hips - .027 * coil, .975 - gather - sink + .345 * rise, 0)
    pose('Hips', pelvis)
    const lean = (thrust ? .31 : .138) * chest + .13 * absorb
    pose('Spine', .115 * coil + lean - .21 * rise, .34 * twist, .052 * recoil)
    pose('Chest', -.062 * coil + .38 * lean, .24 * wind * coil - .28 * sweep * chest, -.087 * rise)
    pose('Neck', -.41 * lean, -.58 * twist, .033 * hips)
    pose('Head', -.52 * lean - .083 * coil + .11 * rise, -.48 * twist + .13 * sweep * recoil, -.054 * coil)

    const reach = thrust ? 1.47 : leap ? 1.95 : burst ? 1.32 : 1.16
    pose('ArmR', .12 + .29 * coil - reach * arm - .21 * recoil,
      -.23 * coil + .18 * chest, -.26 - (burst ? 1.04 : .61) * coil - (thrust ? .055 : .48) * arm)
    pose('ElbowR', -.34 - .84 * coil + .19 * arm - .34 * recoil, .14 * coil, .072 * wrist)
    pose('HandR', .068 - .28 * coil + .19 * wrist - .145 * recoil, .19 * wrist, .095 - .22 * wrist)
    pose('ArmL', -.09 - .96 * coil + (thrust ? .84 : .42) * arm - .24 * rise,
      .16 * coil, .286 + .24 * coil + (leap ? 1.08 : burst ? .92 : .64) * chest)
    pose('ElbowL', -.37 - .34 * coil + .14 * arm - .28 * recoil, -.15 * arm, -.095 * coil)
    pose('HandL', .083 + .17 * wrist, -.15 * coil + .124 * wrist, -.086 - .14 * arm)
    for (const [side, s] of sides) {
      if (leap) {
        const bend = .39 + .56 * coil + (.68 + s * .39) * rise + .58 * absorb
        pose('Thigh' + side, -.52 * bend - s * (.086 + .62 * rise), .12 * s, s * (.113 + .18 * rise))
        pose('Calf' + side, bend)
        pose('Foot' + side, -.48 * bend + s * .086 + (.68 + s * .31) * rise)
      } else {
        const advance = ease(start - 6, end - 3) * (1 - ease(end + 4, frames))
        const lift = (s > 0 ? .054 : .023) * Math.sin(Math.PI * advance)**2
        const target = new T.Vector3(s * (.102 + .066 * advance), .125 + lift, s * (.05 + step * advance))
        leg(pose, side, s, pelvis, base, target, 0, s * .14 + twist * .39)
      }
    }
    return base
  })
}
