import { collected, relics } from './equipment.ts'
import type { Game } from './game.ts'
import { save, settings, store } from './state.ts'

const QUEST_KEY = 'sanctuary.quests'
type QuestState = { claimed: string[]; wishes: number }

const tr = (en: string, vi: string) => (settings.Language === 'Tiếng Việt' ? vi : en)

export function readQuests(): QuestState {
  try {
    if (typeof localStorage === 'undefined') return { claimed: [], wishes: 0 }
    const parsed: unknown = JSON.parse(localStorage.getItem(QUEST_KEY) ?? 'null')
    if (parsed && typeof parsed === 'object') {
      const rec = parsed as Partial<QuestState>
      return {
        claimed: Array.isArray(rec.claimed) ? rec.claimed.filter((s): s is string => typeof s === 'string') : [],
        wishes: typeof rec.wishes === 'number' && Number.isFinite(rec.wishes) ? Math.max(0, Math.floor(rec.wishes)) : 0,
      }
    }
  } catch {
    return { claimed: [], wishes: 0 }
  }
  return { claimed: [], wishes: 0 }
}

function writeQuests(q: QuestState) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(QUEST_KEY, JSON.stringify(q))
  } catch {
    // Ignore blocked storage gracefully
  }
}

export function recordWishCount(delta: number) {
  const q = readQuests()
  q.wishes += Math.max(0, Math.floor(delta))
  writeQuests(q)
}

type Commission = {
  id: string
  titleVi: string
  titleEn: string
  descVi: string
  descEn: string
  goal: number
  progress: (q: QuestState) => number
  coins: number
  shards: number
  xp: number
}

const commissions: Commission[] = [
  {
    id: 'explore3',
    titleVi: 'Dạo bước bến biển',
    titleEn: 'Coastal Stroll',
    descVi: 'Ghé thăm ít nhất 3 địa điểm quanh Thánh Địa.',
    descEn: 'Visit at least 3 landmarks in the Sanctuary.',
    goal: 3,
    progress: () => save.found.length,
    coins: 45,
    shards: 1,
    xp: 80,
  },
  {
    id: 'visitCafe',
    titleVi: 'Tách trà hoàng hôn',
    titleEn: 'Dusk Espresso',
    descVi: 'Tìm đến Quán cà phê bên biển.',
    descEn: 'Discover the Cliffside Café.',
    goal: 1,
    progress: () => (save.found.includes(5) ? 1 : 0),
    coins: 35,
    shards: 0,
    xp: 60,
  },
  {
    id: 'forgeRank',
    titleVi: 'Tôi rèn binh khí',
    titleEn: 'Tempered Steel',
    descVi: 'Nâng cấp bất kỳ vũ khí nào lên +1.',
    descEn: 'Upgrade any weapon to +1.',
    goal: 1,
    progress: () => Math.max(...save.upgrades, 0),
    coins: 55,
    shards: 1,
    xp: 90,
  },
  {
    id: 'ownRelic',
    titleVi: 'Người sưu tầm cổ vật',
    titleEn: 'Relic Collector',
    descVi: 'Sở hữu ít nhất 2 báu vật thánh địa.',
    descEn: 'Own at least 2 sanctuary relics.',
    goal: 2,
    progress: () => relics.filter((r) => collected(save, r)).length,
    coins: 60,
    shards: 1,
    xp: 100,
  },
  {
    id: 'tryWish',
    titleVi: 'Ước nguyện dưới sao',
    titleEn: 'Starlight Wish',
    descVi: 'Thực hiện 1 lượt Triệu hồi Tinh Tú trong Cửa hàng.',
    descEn: 'Perform 1 Astral Wish inside the Shop.',
    goal: 1,
    progress: (q) => q.wishes,
    coins: 50,
    shards: 2,
    xp: 120,
  },
  {
    id: 'riftClear',
    titleVi: 'Hộ vệ Khe Nứt',
    titleEn: 'Rift Guardian',
    descVi: 'Chiến thắng 1 chương trong Chiến dịch.',
    descEn: 'Clear 1 Campaign chapter.',
    goal: 1,
    progress: () => save.clears,
    coins: 90,
    shards: 2,
    xp: 180,
  },
  {
    id: 'exploreAll',
    titleVi: 'Hải đồ Hải Vân',
    titleEn: 'Complete Chart',
    descVi: 'Khám phá ít nhất 6 địa điểm quanh Thánh Địa.',
    descEn: 'Visit at least 6 Sanctuary landmarks.',
    goal: 6,
    progress: () => save.found.length,
    coins: 80,
    shards: 1,
    xp: 150,
  },
  {
    id: 'starCollection',
    titleVi: 'Kho báu ánh trăng',
    titleEn: 'Lunar Vault',
    descVi: 'Thu thập ít nhất 4 báu vật thánh địa.',
    descEn: 'Collect at least 4 sanctuary relics.',
    goal: 4,
    progress: () => relics.filter((r) => collected(save, r)).length,
    coins: 95,
    shards: 2,
    xp: 190,
  },
  {
    id: 'masterForge',
    titleVi: 'Thần binh rèn luyện',
    titleEn: 'Master Smith',
    descVi: 'Nâng cấp bất kỳ vũ khí nào lên +3.',
    descEn: 'Upgrade any weapon to +3.',
    goal: 3,
    progress: () => Math.max(...save.upgrades, 0),
    coins: 120,
    shards: 2,
    xp: 220,
  },
]

