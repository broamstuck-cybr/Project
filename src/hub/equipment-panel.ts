import { chapters } from './campaign.ts'
import { collected, equip, forgePrice, rankOf, reforge, relics, type Relic } from './equipment.ts'
import type { Game } from './game.ts'
import { zones } from './landmarkLayout.ts'
import { save, settings, store } from './state.ts'
import './equipment.css'

const tr = (en: string, vi: string) => settings.Language === 'Tiếng Việt' ? vi : en
const name = (r: Relic) => tr(r.en, r.vi)
const roleName = (slot: number) => slot ? tr('Bow', 'Cung') : tr('Sword', 'Kiếm')
const weapon = (slot: number) => slot ? tr('Celestial Recurve', 'Cung Thiên Tinh') : tr('Runic Katana', 'Kiếm Phù Văn')
const numerals = ['I','II','III']
const paths = {
  map: 'M2 6L9 3 15 6 22 3v15l-7 3-6-3-7 3ZM9 3v15m6-12v15',
  sword: 'M6 14L17 3l4-1-1 5-11 11M3 12l9 9M7 17l-4 4M10 14l7-7',
  bow: 'M3 3Q19 3 21 21L3 3ZM3 21L16 8m-5 0h5v5M4 16l-1 5 5-1',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  hammer: 'M4 6l4-4 7 7-4 4zM14 7l3-3 4 4-3 3M9 11l-7 8 3 3 8-9M12 20h10',
}
const svg = (symbol: keyof typeof paths) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"
  stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[symbol]}"/></svg>`

const jewels = {
  pearl: ['#8edbd5', `<path d="M9 23Q8 40 32 56Q56 40 55 23L32 9Z" fill="url(#enamel)"/>
    <path d="M9 23l11 6 12 27 12-27 11-6M20 29l12-20 12 20" fill="none"/>
    <circle cx="32" cy="30" r="13" fill="url(#pearl)"/><circle cx="28" cy="25" r="3" fill="#fff"/>`],
  ember: ['#ffa36b', `<path d="M32 4C37 18 54 21 49 40Q45 54 31 55Q11 50 14 35Q15 30 22 22L24 33Q36 23 32 4Z" fill="url(#enamel)"/>
    <path d="M31 53Q17 46 34 28Q36 38 41 39Q42 48 31 53Z" fill="#ffdf92"/>
    <path d="M9 37Q10 54 32 59Q54 54 55 37M32 39L28 46 32 52 36 46Z"/>`],
  star: ['#ffda82', `<circle cx="32" cy="32" r="21" fill="#182936"/><circle cx="32" cy="32" r="17" fill="none" stroke-dasharray="2 3"/>
    <path d="M32 3L37 25 52 13 40 28 61 32 40 36 51 51 36 40 32 61 28 40 13 51 24 36 3 32 24 28 13 13 27 25Z" fill="url(#enamel)"/>
    <path d="M32 5V59M5 32H59"/><path d="M32 23L39 32 32 41 25 32Z" fill="#fff2b8"/>`],
  leaf: ['#abd59a', `<path d="M51 5C49 31 55 54 20 49C7 33 14 17 51 5Z" fill="url(#enamel)"/>
    <path d="M11 57L49 8M20 47L17 30M28 36L25 21M37 26L37 15M25 41L43 38M34 30L46 27"/>
    <path d="M14 17l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#ffe3a4"/>`],
  lens: ['#95c7ff', `<path d="M31 6a24 24 0 1 0 25 33Q26 44 31 6Z" fill="url(#enamel)"/>
    <circle cx="34" cy="29" r="15" fill="url(#pearl)"/><ellipse cx="34" cy="29" rx="8" ry="15" fill="none"/>
    <path d="M14 29H55M43 8l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#ffedc9"/>`],
  sand: ['#efb8a5', `<path d="M14 10H50V14H14ZM14 50H50V54H14Z" fill="#dba960"/>
    <path d="M18 14Q20 26 30 32Q19 39 18 50H46Q44 39 34 32Q45 25 46 14Z" fill="url(#enamel)"/>
    <path d="M15 16V48M49 16V48M23 22h18L32 31ZM21 49l11-7 11 7Z" fill="#ffe6b3"/>
    <path d="M32 33v8" stroke-dasharray="2 2"/>`],
} as const

