import type { Game } from './game.ts'
import data from '../data/roster.json' with { type:'json' }

export const companions = [
  [
    {name:'Ren',vi:'Người giữ cầu cảng. Ren dùng sống kiếm đỡ đòn trong lúc chờ thủy triều xuống.',en:'Keeper of the quay. Ren guards the crossing until the tide falls.',traitVi:'Kiếm thuật cân bằng',traitEn:'Balanced swordplay'},
    {name:'Yuna',vi:'Yuna từng gác đèn trong sương đỏ. Cô áp sát đối thủ bằng những nhát kiếm ngắn.',en:'A keeper of the red fog lamps. Yuna favors quick cuts at close range.',traitVi:'Đánh thường +40% · Chiêu −10%',traitEn:'Basic +40% · Skills −10%'},
  ],
  [
    {name:'Mira',vi:'Hoa tiêu của Bến Đèn. Mira bắn tên dẫn lối cho những con tàu về muộn.',en:'Navigator of Lantern Quay. Mira guides late ships with signal arrows.',traitVi:'Cung thuật cân bằng',traitEn:'Balanced archery'},
    {name:'Orla',vi:'Orla ghi đường đi của sao băng trên mái tháp. Cô gom sức cho một loạt tên quyết định.',en:'Orla charts meteors at the observatory. She saves her strength for a decisive volley.',traitVi:'Chiêu +15% · Đánh thường −20%',traitEn:'Skills +15% · Basic −20%'},
  ],
] as const
export type Member = (typeof companions)[number][number]['name']
const key='sanctuary.crew'
function readCrew(){
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (Array.isArray(ids)) return [0,1].map(i=>ids[i]===1?1:0)
  } catch { return [0,0] }
  return [0,0]
}
export const chosen = readCrew()
export const memberAt = (slot:number) => companions[slot]![chosen[slot]!]!
for (const [i,role] of data.heroes.entries()) role.displayName=memberAt(i).name
export function discipline(slot:number, skill:number){
  if(!chosen[slot])return 1
  return slot ? (skill ? 1.15 : .8) : (skill ? .9 : 1.4)
}
let request=0
export async function chooseCompanion(game:Game, index:number) {
  const slot=game.active
  if(game.wave>=0 || game.mode!=='heroes' || ![0,1].includes(index)) return
  const ticket=++request
  if(chosen[slot]===index) return
  const person=companions[slot]![index]!
  const vi=document.documentElement.lang==='vi'
  game.note((vi?'Đang gọi ':'Calling ')+person.name+'…')
  try {
    const activate = await game.actors[slot]!.prepare(person.name)
    if(ticket!==request || game.mode!=='heroes' || game.active!==slot || game.wave>=0) return
    activate()
  } catch {
    if(ticket===request)game.note((vi?'Không tải được ':'Unable to load ')+person.name)
    return
  }
  chosen[slot]=index
  data.heroes[slot]!.displayName=person.name
  game.bow.clear()
  game.note(person.name+' · '+(vi?person.traitVi:person.traitEn))
  game.paint()
  try {localStorage.setItem(key,JSON.stringify(chosen))}
  catch {game.note(vi?'Đã đổi · Chưa lưu':'Changed · Unsaved')}
}
