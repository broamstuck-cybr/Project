import type { Member } from './company.ts'
import { collected, relics } from './equipment.ts'
import type { Game } from './game.ts'
import { level, save, settings, store } from './state.ts'

const CONST_KEY = 'sanctuary.constellations'

export type ElementId = 'astral' | 'jade' | 'ember' | 'tide'
export type ConstellationNode = { nameVi: string; nameEn: string; descVi: string; descEn: string; cost: number }
export type TalentInfo = { kindVi: string; kindEn: string; nameVi: string; nameEn: string; descVi: string; descEn: string }
export type HeroDossier = {
  element: ElementId
  elementVi: string
  elementEn: string
  color: string
  rarity: 4 | 5
  titleVi: string
  titleEn: string
  affiliationVi: string
  affiliationEn: string
  quoteVi: string
  quoteEn: string
  baseHp: number
  baseAtk: number
  baseDef: number
  passive: TalentInfo
  constellations: ConstellationNode[]
  storiesVi: string[]
  storiesEn: string[]
}

export const dossiers: Record<Member, HeroDossier> = {
  Roxie: {
    element: 'astral',
    elementVi: 'Tinh Tú',
    elementEn: 'Astral',
    color: '#2e66b8',
    rarity: 5,
    titleVi: 'Nữ Thần Vòng Thiên Văn',
    titleEn: 'Astrolabe Sovereign',
    affiliationVi: 'Đài Quan Sát Hải Vân',
    affiliationEn: 'Sanctuary Observatory',
    quoteVi: '“Mỗi khi thủy triều lặng sóng, ta nghe được tiếng quỹ đạo của những vì sao từng lạc lối.”',
    quoteEn: '“Whenever the tide grows still, I hear the orbits of stars once thought lost.”',
    baseHp: 11200,
    baseAtk: 288,
    baseDef: 685,
    passive: {
      kindVi: 'Thiên phú nội tại',
      kindEn: 'Passive Talent',
      nameVi: 'Dư Quang Quỹ Đạo',
      nameEn: 'Orbital Afterglow',
      descVi: 'Sau mỗi chiêu thức trúng đích, vòng thiên văn tích tụ sát thương và tăng độ chuẩn xác đòn quét kế tiếp.',
      descEn: 'Each landed skill charges the astrolabe ring, sharpening the next sweeping strike.',
    },
    constellations: [
      { nameVi: 'C1 · Tinh Huy Sơ Khai', nameEn: 'C1 · First Starlight', descVi: '+12 Tấn công cơ bản.', descEn: '+12 base ATK.', cost: 1 },
      { nameVi: 'C2 · Khúc Quanh Nhật Thực', nameEn: 'C2 · Eclipse Arc', descVi: '+6% Tỷ lệ bạo kích.', descEn: '+6% CRIT Rate.', cost: 1 },
      { nameVi: 'C3 · Vành Đai Sapphire', nameEn: 'C3 · Sapphire Band', descVi: '+850 Sinh lực tối đa.', descEn: '+850 max HP.', cost: 1 },
      { nameVi: 'C4 · Nhịp Đập Thủy Triều', nameEn: 'C4 · Tidal Cadence', descVi: '+16% Sát thương bạo kích.', descEn: '+16% CRIT DMG.', cost: 2 },
      { nameVi: 'C5 · Vương Miện Hoàng Hôn', nameEn: 'C5 · Dusk Laurel', descVi: '+18% Hiệu quả nạp năng lượng.', descEn: '+18% Energy Recharge.', cost: 2 },
      { nameVi: 'C6 · Đế Khúc Hải Vân', nameEn: 'C6 · Sovereign Tide', descVi: '+35 Tấn công & mở khóa vầng tinh tú hoàn chỉnh.', descEn: '+35 ATK & full astral halo.', cost: 2 },
    ],
    storiesVi: [
      'Thuở thánh địa còn chìm trong sương muối, Roxie là người đầu tiên thắp sáng vòng thiên văn đồng trên đỉnh tháp.',
      'Tà váy sapphire dệt từ ánh biển hoàng hôn là kỷ vật của đêm sao băng đầu tiên rọi thẳng xuống Hồ Gương.',
      'Cô hiếm khi rời đài quan sát, nhưng mỗi khi Khe Nứt rung chuyển, mũi thương thiên nghi luôn dẫn đầu đoàn giữ biển.',
    ],
    storiesEn: [
      'When salt mist veiled the sanctuary, Roxie first lit the brass astrolabe atop the spire.',
      'Her sapphire-spun gown preserves the dusk colors of the first meteor shower over Mirror Basin.',
      'She rarely leaves the observatory, yet whenever the Rift stirs, her spear answers first.',
    ],
  },
  Lyra: {
    element: 'jade',
    elementVi: 'Nguyệt Ngọc',
    elementEn: 'Moonjade',
    color: '#1d7a6f',
    rarity: 5,
    titleVi: 'Vũ Điệu Nguyệt Ảnh',
    titleEn: 'Moonveil Archer',
    affiliationVi: 'Nhà Kính Vườn Cổ',
    affiliationEn: 'Winter Garden Conservatory',
    quoteVi: '“Giữa hơi sương và cánh hoa rơi, mũi tên nhẹ nhất lại đi xa hơn mọi tiếng gió.”',
    quoteEn: '“Through garden mist and falling petals, the quietest arrow flies farthest.”',
    baseHp: 10650,
    baseAtk: 304,
    baseDef: 642,
    passive: {
      kindVi: 'Thiên phú nội tại',
      kindEn: 'Passive Talent',
      nameVi: 'Bước Sương Vườn Cổ',
      nameEn: 'Conservatory Mist',
      descVi: 'Khi giương cung liên tục, mũi tên vẽ vệt ngọc lục bảo giúp tăng sát thương tầm xa và giữ nhịp né mượt.',
      descEn: 'Steady bow draws trace a jade arc that strengthens long-range volleys.',
    },
    constellations: [
      { nameVi: 'C1 · Chồi Ngọc Thức Giấc', nameEn: 'C1 · Jade Awakening', descVi: '+14 Tấn công cơ bản.', descEn: '+14 base ATK.', cost: 1 },
      { nameVi: 'C2 · Gió Tán Pha Lê', nameEn: 'C2 · Canopy Breeze', descVi: '+7% Tỷ lệ bạo kích.', descEn: '+7% CRIT Rate.', cost: 1 },
      { nameVi: 'C3 · Dải Lụa Mưa Phùn', nameEn: 'C3 · Drizzle Ribbon', descVi: '+700 Sinh lực tối đa.', descEn: '+700 max HP.', cost: 1 },
      { nameVi: 'C4 · Tia Sáng Mái Vòm', nameEn: 'C4 · Glasshouse Ray', descVi: '+18% Sát thương bạo kích.', descEn: '+18% CRIT DMG.', cost: 2 },
      { nameVi: 'C5 · Khúc Ca Hạc Trắng', nameEn: 'C5 · Crane Refrain', descVi: '+15% Hiệu quả nạp năng lượng.', descEn: '+15% Energy Recharge.', cost: 2 },
      { nameVi: 'C6 · Nguyệt Hoa Toàn Khai', nameEn: 'C6 · Moonflower Bloom', descVi: '+40 Tấn công & vầng cung ngọc tối thượng.', descEn: '+40 ATK & radiant jade arc.', cost: 2 },
    ],
    storiesVi: [
      'Lyra chăm sóc từng vòm lan trắng bên trong Nhà kính Vườn cổ, nơi tiếng đàn gió luôn hòa nhịp với sóng ngoài khơi.',
      'Đôi mắt ngọc lục bảo của cô nhìn thấu hướng gió trên mặt đá ướt, giúp từng phát bắn xé màn sương không chệch một ly.',
      'Mỗi buổi chiều hoàng hôn đồng, tà váy nhiều tầng của Lyra lại khẽ lay bên bệ sen như ánh trăng phản chiếu mặt hồ.',
    ],
    storiesEn: [
      'Lyra tends the orchids beneath the iron conservatory dome where wind chimes answer the surf.',
      'Her jade gaze reads every shift across wet stone, guiding each arrow cleanly through sea mist.',
      'At amber dusk her layered gown drifts beside the basin like moonlight rippling over water.',
    ],
  },
  Traveler: {
    element: 'tide',
    elementVi: 'Thủy Triều',
    elementEn: 'Tide',
    color: '#2d7b91',
    rarity: 4,
    titleVi: 'Người Giữ Cầu Cảng',
    titleEn: 'Keeper of the Quay',
    affiliationVi: 'Bến Đèn Hải Vân',
    affiliationEn: 'Lantern Quay',
    quoteVi: '“Mỗi con tàu trở về đều bắt đầu từ một ngọn đèn không chịu tắt.”',
    quoteEn: '“Every ship that finds home starts with a lantern that refused to go dark.”',
    baseHp: 9800,
    baseAtk: 232,
    baseDef: 650,
    passive: {
      kindVi: 'Thiên phú nội tại',
      kindEn: 'Passive Talent',
      nameVi: 'Nhịp Đỡ Bến Cảng',
      nameEn: 'Quay Guard',
      descVi: 'Lối đánh kiếm cân bằng, giữ thế thủ ổn định khi áp sát nhiều kẻ địch cùng lúc.',
      descEn: 'Balanced swordwork keeps steady footing against clustered foes.',
    },
    constellations: [
      { nameVi: 'C1 · Sóng Đều Nhịp', nameEn: 'C1 · Steady Tide', descVi: '+10 Tấn công.', descEn: '+10 ATK.', cost: 1 },
      { nameVi: 'C2 · Ánh Đèn Cảng', nameEn: 'C2 · Quay Light', descVi: '+5% Tỷ lệ bạo kích.', descEn: '+5% CRIT Rate.', cost: 1 },
      { nameVi: 'C3 · Khiên Gỗ Mun', nameEn: 'C3 · Timber Guard', descVi: '+600 Sinh lực.', descEn: '+600 HP.', cost: 1 },
      { nameVi: 'C4 · Thủy Lưu Sắc', nameEn: 'C4 · Crisp Current', descVi: '+12% Sát thương bạo kích.', descEn: '+12% CRIT DMG.', cost: 2 },
      { nameVi: 'C5 · Hải Trình Bền Bỉ', nameEn: 'C5 · Long Voyage', descVi: '+14% Nạp năng lượng.', descEn: '+14% Energy.', cost: 2 },
      { nameVi: 'C6 · Ấn Ký Bến Đèn', nameEn: 'C6 · Quay Seal', descVi: '+25 Tấn công.', descEn: '+25 ATK.', cost: 2 },
    ],
    storiesVi: [
      'Là người đón bình minh đầu tiên ở cầu đá phía nam, Traveler thuộc lòng từng bậc thang dẫn lên Đài Quan Sát.',
      'Thanh kiếm phù văn được rèn từ đồng thau tàu cổ, nhẹ tay nhưng chắc chắn qua bao mùa giông.',
      'Khi những vị khách từ phương xa đặt chân tới, chính Traveler là người chỉ đường qua màn sương biển.',
    ],
    storiesEn: [
      'First to greet dawn on the south stone pier, Traveler knows every stair leading up to the spire.',
      'Their runic blade was forged from salvaged brass, light in hand through every coastal squall.',
      'Whenever newcomers arrive through the mist, Traveler is the one who lights their path.',
    ],
  },
  Yuna: {
    element: 'ember',
    elementVi: 'Hỏa Đăng',
    elementEn: 'Ember',
    color: '#b4483a',
    rarity: 4,
    titleVi: 'Gác Đèn Sương Đỏ',
    titleEn: 'Red-Fog Keeper',
    affiliationVi: 'Võ Đường & Lò Rèn',
    affiliationEn: 'Armory & Forge',
    quoteVi: '“Lưỡi kiếm nhanh nhất không cần tiếng hô — chỉ cần một tia lửa đúng nhịp.”',
    quoteEn: '“The fastest blade needs no battle cry — only a spark at the right beat.”',
    baseHp: 9350,
    baseAtk: 256,
    baseDef: 590,
    passive: {
      kindVi: 'Thiên phú nội tại',
      kindEn: 'Passive Talent',
      nameVi: 'Nhát Cắt Hỏa Đăng',
      nameEn: 'Lantern Cut',
      descVi: 'Đòn đánh thường tăng +40% lực đánh cận chiến, thích hợp chuỗi combo áp sát nhanh.',
      descEn: 'Basic attacks gain +40% melee power for relentless close-range combos.',
    },
    constellations: [
      { nameVi: 'C1 · Tia Lửa Đầu', nameEn: 'C1 · First Spark', descVi: '+12 Tấn công.', descEn: '+12 ATK.', cost: 1 },
      { nameVi: 'C2 · Gió Đèn Lồng', nameEn: 'C2 · Lantern Gust', descVi: '+6% Tỷ lệ bạo kích.', descEn: '+6% CRIT Rate.', cost: 1 },
      { nameVi: 'C3 · Vạt Áo Đỏ Thẫm', nameEn: 'C3 · Crimson Hem', descVi: '+550 Sinh lực.', descEn: '+550 HP.', cost: 1 },
      { nameVi: 'C4 · Nhiệt Lò Rèn', nameEn: 'C4 · Forge Heat', descVi: '+14% Sát thương bạo kích.', descEn: '+14% CRIT DMG.', cost: 2 },
      { nameVi: 'C5 · Chuông Canh Đêm', nameEn: 'C5 · Night Bell', descVi: '+14% Nạp năng lượng.', descEn: '+14% Energy.', cost: 2 },
      { nameVi: 'C6 · Đèn Đỏ Soi Đêm', nameEn: 'C6 · Crimson Vigil', descVi: '+28 Tấn công.', descEn: '+28 ATK.', cost: 2 },
    ],
    storiesVi: [
      'Yuna lớn lên bên ánh lò rèn đỏ rực phía đông sảnh, sớm rèn thói quen ra đòn gọn và chuẩn xác.',
      'Cô luôn giữ dải ruy băng đỏ trên chuôi kiếm như lời nhắc về những đêm canh sương mùa bão.',
      'Ngoài giờ luyện võ, Yuna thường ghé quán cà phê bên biển để nghe người thợ kể chuyện tàu buôn.',
    ],
    storiesEn: [
      'Raised beside the east forge glow, Yuna mastered crisp, decisive footwork early on.',
      'A crimson ribbon knots her hilt as a reminder of stormy lantern vigils.',
      'Between drills she visits the cliffside café to swap tales with passing sailors.',
    ],
  },
  Mira: {
    element: 'tide',
    elementVi: 'Thủy Triều',
    elementEn: 'Tide',
    color: '#2d7b91',
    rarity: 4,
    titleVi: 'Hoa Tiêu Bến Đèn',
    titleEn: 'Lantern Navigator',
    affiliationVi: 'Bến Đèn Hải Vân',
    affiliationEn: 'Lantern Quay',
    quoteVi: '“Hướng gió đổi mỗi giờ, nhưng đường về bờ vẫn luôn hiện rõ qua tia tên dẫn lối.”',
    quoteEn: '“Winds shift every hour, yet a signal arrow always points the way home.”',
    baseHp: 9420,
    baseAtk: 244,
    baseDef: 608,
    passive: {
      kindVi: 'Thiên phú nội tại',
      kindEn: 'Passive Talent',
      nameVi: 'Tín Hiệu Thủy Triều',
      nameEn: 'Signal Volley',
      descVi: 'Mũi tên giữ đường bay ổn định tầm xa 10 m, dễ xuyên các đợt quái kéo tới.',
      descEn: 'Steady 10 m archery cleanly handles advancing waves.',
    },
    constellations: [
      { nameVi: 'C1 · La Bàn Xanh', nameEn: 'C1 · Blue Compass', descVi: '+10 Tấn công.', descEn: '+10 ATK.', cost: 1 },
      { nameVi: 'C2 · Cánh Hải Âu', nameEn: 'C2 · Gull Wing', descVi: '+5% Tỷ lệ bạo kích.', descEn: '+5% CRIT Rate.', cost: 1 },
      { nameVi: 'C3 · Dây Cáp Cứng', nameEn: 'C3 · Rigging Cord', descVi: '+580 Sinh lực.', descEn: '+580 HP.', cost: 1 },
      { nameVi: 'C4 · Tia Tên Rạng Đông', nameEn: 'C4 · Dawn Shaft', descVi: '+13% Sát thương bạo kích.', descEn: '+13% CRIT DMG.', cost: 2 },
      { nameVi: 'C5 · Hơi Biển Ấm', nameEn: 'C5 · Warm Spray', descVi: '+14% Nạp năng lượng.', descEn: '+14% Energy.', cost: 2 },
      { nameVi: 'C6 · Đèn Hiệu Hải Vân', nameEn: 'C6 · Sanctuary Beacon', descVi: '+26 Tấn công.', descEn: '+26 ATK.', cost: 2 },
    ],
    storiesVi: [
      'Mira dùng những mũi tên phát sáng nhẹ để dẫn thuyền nhỏ cập bến an toàn khi sương biển dày đặc.',
      'Tập bản đồ hải lưu trong túi cô luôn kín những nét ghi chú tỉ mỉ về thủy triều bốn mùa.',
      'Dù đứng ở giữa quảng trường hay trên mái tháp, Mira vẫn lắng nghe được hướng đổi gió chỉ sau một hơi thở.',
    ],
    storiesEn: [
      'Mira fires soft signal arrows that guide small boats safely into the harbor fog.',
      'Her pocket charts are filled with meticulous notes on seasonal tides.',
      'Whether on the plaza or the spire, she reads wind shifts in a single breath.',
    ],
  },
  Orla: {
    element: 'astral',
    elementVi: 'Tinh Tú',
    elementEn: 'Astral',
    color: '#2e66b8',
    rarity: 4,
    titleVi: 'Người Chép Sao Băng',
    titleEn: 'Meteor Scribe',
    affiliationVi: 'Đài Quan Sát Hải Vân',
    affiliationEn: 'Sanctuary Observatory',
    quoteVi: '“Chờ đúng một khoảnh khắc sao rơi rồi mới buông dây — đó là cả nghệ thuật.”',
    quoteEn: '“Wait for the exact beat a meteor falls before loosing the string.”',
    baseHp: 9280,
    baseAtk: 252,
    baseDef: 598,
    passive: {
      kindVi: 'Thiên phú nội tại',
      kindEn: 'Passive Talent',
      nameVi: 'Gom Sức Tinh Băng',
      nameEn: 'Meteor Focus',
      descVi: 'Kỹ năng cung tăng +15% uy lực dứt điểm, bù lại đòn thường nhẹ tay hơn.',
      descEn: 'Archery skills gain +15% burst damage in exchange for lighter basic shots.',
    },
    constellations: [
      { nameVi: 'C1 · Vệt Sao Sớm', nameEn: 'C1 · Early Streak', descVi: '+11 Tấn công.', descEn: '+11 ATK.', cost: 1 },
      { nameVi: 'C2 · Mắt Cú Đêm', nameEn: 'C2 · Night Sight', descVi: '+6% Tỷ lệ bạo kích.', descEn: '+6% CRIT Rate.', cost: 1 },
      { nameVi: 'C3 · Áo Khoác Rừng Rêu', nameEn: 'C3 · Moss Cloak', descVi: '+540 Sinh lực.', descEn: '+540 HP.', cost: 1 },
      { nameVi: 'C4 · Mưa Sao Rơi', nameEn: 'C4 · Starfall', descVi: '+15% Sát thương bạo kích.', descEn: '+15% CRIT DMG.', cost: 2 },
      { nameVi: 'C5 · Bút Lông Gió', nameEn: 'C5 · Gale Quill', descVi: '+15% Nạp năng lượng.', descEn: '+15% Energy.', cost: 2 },
      { nameVi: 'C6 · Đỉnh Tinh Đẩu', nameEn: 'C6 · Zenith Bow', descVi: '+28 Tấn công.', descEn: '+28 ATK.', cost: 2 },
    ],
    storiesVi: [
      'Orla ghi chép đường bay của từng trận mưa sao băng suốt bảy năm trên mái vòm Đài Quan Sát.',
      'Mỗi khi thả dây cung, cô luôn tính sẵn góc rơi ánh sáng sao để loạt tên kết thúc trận nhanh gọn.',
      'Trong sổ tay của Orla, trang đẹp nhất lại là bản phác thảo góc nhìn ra quán cà phê dưới hoàng hôn.',
    ],
    storiesEn: [
      'For seven years Orla charted meteor showers from the observatory balcony.',
      'Each volley is timed to the same patient rhythm she learned watching the night sky.',
      'The favorite page in her notebook is a dusk sketch of the cliffside café below.',
    ],
  },
}