function jewel(relic: Relic, prefix: string) {
  const [tint, art] = jewels[relic.id]
  return `<svg class="jewel" viewBox="0 0 64 64" fill="none" stroke="#f6d6a0" stroke-width="1.4"
      stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
    <defs>
      <linearGradient id="${prefix}-enamel" x2="85%" y2="100%">
        <stop stop-color="#ffedc5"/><stop offset=".4" stop-color="${tint}"/><stop offset=".49" stop-color="${tint}"/>
        <stop offset=".52" stop-color="${tint}" stop-opacity=".6"/><stop offset="1" stop-color="#152730"/>
      </linearGradient>
      <radialGradient id="${prefix}-pearl" cx=".32" cy=".26" r=".78">
        <stop stop-color="#fff"/><stop offset=".52" stop-color="${tint}"/><stop offset="1" stop-color="#295766"/>
      </radialGradient>
    </defs>${art.replaceAll('url(#','url(#'+prefix+'-')}</svg>`
}

function effect(item: Relic, rank: number) {
  const v = item.values[rank-1]
  switch (item.id) {
    case 'pearl': return tr(`Blocks one hit every ${v}s`, `Đỡ một đòn mỗi ${v} giây`)
    case 'leaf': return tr(`Basic damage +${v}`, `Đánh thường +${v} sát thương`)
    case 'ember': return tr(`Skill damage +${v}%`, `Sát thương kỹ năng +${v}%`)
    case 'star': return tr(`Boss damage +${v}%`, `Sát thương lên trùm +${v}%`)
    case 'lens': return tr(`Attack range +${v} m`, `Tầm đánh +${v} m`)
    case 'sand': return tr(`Skill cooldown −${v}%`, `Thời gian hồi chiêu −${v}%`)
  }
}

function selected(g: Game) {
  return relics[g.tab] ?? relics.find(r => r.id === save.gear.slots[g.page])
    ?? relics.filter(r => collected(save, r)).at(-1) ?? relics[0]
}

function controls(g: Game, item: Relic) {
  if (g.wave >= 0) return `<p>${tr('Change relics outside battle.', 'Đổi báu vật sau trận.')}</p>`
  if (!collected(save, item)) {
    const action = 'chapter' in item ? tr('Campaign', 'Chiến dịch') : tr('Travel', 'Đến ngay')
    return `<button class="relic-gold" data-action="gear-hunt">${action}</button>`
  }
  const owner = save.gear.slots.indexOf(item.id)
  const label = owner === g.page ? tr('Remove', 'Tháo') : owner < 0
    ? tr('Equip', 'Trang bị') : tr('Move to ', 'Chuyển sang ') + roleName(g.page)
  const price = forgePrice(save.gear, item)
  const afford = price && save.coins >= price.coins && save.shards >= price.shards
  const forge = g.near === 4
  const upgrade = forge ? tr('Refine', 'Rèn') : tr('Visit forge', 'Đến lò rèn')
  return `<button class="relic-gold" data-action="gear-equip">${label}</button>
    ${price ? `<button data-action="gear-forge" ${forge && !afford ? 'disabled' : ''}>
      ${svg('hammer')}<span>${upgrade}<b>◈ ${price.coins} &nbsp; ✧ ${price.shards}</b></span></button>` : ''}`
}