export function commissionBoardHtml() {
  const q = readQuests()
  const claimedSet = new Set(q.claimed)
  const cards = commissions
    .map((c) => {
      const done = claimedSet.has(c.id)
      const val = Math.min(c.goal, c.progress(q))
      const ready = !done && val >= c.goal
      const pct = Math.round((val / c.goal) * 100)
      const reward = [
        c.coins ? `◈ ${c.coins}` : '',
        c.shards ? `✧ ${c.shards}` : '',
        c.xp ? `${c.xp} XP` : '',
      ]
        .filter(Boolean)
        .join(' · ')
      const act = done
        ? `<span class="quest-done">${tr('Claimed', 'Đã nhận')}</span>`
        : ready
          ? `<button class="primary" data-action="questclaim:${c.id}">${tr('Claim', 'Nhận thưởng')}</button>`
          : `<span class="quest-count">${val}/${c.goal}</span>`
      return `<article class="quest-card${ready ? ' ready' : ''}${done ? ' done' : ''}">
        <div class="quest-info">
          <strong>${tr(c.titleEn, c.titleVi)}</strong>
          <small>${tr(c.descEn, c.descVi)}</small>
          <div class="quest-meter"><span style="width:${pct}%"></span></div>
          <div class="quest-reward">${reward}</div>
        </div>
        <div class="quest-act">${act}</div>
      </article>`
    })
    .join('')
  return `<div class="quest-board">
    <div class="quest-head">
      <span>${tr('Commissions & Achievements', 'Ủy thác & Thành tựu')}</span>
      <strong>${claimedSet.size} / ${commissions.length}</strong>
    </div>
    <div class="quest-list">${cards}</div>
  </div>`
}

export function handleQuest(g: Game, id: string): boolean {
  if (!id.startsWith('questclaim:')) return false
  const qid = id.slice(11)
  const item = commissions.find((c) => c.id === qid)
  if (!item) return true
  const q = readQuests()
  if (q.claimed.includes(qid)) return true
  if (item.progress(q) < item.goal) return true
  q.claimed.push(qid)
  writeQuests(q)
  save.coins += item.coins
  save.shards += item.shards
  save.xp += item.xp
  store()
  g.note(`${tr('Claimed ', 'Đã nhận ')}+${item.coins} ◈${item.shards ? ` +${item.shards} ✧` : ''} +${item.xp} XP`)
  g.paint()
  return true
}
