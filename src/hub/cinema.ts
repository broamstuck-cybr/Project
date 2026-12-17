import { T, pi, type P } from './kit.ts'
import type { Actor } from './cast.ts'
const curve = (points: P[]) =>
  new T.CatmullRomCurve3(
    points.map((p) => new T.Vector3(...p)),
    false,
    'centripetal',
  )
// Every row is a timed mark, not arc length. Ease the final crane so the menu has zero entry velocity.
const lens = curve([
  [15.89, 1.48, 14.23],
  [15.72, 1.5, 14.52],
  [15.47, 1.54, 14.79],
  [15.27, 1.59, 15.01],
  [14.72, 1.73, 15.31],
  [13.84, 2.03, 15.4],
  [12.5, 2.43, 14.91],
  [9.25, 2.92, 13.77],
  [4.94, 3.41, 12.63],
  [-1.3, 3.02, 11.6],
  [-5.67, 2.45, 9.45],
  [-5.61, 2.41, 4.15],
  [-3.61, 1.84, 4.81],
  [0, 1.75, 5.57],
  [1.43, 1.79, 7.17],
  [0.54, 1.64, 10.63],
  [0.6, 1.49, 12.04],
  [0.42, 1.67, 13.23],
  [0.01, 2.1, 14.65],
  [0, 2.35, 15.12],
  [0, 2.53, 15.58],
])
const focus = curve([
  [6, 2.52, 5],
  [6.37, 2.81, 5],
  [6.96, 3.23, 5],
  [7.54, 3.6, 5],
  [7.68, 4.05, 4],
  [6.22, 4.74, 3],
  [4.3, 5.66, 2],
  [0, 5.68, 0],
  [-9, 4.01, 4],
  [-16, 3.1, 6],
  [-19, 2.43, 1],
  [-15, 3.91, -9],
  [-5, 4.07, -17],
  [9.42, 3.45, -7],
  [17, 3.28, -0.7],
  [10, 3.55, -4],
  [0, 3.57, -7],
  [0, 4.26, -9],
  [0, 5.21, -10],
  [0, 5.9, -11],
  [0, 5.43, -12],
])
export function cinematic(t: number, cam: T.PerspectiveCamera, team: Actor[]) {
  const u = T.MathUtils.clamp(t / 20, 0, 1),
    s = u < 0.95 ? u : 1 - 0.05 * (2 * ((1 - u) * 20) ** 2 - ((1 - u) * 20) ** 3)
  cam.position.copy(lens.getPoint(s))
  if (t > 20) cam.position.x += 0.3 * (1 - Math.cos((t - 20) * 0.175))
  const target = focus.getPoint(s)
  cam.lookAt(target)
  cam.fov = 49 + T.MathUtils.smoothstep(t, 3, 9) * 8 + 4 * T.MathUtils.smoothstep(t, 16, 20)
  cam.updateProjectionMatrix()
  team.forEach((c, i) => {
    c.root.visible = t < 7 ? !i : t >= 11.24
    if (!i && t < 8.35) {
      c.root.position.set(14.36, 0.015, 13.07)
      c.root.rotation.y = pi + 0.71
    } else {
      c.root.position.set(i ? 0.86 : -0.86, 0, 9.24)
      c.root.rotation.y = pi + (i ? 0.13 : -0.13)
    }
  })
}
