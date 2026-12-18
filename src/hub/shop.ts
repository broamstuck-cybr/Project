import { allCharacters, memberAt, selectCharacter } from './company.ts'
import { collected, relics } from './equipment.ts'
import type { Game } from './game.ts'
import { save, settings, store } from './state.ts'

const SHOP_KEY = 'sanctuary.shop'
type ShopStore = { owned: string[]; equippedStyle: string }

const styles = [
  {
    id: 'mooncrest',
    vi: 'Hào Quang Trăng Bạc',
    en: 'Moonlit Crest',
    descVi: 'Ấn ký ánh trăng trên thẻ nhân vật',
    descEn: 'Lunar silver emblem on hero badge',
    currency: 'coins' as const,
    price: 80,
  },
  {
    id: 'astral',
    vi: 'Danh Hiệu Sao Đêm',
    en: 'Astral Title',
    descVi: 'Danh hiệu tinh tú cổ đại trên HUD',
    descEn: 'Celestial title ribbon on HUD',
    currency: 'shards' as const,
    price: 2,
  },
] as const

const tr = (en: string, vi: string) => (settings.Language === 'Tiếng Việt' ? vi : en)

export function readShop(): ShopStore {
  try {
    if (typeof localStorage === 'undefined') return { owned: [], equippedStyle: '' }
    const parsed: unknown = JSON.parse(localStorage.getItem(SHOP_KEY) ?? 'null')
    if (parsed && typeof parsed === 'object') {
      const rec = parsed as Partial<ShopStore>
      const owned = Array.isArray(rec.owned) ? rec.owned.filter((v): v is string => typeof v === 'string') : []
      const equippedStyle = typeof rec.equippedStyle === 'string' && owned.includes(rec.equippedStyle) ? rec.equippedStyle : ''
      return { owned: [...new Set(owned)], equippedStyle }
    }
  } catch {
    return { owned: [], equippedStyle: '' }
  }
  return { owned: [], equippedStyle: '' }
}

function saveShop(data: ShopStore) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(SHOP_KEY, JSON.stringify(data))
  } catch {
    // Ignore storage quota / blocked environments safely
  }
}

export function hasShopRelic(id: string) {
  return readShop().owned.includes('relic:' + id)
}

export function equippedBadgeTitle() {
  const { equippedStyle } = readShop()
  const found = styles.find((s) => s.id === equippedStyle)
  return found ? tr(found.en, found.vi) : ''
}

const shopIcons = {
  relic: 'M12 3l3 6 6 1-4.5 4.2 1 6.3L12 17.5 6.5 20.5l1-6.3L3 10l6-1z',
  stone: 'M12 2l7 6-3 12H8L5 8l7-6z M12 2v18',
  tome: 'M4 5.5A2.5 2.5 0 0 1 6.5 3H20v18H6.5A2.5 2.5 0 0 1 4 18.5z M8 7h8 M8 11h6',
  shard: 'M12 2l4.5 7.5L22 12l-5.5 2.5L12 22l-4.5-7.5L2 12l5.5-2.5z',
  sword: 'M14.5 17.5L3 6V3h3l11.5 11.5 M13 19l6-6',
  bow: 'M4 20L20 4 M4 4c5 0 10 3 13 8s3 8 3 8 M14 4h6v6',
  crown: 'M3 18h18l-1.5-9-4.5 4-3-6-3 6-4.5-4z',
} as const

const svg = (k: keyof typeof shopIcons) =>
  `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${shopIcons[k]}"/></svg>`

