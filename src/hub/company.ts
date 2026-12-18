import type { Game } from './game.ts'
import data from '../data/roster.json' with { type:'json' }

export type Member = 'Traveler'|'Yuna'|'Mira'|'Orla'|'Roxie'|'Lyra'
export type Entry = {name:Member,vi:string,en:string,traitVi:string,traitEn:string}
export const companions:Entry[][] = [
  [
    {name:'Traveler',vi:'Người giữ cầu cảng. Traveler dùng sống kiếm đỡ đòn trong lúc chờ thủy triều xuống.',en:'Keeper of the quay. Traveler guards the crossing until the tide falls.',traitVi:'Kiếm thuật cân bằng',traitEn:'Balanced swordplay'},
    {name:'Yuna',vi:'Yuna từng gác đèn trong sương đỏ. Cô áp sát đối thủ bằng những nhát kiếm ngắn.',en:'A keeper of the red fog lamps. Yuna favors quick cuts at close range.',traitVi:'Đánh thường +40% · Chiêu −10%',traitEn:'Basic +40% · Skills −10%'},
  ],
  [
    {name:'Mira',vi:'Hoa tiêu của Bến Đèn. Mira bắn tên dẫn lối cho những con tàu về muộn.',en:'Navigator of Lantern Quay. Mira guides late ships with signal arrows.',traitVi:'Cung thuật cân bằng',traitEn:'Balanced archery'},
    {name:'Orla',vi:'Orla ghi đường đi của sao băng trên mái tháp. Cô gom sức cho một loạt tên quyết định.',en:'Orla charts meteors at the observatory. She saves her strength for a decisive volley.',traitVi:'Chiêu +15% · Đánh thường −20%',traitEn:'Skills +15% · Basic −20%'},
  ],
]
export const atelier = typeof location !== 'undefined' && new URLSearchParams(location.search).has('atelier')
export const usesSpear = (name:Member)=>name==='Roxie'||(atelier && name==='Yuna')
const key='sanctuary.crew'
function readCrew(){
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (Array.isArray(ids)) return [0,1].map(i=>Number.isInteger(ids[i]) && companions[i]![ids[i]] ? ids[i] : 0)
  } catch { return [0,0] }
  return [0,0]
}
const roxieEntry: Entry = {
  name:'Roxie',traitVi:'5★ · Nữ thần tinh tú',traitEn:'5★ · Sapphire Celestial Goddess',
  vi:'Trên đài quan sát, Roxie dùng vòng thiên văn để tìm đường về giữa đêm mất sao.',
  en:'On the observatory steps, Roxie reads her astrolabe to find a way home through a starless night.'
}
const lyraEntry: Entry = {
  name:'Lyra',traitVi:'5★ · Vũ điệu Nguyệt Ảnh (Cung)',traitEn:'5★ · Moonveil Archer',
  vi:'Trong khu vườn sương biển, Lyra bước đi nhẹ như ánh trăng và giương cung vẽ vầng ngọc lục bảo.',
  en:'Along the misted garden walk, Lyra glides like moonlight and draws an emerald arc.'
}
export const chosen = readCrew()
export const memberAt = (slot:number) => companions[slot]![chosen[slot]!]!
for (const [i,role] of data.heroes.entries()) role.displayName=memberAt(i).name
export function registerCompanions(files:ReadonlySet<string>){
  const hasRoxie = files.has('characters/Roxie.vrm') || files.has('characters/Roxie.glb')
  const roxieIdx = companions[0]!.findIndex(e => e.name === 'Roxie')
  if (hasRoxie && roxieIdx < 0) companions[0]!.push(roxieEntry)
  else if (!hasRoxie && roxieIdx >= 0) companions[0]!.splice(roxieIdx, 1)

  const hasLyra = files.has('characters/Lyra.vrm') || files.has('characters/Lyra.glb')
  const lyraIdx = companions[1]!.findIndex(e => e.name === 'Lyra')
  if (hasLyra && lyraIdx < 0) companions[1]!.push(lyraEntry)
  else if (!hasLyra && lyraIdx >= 0) companions[1]!.splice(lyraIdx, 1)

  const saved = readCrew()
  chosen[0] = atelier && hasRoxie ? companions[0]!.findIndex(e => e.name === 'Roxie') : saved[0]!
  chosen[1] = atelier && hasLyra ? companions[1]!.findIndex(e => e.name === 'Lyra') : saved[1]!
  data.heroes[0]!.displayName=memberAt(0).name
  data.heroes[1]!.displayName=memberAt(1).name
}
export function allCharacters() {
  const list: { slot: 0 | 1; index: number; entry: Entry; stars: 4 | 5 }[] = []
  for (const slot of [0, 1] as const) {
    companions[slot]!.forEach((entry, index) => {
      const stars: 4 | 5 = entry.name === 'Roxie' || entry.name === 'Lyra' ? 5 : 4
      list.push({ slot, index, entry, stars })
    })
  }
  return list
}
export function discipline(slot:number, skill:number){
  if(chosen[slot]!==1)return 1
  return slot ? (skill ? 1.15 : .8) : (skill ? .9 : 1.4)
}
let request=0
export async function chooseCompanion(game:Game, index:number) {
  return selectCharacter(game, game.active, index, true)
}
export async function selectCharacter(game: Game, slot: number, index: number, strictHeroesMode = false) {
  if (game.wave >= 0 || !Number.isInteger(index) || !companions[slot]?.[index]) return
  if (strictHeroesMode && game.mode !== 'heroes') return
  const ticket = ++request
  const sameMember = chosen[slot] === index
  if (game.active !== slot) game.swap(slot)
  if (sameMember) {
    game.paint()
    return
  }
  const person = companions[slot]![index]!
  const vi = document.documentElement.lang === 'vi'
  game.note((vi ? 'Đang gọi ' : 'Calling ') + person.name + '…')
  try {
    const activate = await game.actors[slot]!.prepare(person.name)
    if (ticket !== request || game.wave >= 0) return
    if (strictHeroesMode && (game.mode !== 'heroes' || game.active !== slot)) return
    activate()
  } catch {
    if (ticket === request) game.note((vi ? 'Không tải được ' : 'Unable to load ') + person.name)
    return
  }
  chosen[slot] = index
  data.heroes[slot]!.displayName = person.name
  game.bow.clear()
  game.note(person.name + ' · ' + (vi ? person.traitVi : person.traitEn))
  game.paint()
  if (atelier) return
  try { localStorage.setItem(key, JSON.stringify(chosen)) }
  catch { game.note(vi ? 'Đã đổi · Chưa lưu' : 'Changed · Unsaved') }
}