const tr = (en: string, vi: string) => (settings.Language === 'Tiếng Việt' ? vi : en)

export function readConstellations(): Partial<Record<Member, number>> {
  try {
    if (typeof localStorage === 'undefined') return {}
    const parsed: unknown = JSON.parse(localStorage.getItem(CONST_KEY) ?? 'null')
    if (parsed && typeof parsed === 'object') {
      const out: Partial<Record<Member, number>> = {}
      for (const [k, v] of Object.entries(parsed)) {
        if (k in dossiers && typeof v === 'number' && Number.isInteger(v)) {
          out[k as Member] = Math.max(0, Math.min(6, v))
        }
      }
      return out
    }
  } catch {
    return {}
  }
  return {}
}

export function unlockedConstellations(name: Member): number {
  return readConstellations()[name] ?? 0
}

export function unlockNextConstellation(g: Game, name: Member): boolean {
  const cur = unlockedConstellations(name)
  const dossier = dossiers[name]
  const node = dossier.constellations[cur]
  if (!node) return false
  if (save.shards < node.cost) {
    g.note(tr('Need ', 'Cần ') + node.cost + ' ✧')
    return false
  }
  save.shards -= node.cost
  const all = readConstellations()
  all[name] = cur + 1
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(CONST_KEY, JSON.stringify(all))
  } catch {
    // Ignore blocked storage gracefully
  }
  store()
  g.note(`${name} · ${tr(node.nameEn, node.nameVi)}`)
  g.paint()
  return true
}

