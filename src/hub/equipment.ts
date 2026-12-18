import { hasShopRelic } from './shop.ts'

export const relics = [
  { id: 'pearl', en: 'Mirror Pearl', vi: 'Châu Hồ Gương', chapter: 0, values: [30, 20, 12] },
  { id: 'ember', en: 'Lantern Ember', vi: 'Hỏa Đăng', chapter: 1, values: [12, 18, 24] },
  { id: 'star', en: 'Polar Compass', vi: 'La Bàn Sao', chapter: 2, values: [20, 30, 40] },
  { id: 'leaf', en: 'Copper Leaf', vi: 'Lá Đồng', zone: 3, values: [3, 5, 7] },
  { id: 'lens', en: 'Moon Lens', vi: 'Kính Trăng', zone: 1, values: [.5, .8, 1.1] },
  { id: 'sand', en: 'Tideglass', vi: 'Cát Thủy Triều', zone: 5, values: [8, 12, 16] },
] as const
export type Relic = typeof relics[number]
type Key = Relic['id']
type Journey = { found: number[], completed: number }
type Equipment = { slots: (Key | null)[], ranks: Partial<Record<Key, number>> }
type Inventory = Journey & { gear: Equipment, coins: number, shards: number }

export function collected(journey: Journey, relic: Relic) {
  return ('zone' in relic ? journey.found.includes(relic.zone) : journey.completed > relic.chapter) || hasShopRelic(relic.id)
}

// WHY: Existing saves already record first visits and victories. Deriving ownership keeps replays idempotent.
export function readEquipment(raw: unknown, journey: Journey): Equipment {
  const saved = raw && typeof raw === 'object' ? raw as Partial<Equipment> : {}
  const slots = Array.isArray(saved.slots) ? saved.slots : []
  const gear: Equipment = { slots: [null, null], ranks: {} }
  for (const relic of relics) {
    if (!collected(journey, relic)) continue
    const role = slots.indexOf(relic.id)
    if (role === 0 || role === 1) gear.slots[role] = relic.id
    const rank = saved.ranks?.[relic.id]
    if (rank === 2 || rank === 3) gear.ranks[relic.id] = rank
  }
  return gear
}

export function equip(bag: Inventory, role: number, relic: Relic) {
  if ((role !== 0 && role !== 1) || !collected(bag, relic)) return false
  const slots = bag.gear.slots
  if (slots[1-role] === relic.id) slots[1-role] = null
  slots[role] = slots[role] === relic.id ? null : relic.id
  return true
}

const costs = [{ coins: 65, shards: 1 }, { coins: 140, shards: 2 }]
export const rankOf = (gear: Equipment, relic: Relic) => gear.ranks[relic.id] ?? 1
export const forgePrice = (gear: Equipment, relic: Relic) => costs[rankOf(gear, relic)-1]

export function reforge(bag: Inventory, relic: Relic) {
  const price = forgePrice(bag.gear, relic)
  if (!price || !collected(bag, relic) || bag.coins < price.coins || bag.shards < price.shards) return false
  bag.coins -= price.coins
  bag.shards -= price.shards
  bag.gear.ranks[relic.id] = rankOf(bag.gear, relic) + 1
  return true
}

export function power(gear: Equipment, role: number, key: Key) {
  if (gear.slots[role] !== key) return 0
  const relic = relics.find(item => item.id === key)!
  return relic.values[rankOf(gear, relic)-1]!
}
