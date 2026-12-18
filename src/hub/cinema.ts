import { T, pi, type P } from './kit.ts'
import type { Actor } from './cast.ts'

const curve = (points: P[]) =>
  new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)), false, 'centripetal')

const takes = [
  {
    start: 0, duration: 7, from: 67, to: 63,
    lens: curve([
      [-21.603, 1.35, 6.986], [-21.71, 1.384, 6.16], [-21.868, 1.45, 5.25],
      [-22.006, 1.51, 4.25], [-21.992, 1.59, 3.315],
    ]),
    focus: curve([
      [-19.556, 2.84, -1.813], [-19.8, 2.9, -2.11], [-19.941, 2.91, -2.37],
      [-19.97, 2.813, -2.52], [-19.977, 2.68, -2.677],
    ]),
  },
  {
    start: 7, duration: 7, from: 44, to: 48,
    lens: curve([
      [-3.55, .72, 7.12], [-2.63, .847, 6.81], [-1.64, 1.21, 6.52],
      [-0.64, 1.64, 6.35], [0.19, 1.76, 6.22],
    ]),
    focus: curve([
      [-14.91, 1.32, -15.6], [-11.62, 2.16, -15.76], [-8.95, 3.69, -15.51],
      [-6.36, 4.88, -14.83], [-4.34, 4.94, -14.22],
    ]),
  },
  {
    start: 14, duration: 6, from: 52, to: 63,
    lens: curve([
      [0.42, 1.17, 12.94], [0.34, 1.22, 13.19], [0.24, 1.32, 13.54],
      [0.15, 1.43, 13.92], [0.06, 1.52, 14.19], [0, 1.55, 14.35],
    ]),
    focus: curve([
      [-3.44, 2.97, -14.6], [-2.89, 3.08, -13.93], [-2.14, 3.18, -13.2],
      [-1.26, 3.25, -12.61], [-0.52, 3.31, -12.24], [0, 3.37, -12],
    ]),
  },
]
export const openingLens = takes[0]!.lens.getPointAt(0)
export const titleLens = takes[2]!.lens.getPointAt(1)
export const introLenses = takes.flatMap((t) => [t.lens.getPointAt(0), t.lens.getPointAt(0.5), t.lens.getPointAt(1)])
const target = new T.Vector3()
export function takeIndex(t: number) {
  return t < 7 ? 0 : t < 14 ? 1 : 2
}
export function cinematic(t: number, cam: T.PerspectiveCamera, team: Actor[]) {
  const i = takeIndex(t)
  const take = takes[i]!
  const u = T.MathUtils.clamp((t - take.start) / take.duration, 0, 1)
  const s = i === 2 ? 1 - (1 - u) ** 1.72 : u + 0.31 * u * (1 - u) * (2 * u - 1)
  take.lens.getPointAt(s, cam.position)
  cam.lookAt(take.focus.getPointAt(s, target))
  cam.fov = T.MathUtils.lerp(take.from, take.to, T.MathUtils.smoothstep(u, 0, 1))
  cam.updateProjectionMatrix()
  team.forEach((actor, j) => {
    actor.root.visible = i === 2
    if (i !== 2) return
    actor.root.position.set(j ? -0.49 : -1.72, 0, j ? 9.34 : 9.08)
    actor.root.rotation.y = pi + (j ? 0.23 : -0.16)
  })
}
