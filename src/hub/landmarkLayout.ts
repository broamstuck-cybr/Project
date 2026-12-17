import { Matrix4, Vector3 } from 'three'
import plan from '../data/hub_layout.json' with { type: 'json' }
import stages from '../data/stages.json' with { type: 'json' }

// Stage IDs are save keys. Filenames are independent of ordering and localized labels.
export const sites = ['rift', 'spire', 'pavilion', 'garden', 'forge', 'cafe', 'pergola'] as const
export type Site = typeof sites[number]
export const zones = stages.zones.map(zone => {
  const site = sites.find(id => id === zone.id)
  if (!site) throw Error('Missing zone blueprint')
  return { ...zone, ...plan[site].trigger }
})

export function siteFrame(id: Site) {
  const { x, z, yaw } = plan[id]
  return new Matrix4().makeRotationY(yaw).setPosition(x, 0, z)
}

// Arrays are shared by lantern instances, the baker and kinetic tracks. Rebinding an
// authored GLB marker must not create a duplicate emitter or touch gameplay coordinates.
type XYZ = [number, number, number]
const positions = new Map<string, XYZ>()
for (const id of sites) {
  const frame = siteFrame(id)
  for (const [name, local] of Object.entries(plan[id].sockets))
    positions.set(id + '/' + name, new Vector3().fromArray(local).applyMatrix4(frame).toArray())
}
export function socketPosition(id: Site, name: string): XYZ {
  const value = positions.get(id + '/' + name)
  if (!value) throw Error('Unknown landmark socket: ' + id + '/' + name)
  return value
}
