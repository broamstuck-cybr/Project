import { T, pi, type P } from './kit.ts'
import type { Actor } from './cast.ts'
const curve = (points: P[]) =>
  new T.CatmullRomCurve3(
    points.map((p) => new T.Vector3(...p)),
    false,
    'centripetal',
  )
// Three uninterrupted takes with matched directions at the editorial cuts.
const takes = [
  {
    start: 0,
    duration: 7,
    lens: curve([
      [15.89, 1.48, 14.23],
      [15.49, 1.56, 14.76],
      [14.81, 1.67, 15.32],
      [13.8, 1.94, 15.4],
      [11.7, 2.32, 14.6],
    ]),
    focus: curve([
      [6, 2.65, 5],
      [6.96, 3.14, 5],
      [7.54, 4.03, 4],
      [6.22, 4.74, 3],
      [2.71, 6.2, 1],
    ]),
  },
  {
    start: 7,
    duration: 7,
    lens: curve([
      [-3.1, 2.1, 11.85],
      [-5.52, 2.2, 9.78],
      [-5.7, 2.41, 5.18],
      [-3.61, 1.76, 4.81],
      [-0.37, 1.35, 5.54],
      [1.41, 1.62, 6.4],
    ]),
    focus: curve([
      [-20, 2.55, 7.55],
      [-19, 2.91, 1],
      [-15, 3.95, -9],
      [-5, 4.8, -17],
      [8.92, 3.98, -7],
      [17, 3.31, -0.7],
    ]),
  },
  {
    start: 14,
    duration: 6,
    lens: curve([
      [0.39, 1.26, 11.47],
      [0.34, 1.32, 12.2],
      [0.22, 1.57, 13.41],
      [0.02, 2.01, 14.7],
      [0, 2.41, 15.2],
      [0, 2.53, 15.58],
    ]),
    focus: curve([
      [0, 3.14, -7],
      [0, 3.67, -8],
      [0, 4.28, -9],
      [0, 5.09, -10],
      [0, 5.3, -11],
      [0, 5.43, -12],
    ]),
  },
]
export function cinematic(t: number, cam: T.PerspectiveCamera, team: Actor[]) {
  const take = takes[t < 7 ? 0 : t < 14 ? 1 : 2]!
  const u = T.MathUtils.clamp((t - take.start) / take.duration, 0, 1)
  const s = t < 14 ? u : 1 - (1 - u) ** 1.65
  cam.position.copy(take.lens.getPoint(s))
  if (t > 20) cam.position.x += 0.3 * (1 - Math.cos((t - 20) * 0.175))
  cam.lookAt(take.focus.getPoint(s))
  cam.fov = 50 + T.MathUtils.smoothstep(t, 2, 7) * 7 + 5 * T.MathUtils.smoothstep(t, 14, 19.6)
  cam.updateProjectionMatrix()
  team.forEach((c, i) => {
    c.root.visible = t < 7 ? !i : t >= 14
    if (!i && t < 7) {
      c.root.position.set(14.36, 0.015, 13.07)
      c.root.rotation.y = pi + 0.71
    } else {
      c.root.position.set(i ? 0.86 : -0.86, 0, 9.24)
      c.root.rotation.y = pi + (i ? 0.13 : -0.13)
    }
  })
}
