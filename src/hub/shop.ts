import { allCharacters, memberAt, selectCharacter } from './company.ts'
import { collected, relics } from './equipment.ts'
import type { Game } from './game.ts'
import { recordWishCount } from './quests.ts'
import { save, settings, store } from './state.ts'

const SHOP_KEY = 'sanctuary.shop'
type PullResult = { rarity: 3 | 4 | 5; nameVi: string; nameEn: string; rewardVi: string; rewardEn: string }
type ShopStore = { owned: string[]; equippedStyle: string; pity: number; lastPulls: PullResult[] }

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
  {
    id: 'harbor',
    vi: 'Ấn Ký Hải Vân',
    en: 'Sanctuary Seal',
    descVi: 'Huy hiệu hoàng gia dành cho người giữ biển',
    descEn: 'Royal seal of the coastal keepers',
    currency: 'coins' as const,
    price: 120,
  },
] as const

const tr = (en: string, vi: string) => (settings.Language === 'Tiếng Việt' ? vi : en)

export function readShop(): ShopStore {
  try {
    if (typeof localStorage === 'undefined') return { owned: [], equippedStyle: '', pity: 0, lastPulls: [] }
    const parsed: unknown = JSON.parse(localStorage.getItem(SHOP_KEY) ?? 'null')
    if (parsed && typeof parsed === 'object') {
      const rec = parsed as Partial<ShopStore>
      const owned = Array.isArray(rec.owned) ? rec.owned.filter((v): v is string => typeof v === 'string') : []
      const equippedStyle = typeof rec.equippedStyle === 'string' && owned.includes(rec.equippedStyle) ? rec.equippedStyle : ''
      const pity = typeof rec.pity === 'number' && Number.isFinite(rec.pity) ? Math.max(0, Math.floor(rec.pity)) : 0
      const lastPulls = Array.isArray(rec.lastPulls) ? (rec.lastPulls.slice(0, 10) as PullResult[]) : []
      return { owned: [...new Set(owned)], equippedStyle, pity, lastPulls }
    }
  } catch {
    return { owned: [], equippedStyle: '', pity: 0, lastPulls: [] }
  }
  return { owned: [], equippedStyle: '', pity: 0, lastPulls: [] }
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
  gift: 'M20 12v10H4V12 M2 7h20v5H2z M12 22V7 M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z',
  sword: 'M14.5 17.5L3 6V3h3l11.5 11.5 M13 19l6-6',
  bow: 'M4 20L20 4 M4 4c5 0 10 3 13 8s3 8 3 8 M14 4h6v6',
  crown: 'M3 18h18l-1.5-9-4.5 4-3-6-3 6-4.5-4z',
} as const

const svg = (k: keyof typeof shopIcons) =>
  `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${shopIcons[k]}"/></svg>`

const bannerCrest = `<svg viewBox="0 0 180 70" class="wish-crest" aria-hidden="true">
  <defs>
    <linearGradient id="wishGold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f7e3a8"/>
      <stop offset="50%" stop-color="#c9973e"/>
      <stop offset="100%" stop-color="#2e66b8"/>
    </linearGradient>
  </defs>
  <circle cx="90" cy="35" r="28" fill="none" stroke="url(#wishGold)" stroke-width="1.3" stroke-dasharray="3 4"/>
  <circle cx="90" cy="35" r="19" fill="rgba(46,102,184,0.12)" stroke="#b8893c" stroke-width="1.2"/>
  <path d="M90 6 L96 29 L119 35 L96 41 L90 64 L84 41 L61 35 L84 29 Z" fill="url(#wishGold)"/>
  <circle cx="34" cy="24" r="3" fill="#e7c578"/>
  <circle cx="146" cy="46" r="3" fill="#3da7b0"/>
  <path d="M20 35 L60 35 M120 35 L160 35" stroke="rgba(184,137,60,0.45)" stroke-width="1"/>
</svg>`