export function shopPanel(g: Game) {
  const tab = Math.max(0, Math.min(2, g.tab || 0))
  const tabs = [
    tr('Relics', 'Báu vật'),
    tr('Upgrade Stones', 'Đá nâng cấp'),
    tr('Heroes & Styles', 'Nhân vật & Trang phục'),
  ]
  const tabBar = tabs
    .map((label, i) => `<button data-action="shoptab${i}" class="${tab === i ? 'current' : ''}">${label}</button>`)
    .join('')

  const data = readShop()
  let listHtml = ''

  if (tab === 0) {
    const relicCards = relics
      .map((r) => {
        const owned = collected(save, r)
        const price = 'zone' in r ? 75 : 110
        const afford = save.coins >= price
        const actionBtn = owned
          ? `<button class="shop-owned" data-action="inventory">${tr('Equip', 'Trang bị')}</button>`
          : `<button class="primary" data-action="shopbuy:relic:${r.id}" ${afford ? '' : 'disabled'}>◈ ${price}</button>`
        return `<article class="shop-card">
          <div class="shop-icon">${svg('relic')}</div>
          <div class="shop-meta">
            <strong>${tr(r.en, r.vi)}</strong>
            <small>${owned ? tr('Unlocked', 'Đã mở khóa') : tr('Sanctuary relic', 'Báu vật thánh địa')}</small>
          </div>
          <div class="shop-act">${actionBtn}</div>
        </article>`
      })
      .join('')
    const packAfford = save.coins >= 60
    listHtml =
      relicCards +
      `<article class="shop-card">
        <div class="shop-icon">${svg('shard')}</div>
        <div class="shop-meta">
          <strong>${tr('Star Shard Pack', 'Gói Mảnh Tinh Tú')}</strong>
          <small>+2 ✧</small>
        </div>
        <div class="shop-act">
          <button class="primary" data-action="shopbuy:shard-pack" ${packAfford ? '' : 'disabled'}>◈ 60</button>
        </div>
      </article>`
  } else if (tab === 1) {
    const rank = save.upgrades[g.active] ?? 0
    const maxed = rank >= 10
    const stoneAfford = !maxed && save.coins >= 45
    const xpAfford = save.coins >= 35
    const tradeAfford = save.shards >= 1
    listHtml = `
      <article class="shop-card">
        <div class="shop-icon">${svg('stone')}</div>
        <div class="shop-meta">
          <strong>${tr('Tempering Stone', 'Đá Tôi Vũ Khí')}</strong>
          <small>${tr('Active weapon', 'Vũ khí đang dùng')} · +${rank} → +${Math.min(10, rank + 1)}</small>
        </div>
        <div class="shop-act">
          <button class="primary" data-action="shopbuy:stone" ${stoneAfford ? '' : 'disabled'}>${maxed ? tr('Max', 'Tối đa') : '◈ 45'}</button>
        </div>
      </article>
      <article class="shop-card">
        <div class="shop-icon">${svg('tome')}</div>
        <div class="shop-meta">
          <strong>${tr('Astral XP Tome', 'Sách Kinh Nghiệm')}</strong>
          <small>+150 XP (${tr('Current', 'Hiện có')}: ${save.xp})</small>
        </div>
        <div class="shop-act">
          <button class="primary" data-action="shopbuy:xp" ${xpAfford ? '' : 'disabled'}>◈ 35</button>
        </div>
      </article>
      <article class="shop-card">
        <div class="shop-icon">${svg('shard')}</div>
        <div class="shop-meta">
          <strong>${tr('Shard Exchange', 'Đổi Mảnh Lấy Xu')}</strong>
          <small>1 ✧ → +25 ◈</small>
        </div>
        <div class="shop-act">
          <button data-action="shopbuy:trade" ${tradeAfford ? '' : 'disabled'}>✧ 1</button>
        </div>
      </article>`
  } else {
    const heroCards = allCharacters()
      .map(({ slot, index, entry, stars }) => {
        const current = g.active === slot && memberAt(slot).name === entry.name
        const roleLabel = slot ? tr('Bow', 'Cung') : tr('Melee', 'Cận chiến')
        return `<article class="shop-card${current ? ' active-card' : ''}">
          <div class="shop-icon">${svg(slot ? 'bow' : 'sword')}</div>
          <div class="shop-meta">
            <strong>${entry.name} <span class="star-tag">${stars}★</span></strong>
            <small>${roleLabel} · ${tr(entry.traitEn, entry.traitVi)}</small>
          </div>
          <div class="shop-act">
            <button class="${current ? 'current' : 'primary'}" data-action="shopdeploy:${slot}:${index}">${current ? tr('Active', 'Đang chọn') : tr('Deploy', 'Ra sân')}</button>
          </div>
        </article>`
      })
      .join('')
    const styleCards = styles
      .map((s) => {
        const owned = data.owned.includes(s.id)
        const equipped = data.equippedStyle === s.id
        const afford = s.currency === 'coins' ? save.coins >= s.price : save.shards >= s.price
        const priceLabel = (s.currency === 'coins' ? '◈ ' : '✧ ') + s.price
        const button = equipped
          ? `<button class="current" data-action="shopequip:${s.id}">${tr('Active', 'Đang dùng')}</button>`
          : owned
            ? `<button data-action="shopequip:${s.id}">${tr('Equip', 'Trang bị')}</button>`
            : `<button class="primary" data-action="shopbuy:style:${s.id}" ${afford ? '' : 'disabled'}>${priceLabel}</button>`
        return `<article class="shop-card">
          <div class="shop-icon">${svg('crown')}</div>
          <div class="shop-meta">
            <strong>${tr(s.en, s.vi)}</strong>
            <small>${tr(s.descEn, s.descVi)}</small>
          </div>
          <div class="shop-act">${button}</div>
        </article>`
      })
      .join('')
    listHtml = heroCards + styleCards
  }

  return `<div class="shop-shell">
    <div class="shop-wallet">
      <span>${tr('Balance', 'Tài sản')}</span>
      <strong>◈ ${save.coins} &nbsp; ✧ ${save.shards}</strong>
    </div>
    <div class="tabs">${tabBar}</div>
    <div class="shop-list">${listHtml}</div>
  </div>`
}

