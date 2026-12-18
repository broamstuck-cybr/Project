import roster from '../data/roster.json' with { type: 'json' }

const { mission } = roster
const tide = 'Ember Tide', star = 'North Star'
export const chapters = [
  {
    id: mission.id, name: 'Mirror Basin', vi: 'Hồ Gương', x: 0, z: 0,
    boss: mission.boss, bossVi: mission.boss, bossHp: 420, hp: 65, speed: 1.74,
    coins: 150, shards: 4, xp: roster.progression[0]!,
    waves: mission.waves.map(({ monsters }, i) => ({
      monsters, interval: Math.max(2, mission.skills[i]!.cd * 0.34),
    })),
  },
  {
    id: 'quay', name: 'Lantern Quay', vi: 'Bến Đèn', x: -24, z: 68,
    boss: tide, bossVi: 'Triều Lửa', bossHp: 570, hp: 115, speed: 2.05,
    coins: 230, shards: 6, xp: 400,
    waves: [
      { monsters: ['mariner', 'lamplighter', 'mariner'], interval: 3.4 },
      { monsters: ['lamplighter', 'mariner', 'mariner', 'lamplighter'], interval: 2.8 },
      { monsters: ['mariner', tide, 'mariner'], interval: 2.6 },
    ],
  },
  {
    id: 'crown', name: 'Astral Crown', vi: 'Thiên Nghi', x: 24, z: 68,
    boss: star, bossVi: 'Sao Bắc', bossHp: 820, hp: 150, speed: 2.3,
    coins: 350, shards: 8, xp: 650,
    waves: [
      { monsters: ['warden', 'astronomer', 'warden'], interval: 3.1 },
      { monsters: ['lamplighter', 'warden', 'astronomer', 'warden'], interval: 2.8 },
      { monsters: ['astronomer', 'mariner', 'warden', 'mariner', 'astronomer'], interval: 2.6 },
      { monsters: ['warden', star, 'lamplighter'], interval: 2.35 },
    ],
  },
]

export function canEnter(index: number, completed: number) {
  return Number.isInteger(index) && index >= 0 && index < chapters.length && index <= completed
}

export const warningTime = 0.92
const melee = { outer: 1.7, inner: 0, aimed: false }
const shot = { outer: 1.65, inner: 0, aimed: true }
const flare = { outer: 2.05, inner: 0, aimed: true }
const eclipse = { outer: 4.6, inner: 1.8, aimed: false }

export function threat(id: string, turn: number) {
  if (id === 'astronomer' || (id === star && turn % 2 === 1)) return eclipse
  if (id === 'lamplighter') return shot
  if (id === tide || id === star) return flare
  return melee
}