export function computeHeroStats(slot: number, name: Member) {
  const d = dossiers[name]
  const lv = level()
  const wp = save.upgrades[slot] ?? 0
  const c = unlockedConstellations(name)
  const bonusHp = (c >= 3 ? 650 : 0) + (lv - 1) * 420
  const bonusAtk = wp * 26 + (lv - 1) * 24 + (c >= 1 ? 12 : 0) + (c >= 6 ? 32 : 0)
  const critRate = 12 + (c >= 2 ? 6 : 0) + (d.rarity === 5 ? 4 : 0) + (save.gear.slots[slot] ? 5 : 0)
  const critDmg = 68 + (c >= 4 ? 16 : 0) + (d.rarity === 5 ? 12 : 0)
  const energy = 100 + (c >= 5 ? 16 : 0) + (save.gear.slots[slot] === 'sand' ? 12 : 0)
  const activeRelic = relics.find((r) => r.id === save.gear.slots[slot] && collected(save, r))
  return {
    hp: d.baseHp + bonusHp,
    atk: d.baseAtk + bonusAtk,
    def: d.baseDef + (lv - 1) * 32,
    critRate,
    critDmg,
    energy,
    constCount: c,
    relicLabel: activeRelic ? tr(activeRelic.en, activeRelic.vi) : tr('None', 'Trống'),
  }
}