export function equipmentPanel(g: Game) {
  const item = selected(g)
  const owned = collected(save, item)
  const rank = rankOf(save.gear, item)
  const where = 'zone' in item ? zones[item.zone]! : chapters[item.chapter]!
  const source = 'zone' in item ? tr('Visit ', 'Ghé ') : tr('Clear ', 'Vượt ải ')
  const count = relics.filter(r => collected(save, r)).length
  const roles = save.gear.slots.map((id, i) => {
    const held = relics.find(r => r.id === id)
    return `<button data-action="gear-role${i}" aria-pressed="${g.page === i}">
      ${svg(i ? 'bow' : 'sword')}<span>${weapon(i)} +${save.upgrades[i]}
      <b>${held ? name(held) : tr('Empty slot','Chưa đeo')}</b></span></button>`
  }).join('')
  const grid = relics.map((r, i) => {
    const found = collected(save, r)
    const worn = save.gear.slots.indexOf(r.id)
    const badge = !found ? svg('lock') : worn >= 0 ? svg(worn ? 'bow' : 'sword') : numerals[rankOf(save.gear,r)-1]
    const status = !found ? tr('Not found', 'Chưa có') : worn >= 0 ? roleName(worn) : tr('Owned','Đã có')
    return `<button data-action="gear${i}" aria-label="${name(r)} · ${status}" title="${name(r)} · ${status}"
      aria-pressed="${r === item}" class="${found ? '' : 'missing'}" style="--tint:${jewels[r.id][0]}">
      ${jewel(r,'slot'+i)}<span>${badge}</span></button>`
  }).join('')
  const next = rank < 3 ? effect(item, rank+1) : tr('Fully refined','Đã rèn tối đa')
  const owner = save.gear.slots.indexOf(item.id)
  const status = owner < 0 ? tr('Available', 'Đã có') : tr('Equipped', 'Đang đeo') + ' · ' + roleName(owner)
  return `<div class="relics">
    <div class="relic-bar"><span>${tr('Relics','Báu vật')} &nbsp; ${count} / ${relics.length}</span>
      <span>◈ ${save.coins} &nbsp; ✧ ${save.shards}</span>
      ${g.wave < 0 ? `<button data-action="map" aria-label="${tr('Map','Bản đồ')}" title="${tr('Map','Bản đồ')}">${svg('map')}</button>` : ''}</div>
    <div class="relic-roles" role="group" aria-label="${tr('Weapon', 'Vũ khí')}">${roles}</div>
    <div class="relic-grid" role="group" aria-label="${tr('Relics', 'Báu vật')}">${grid}</div>
    <div class="relic-focus" aria-live="polite" style="--tint:${jewels[item.id][0]}">
      <div class="relic-dial">${jewel(item,'current')}</div>
      <div><small>${owned ? status : tr('Not found','Chưa có')}</small>
        <h2>${name(item)} ${owned ? numerals[rank-1] : ''}</h2>
        <p>${effect(item,rank)}</p>
        <p>${owned ? (rank < 3 ? tr('Next · ', 'Bậc sau · ') : '') + next : source + tr(where.name, where.vi)}</p>
      </div>
    </div>
    <div class="relic-ops">${controls(g,item)}</div>
  </div>`
}

export function handleEquipment(g: Game, id: string) {
  if (!id.startsWith('gear')) return false
  if (g.mode !== 'inventory') return true
  if (/^gear-role[01]$/.test(id)) {
    g.page = Number(id.at(-1))
    g.tab = -1
  } else if (/^gear\d$/.test(id)) {
    g.tab = Number(id.at(-1))
  } else {
    if (g.wave >= 0) return true
    const item = selected(g)
    const role = g.page
    if (id === 'gear-hunt' && !collected(save, item)) {
      if ('zone' in item) g.travel(item.zone)
      else {
        g.go('campaign')
        g.selectChapter(Math.min(item.chapter, save.completed))
      }
      return true
    }
    if (id === 'gear-forge' && g.near !== 4) {
      g.travel(4)
      g.go('inventory')
      g.page = role
    } else {
      const changed = id === 'gear-equip' ? equip(save, role, item) : id === 'gear-forge' && reforge(save,item)
      if (!changed) return true
      if (!store() || !settings['Save progress']) g.note(tr('Changes not saved', 'Thay đổi chưa lưu'))
    }
    g.tab = relics.indexOf(item)
  }
  g.paint()
  return true
}