export function shopPanel(g: Game) {
  const tab = Math.max(0, Math.min(3, g.tab || 0))
  const tabs = [
    tr('Relics', 'Báu vật'),
    tr('Upgrades', 'Đá & Vũ khí'),
    tr('Bundles', 'Gói & Trang phục'),
    tr('Astral Wish', 'Triệu hồi'),
  ]
  const tabBar = tabs
    .map((label, i) => `<button data-action="shoptab${i}" class="${tab === i ? 'current' : ''}">${label}</button>`)
    .join('')

  const data = readShop()
  let listHtml = ''

  if (tab === 0) {
    listHtml = relics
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
  } else if (tab === 1) {
    const rank = save.upgrades[g.active] ?? 0
    const maxed = rank >= 10
    listHtml = `
      <article class="shop-card">
        <div class="shop-icon">${svg('stone')}</div>
        <div class="shop-meta">
          <strong>${tr('Tempering Stone', 'Đá Tôi Vũ Khí')}</strong>
          <small>${tr('Active weapon', 'Vũ khí đang dùng')} · +${rank} → +${Math.min(10, rank + 1)}</small>
        </div>
        <div class="shop-act">
          <button class="primary" data-action="shopbuy:stone" ${!maxed && save.coins >= 45 ? '' : 'disabled'}>${maxed ? tr('Max', 'Tối đa') : '◈ 45'}</button>
        </div>
      </article>
      <article class="shop-card">
        <div class="shop-icon">${svg('tome')}</div>
        <div class="shop-meta">
          <strong>${tr('Astral XP Tome', 'Sách Kinh Nghiệm')}</strong>
          <small>+150 XP (${tr('Current', 'Hiện có')}: ${save.xp})</small>
        </div>
        <div class="shop-act">
          <button class="primary" data-action="shopbuy:xp" ${save.coins >= 35 ? '' : 'disabled'}>◈ 35</button>
        </div>
      </article>
      <article class="shop-card">
        <div class="shop-icon">${svg('shard')}</div>
        <div class="shop-meta">
          <strong>${tr('Star Shard Pack', 'Gói Mảnh Tinh Tú')}</strong>
          <small>+2 ✧</small>
        </div>
        <div class="shop-act">
          <button class="primary" data-action="shopbuy:shard-pack" ${save.coins >= 60 ? '' : 'disabled'}>◈ 60</button>
        </div>
      </article>
      <article class="shop-card">
        <div class="shop-icon">${svg('crown')}</div>
        <div class="shop-meta">
          <strong>${tr('Constellation Crystal', 'Tinh Thể Mệnh Cung')}</strong>
          <small>+1 ✧ · +120 XP</small>
        </div>
        <div class="shop-act">
          <button class="primary" data-action="shopbuy:crystal" ${save.coins >= 90 ? '' : 'disabled'}>◈ 90</button>
        </div>
      </article>
      <article class="shop-card">
        <div class="shop-icon">${svg('shard')}</div>
        <div class="shop-meta">
          <strong>${tr('Shard Exchange', 'Đổi Mảnh Lấy Xu')}</strong>
          <small>1 ✧ → +25 ◈</small>
        </div>
        <div class="shop-act">
          <button data-action="shopbuy:trade" ${save.shards >= 1 ? '' : 'disabled'}>✧ 1</button>
        </div>
      </article>`
  } else if (tab === 2) {
    const giftClaimed = data.owned.includes('bundle:welcome')
    const bundleCard = `<article class="shop-card active-card">
      <div class="shop-icon">${svg('gift')}</div>
      <div class="shop-meta">
        <strong>${tr('Sanctuary Welcome Chest', 'Rương Khởi Hành Hải Vân')}</strong>
        <small>${giftClaimed ? tr('Already claimed', 'Đã nhận quà') : '+120 ◈ · +2 ✧'}</small>
      </div>
      <div class="shop-act">
        <button class="${giftClaimed ? 'shop-owned' : 'primary'}" data-action="shopbuy:welcome" ${giftClaimed ? 'disabled' : ''}>${giftClaimed ? tr('Claimed', 'Đã nhận') : tr('Free', 'Miễn phí')}</button>
      </div>
    </article>`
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
    listHtml = bundleCard + styleCards + heroCards
  } else {
    const pulls = data.lastPulls.length
      ? `<div class="wish-results">${data.lastPulls
          .map(
            (p) => `<div class="wish-chip r${p.rarity}">
              <small>${'★'.repeat(p.rarity)}</small>
              <strong>${tr(p.nameEn, p.nameVi)}</strong>
              <span>${tr(p.rewardEn, p.rewardVi)}</span>
            </div>`,
          )
          .join('')}</div>`
      : `<p class="wish-empty">${tr('Draw Astral Wishes to earn Shards, XP Tomes & featured 5★ echoes.', 'Thực hiện Triệu hồi Tinh Tú để nhận Mảnh, Sách XP và Dư Ảnh 5★.')}</p>`
    listHtml = `<div class="wish-banner">
      ${bannerCrest}
      <div class="wish-title">
        <span class="star-pill">5★ RATE UP</span>
        <strong>${tr('Celestial Tide · Roxie & Lyra', 'Tinh Triều Hải Vân · Roxie & Lyra')}</strong>
        <small>${tr('Pity counter', 'Bảo hiểm 5★')}: ${data.pity} / 10</small>
      </div>
      <div class="wish-actions">
        <button data-action="shopwish:1" ${save.coins >= 30 ? '' : 'disabled'}>${tr('Wish ×1', 'Quay ×1')} · ◈ 30</button>
        <button class="primary" data-action="shopwish:10" ${save.coins >= 270 ? '' : 'disabled'}>${tr('Wish ×10', 'Quay ×10')} · ◈ 270</button>
      </div>
    </div>${pulls}`
  }

  return `<div class="shop-shell">
    <div class="shop-wallet">
      <span>${tr('Balance', 'Tài sản')}</span>
      <strong>◈ ${save.coins} &nbsp; ✧ ${save.shards}</strong>
    </div>
    <div class="tabs shop-tabs">${tabBar}</div>
    <div class="shop-list">${listHtml}</div>
  </div>`
}

