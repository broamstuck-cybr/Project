// The only trusted option keys, types and bounds come from this release's schema.
// A partial or obsolete save must never set renderer dimensions, inject HTML or block boot.
import { discipline } from './company.ts'
import { readEquipment, power } from './equipment.ts'
import { chapters } from './campaign.ts'
import schema from '../data/settings_schema.json' with { type: 'json' }
import roster from '../data/roster.json' with { type: 'json' }
import stages from '../data/stages.json' with { type: 'json' }

const rules = Object.values(schema).flatMap(group => Object.entries(group))
export const defaults = Object.fromEntries(rules.map(([key, rule]) => [key, rule[0]]))

function read(key: string): Record<string, unknown> {
  try {
    const result = JSON.parse(localStorage.getItem('sanctuary.' + key) ?? '{}')
    if (result && typeof result === 'object' && !Array.isArray(result)) return result
  } catch { /* Storage is optional, including when the browser blocks cookies. */ }
  return {}
}

export function cleanOptions(raw: Record<string, unknown>) {
  const out = { ...defaults } as Record<string, any>
  for (const [key, rule] of rules) {
    const value = raw[key]
    if (typeof rule[0] === 'number') {
      if (typeof value !== 'number' || !Number.isFinite(value)) continue
      const [, min, max, step] = rule as number[]
      if (value < min! || value > max!) continue
      out[key] = Number((min! + step! * Math.round((value - min!) / step!)).toFixed(5))
    } else if (typeof rule[0] === 'boolean' && typeof value === 'boolean') out[key] = value
    else if (typeof value === 'string' && (rule as unknown[]).includes(value)) out[key] = value
  }
  return out
}

const integer = (n: unknown) => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 && n <= 2 ** 31 - 1 ? n : 0
export function cleanSave(raw: Record<string, unknown>) {
  const upgrades = Array.isArray(raw.upgrades) ? raw.upgrades : []
  const places = Array.isArray(raw.found) ? raw.found : []
  const clears = integer(raw.clears), completed = integer(raw.completed)
  // WHY: Earlier saves counted replays of the only available encounter.
  const valid = completed > 0 && completed <= Math.min(clears, chapters.length)
  const journey = {
    completed: valid ? completed : Math.min(clears, 1),
    found: [...new Set<number>(places.filter(i => Number.isInteger(i) && i >= 0 && i < stages.zones.length))],
  }
  return {
    ...journey,
    gear: readEquipment(raw.gear, journey),
    coins: integer(raw.coins), shards: integer(raw.shards), xp: integer(raw.xp), clears,
    upgrades: roster.heroes.map((_, i) => integer(upgrades[i])),
  }
}
const options = read('options')
if (options.Language === undefined && new URLSearchParams(globalThis.location?.search).get('lang') === 'vi')
  options.Language = 'Tiếng Việt'
export const settings = cleanOptions(options)
export const save = cleanSave(read('state'))
export function store() {
  try {
    localStorage.setItem('sanctuary.options', JSON.stringify(settings))
    if (settings['Save progress']) localStorage.setItem('sanctuary.state', JSON.stringify(save))
    return true
  } catch {
    // Keep playing this session without overwriting a previous valid save.
    return false
  }
}

export const level = () => 1 + roster.progression.filter(x => x <= save.xp).length

// The authored ranges are in encounter units. Scale each class against its
// original basic attack so a 110-unit blade reaches 2.2 m and a 620-unit bow
// reaches 10 m. Give close-range special attacks their existing lunge reach.
export function moveFor(actor: number, slot: number) {
  const hero = roster.heroes[actor]!
  const move = slot ? hero.skills[slot - 1]! : hero.basic
  const reach = hero.archetype === 'ranged' ? move.distance / 62 : move.distance * (slot ? 0.041 : 0.02)
  const damage = (move.baseATK + move.growth * save.upgrades[actor]!) * (slot ? 1 : 10)
  const attack = damage * discipline(actor, slot)
  const bonus = slot ? attack * power(save.gear, actor, 'ember') / 100 : power(save.gear, actor, 'leaf')
  return {
    reach: reach + power(save.gear, actor, 'lens'),
    damage: Math.round(attack + bonus),
    cd: Number((move.cd * (1 - power(save.gear, actor, 'sand') / 100)).toFixed(2)),
  }
}