export function constellationWheelSvg(name: Member, count: number) {
  const d = dossiers[name]
  const pts = [
    [60, 12],
    [101, 36],
    [101, 84],
    [60, 108],
    [19, 84],
    [19, 36],
  ] as const
  const lines = pts
    .map(([x, y], i) => {
      const [nx, ny] = pts[(i + 1) % 6]!
      const lit = i < count - 1
      return `<line x1="${x}" y1="${y}" x2="${nx}" y2="${ny}" stroke="${lit ? d.color : 'rgba(139,98,33,0.28)'}" stroke-width="${lit ? 2.2 : 1.1}" stroke-dasharray="${lit ? '' : '3 3'}"/>`
    })
    .join('')
  const nodes = pts
    .map(([x, y], i) => {
      const lit = i < count
      const next = i === count
      return `<circle cx="${x}" cy="${y}" r="${lit ? 6.5 : next ? 5.5 : 4}" fill="${lit ? '#e7c578' : next ? 'rgba(231,197,120,0.28)' : 'rgba(24,39,53,0.1)'}" stroke="${lit ? '#8b6221' : next ? d.color : 'rgba(139,98,33,0.45)'}" stroke-width="${lit || next ? 2 : 1.2}"/>
        <text x="${x}" y="${y + 3}" text-anchor="middle" font-size="6.5" font-weight="700" fill="${lit ? '#182735' : '#516274'}">${i + 1}</text>`
    })
    .join('')
  return `<svg class="const-wheel" viewBox="0 0 120 120" aria-hidden="true">
    <circle cx="60" cy="60" r="54" fill="none" stroke="rgba(184,137,60,0.25)" stroke-width="1"/>
    <circle cx="60" cy="60" r="46" fill="none" stroke="rgba(184,137,60,0.4)" stroke-dasharray="2 4"/>
    <circle cx="60" cy="60" r="14" fill="rgba(231,197,120,0.16)" stroke="${d.color}" stroke-width="1.4"/>
    <path d="M60 44 L63 57 L76 60 L63 63 L60 76 L57 63 L44 60 L57 57 Z" fill="#b8893c"/>
    ${lines}
    ${nodes}
  </svg>`
}
