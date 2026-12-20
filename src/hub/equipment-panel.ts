import { chapters } from './campaign.ts'
import { collected, equip, forgePrice, rankOf, reforge, relics, type Relic } from './equipment.ts'
import type { Game } from './game.ts'
import { zones } from './landmarkLayout.ts'
import { save, settings, store } from './state.ts'
import { itemArtSvg, relicTints } from './itemArt.ts'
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

const jewel = (relic: Relic, prefix: string) => itemArtSvg(relic.id, prefix, 'jewel')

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
      aria-pressed="${r === item}" class="${found ? '' : 'missing'}" style="--tint:${relicTints[r.id]}">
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
    <div class="relic-focus" aria-live="polite" style="--tint:${relicTints[item.id]}">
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