export function handleShop(g: Game, id: string): boolean {
  if (/^shoptab[012]$/.test(id)) {
    g.tab = +id.slice(-1)
    g.paint()
    return true
  }
  if (id.startsWith('shopdeploy:')) {
    const [, slotStr, idxStr] = id.split(':')
    const slot = Number(slotStr), idx = Number(idxStr)
    if (Number.isInteger(slot) && Number.isInteger(idx)) {
      void selectCharacter(g, slot, idx, false).then(() => {
        if (g.mode === 'shop') g.go('play')
      })
    }
    return true
  }
  if (id.startsWith('shopequip:')) {
    const styleId = id.slice(10)
    const data = readShop()
    if (!data.owned.includes(styleId)) return true
    data.equippedStyle = data.equippedStyle === styleId ? '' : styleId
    saveShop(data)
    g.note(
      data.equippedStyle
        ? tr('Style equipped', 'Đã trang bị danh hiệu')
        : tr('Style removed', 'Đã gỡ danh hiệu'),
    )
    g.paint()
    return true
  }
  if (!id.startsWith('shopbuy:')) return false
  const item = id.slice(8)
  if (item.startsWith('relic:')) {
    const relicId = item.slice(6)
    const relic = relics.find((r) => r.id === relicId)
    if (!relic || collected(save, relic)) return true
    const price = 'zone' in relic ? 75 : 110
    if (save.coins < price) {
      g.note(tr('Not enough coins', 'Chưa đủ xu'))
      return true
    }
    save.coins -= price
    if ('zone' in relic && !save.found.includes(relic.zone)) save.found.push(relic.zone)
    const data = readShop()
    if (!data.owned.includes('relic:' + relic.id)) data.owned.push('relic:' + relic.id)
    saveShop(data)
    store()
    g.note(tr('Unlocked ', 'Đã mở khóa ') + tr(relic.en, relic.vi))
    g.paint()
    return true
  }
  if (item === 'shard-pack') {
    if (save.coins < 60) {
      g.note(tr('Not enough coins', 'Chưa đủ xu'))
      return true
    }
    save.coins -= 60
    save.shards += 2
    store()
    g.note('+2 ✧')
    g.paint()
    return true
  }
  if (item === 'stone') {
    const rank = save.upgrades[g.active] ?? 0
    if (rank >= 10 || save.coins < 45) {
      g.note(rank >= 10 ? tr('Weapon at max rank', 'Vũ khí đã đạt cấp tối đa') : tr('Not enough coins', 'Chưa đủ xu'))
      return true
    }
    save.coins -= 45
    save.upgrades[g.active] = rank + 1
    store()
    g.note(tr('Weapon upgraded to +', 'Đã nâng vũ khí lên +') + save.upgrades[g.active])
    g.paint()
    return true
  }
  if (item === 'xp') {
    if (save.coins < 35) {
      g.note(tr('Not enough coins', 'Chưa đủ xu'))
      return true
    }
    save.coins -= 35
    save.xp += 150
    store()
    g.note('+150 XP')
    g.paint()
    return true
  }
  if (item === 'trade') {
    if (save.shards < 1) {
      g.note(tr('Not enough shards', 'Chưa đủ mảnh'))
      return true
    }
    save.shards -= 1
    save.coins += 25
    store()
    g.note('+25 ◈')
    g.paint()
    return true
  }
  if (item.startsWith('style:')) {
    const styleId = item.slice(6)
    const def = styles.find((s) => s.id === styleId)
    if (!def) return true
    const data = readShop()
    if (data.owned.includes(styleId)) return true
    const has = def.currency === 'coins' ? save.coins >= def.price : save.shards >= def.price
    if (!has) {
      g.note(tr('Insufficient balance', 'Chưa đủ xu hoặc mảnh'))
      return true
    }
    if (def.currency === 'coins') save.coins -= def.price
    else save.shards -= def.price
    data.owned.push(styleId)
    data.equippedStyle = styleId
    saveShop(data)
    store()
    g.note(tr('Acquired ', 'Đã sở hữu ') + tr(def.en, def.vi))
    g.paint()
    return true
  }
  return false
}