function rollWish(data: ShopStore): PullResult {
  data.pity += 1
  const r = Math.random()
  if (data.pity >= 10 || r < 0.08) {
    data.pity = 0
    const isRoxie = Math.random() < 0.5
    save.shards += 2
    save.xp += 120
    return {
      rarity: 5,
      nameVi: isRoxie ? 'Dư Ảnh Roxie' : 'Dư Ảnh Lyra',
      nameEn: isRoxie ? 'Roxie Echo' : 'Lyra Echo',
      rewardVi: '+2 ✧ · +120 XP',
      rewardEn: '+2 ✧ · +120 XP',
    }
  }
  if (r < 0.34) {
    save.shards += 1
    save.xp += 60
    return { rarity: 4, nameVi: 'Tinh Mảnh Cổ', nameEn: 'Astral Shard', rewardVi: '+1 ✧ · +60 XP', rewardEn: '+1 ✧ · +60 XP' }
  }
  save.xp += 45
  save.coins += 10
  return { rarity: 3, nameVi: 'Cuộn Sao Nhỏ', nameEn: 'Star Scroll', rewardVi: '+45 XP · +10 ◈', rewardEn: '+45 XP · +10 ◈' }
}

export function handleShop(g: Game, id: string): boolean {
  if (/^shoptab[0123]$/.test(id)) {
    g.tab = +id.slice(-1)
    g.paint()
    return true
  }
  if (id === 'shopwish:1' || id === 'shopwish:10') {
    const count = id.endsWith('10') ? 10 : 1
    const cost = count === 10 ? 270 : 30
    if (save.coins < cost) {
      g.note(tr('Not enough coins', 'Chưa đủ xu'))
      return true
    }
    save.coins -= cost
    const data = readShop()
    const results: PullResult[] = []
    for (let i = 0; i < count; i++) results.push(rollWish(data))
    data.lastPulls = results
    saveShop(data)
    recordWishCount(count)
    store()
    const best = Math.max(...results.map((x) => x.rarity))
    g.note(tr(`Wished ×${count} · Best ${best}★`, `Đã triệu hồi ×${count} · Cao nhất ${best}★`))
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
    g.note(data.equippedStyle ? tr('Style equipped', 'Đã trang bị danh hiệu') : tr('Style removed', 'Đã gỡ danh hiệu'))
    g.paint()
    return true
  }
  if (!id.startsWith('shopbuy:')) return false
  const item = id.slice(8)
  if (item === 'welcome') {
    const data = readShop()
    if (data.owned.includes('bundle:welcome')) return true
    data.owned.push('bundle:welcome')
    save.coins += 120
    save.shards += 2
    saveShop(data)
    store()
    g.note('+120 ◈ · +2 ✧')
    g.paint()
    return true
  }
  if (item === 'crystal') {
    if (save.coins < 90) {
      g.note(tr('Not enough coins', 'Chưa đủ xu'))
      return true
    }
    save.coins -= 90
    save.shards += 1
    save.xp += 120
    store()
    g.note('+1 ✧ · +120 XP')
    g.paint()
    return true
  }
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
