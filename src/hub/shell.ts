import { visitAt,stamps } from './calendar.ts'
import { Game, sound, zones } from './game.ts'
import { defaults, moveFor, save, settings, store, level } from './state.ts'
import { roster } from './cast.ts'
import { canEnter, chapters, warningTime } from './campaign.ts'
import schema from '../data/settings_schema.json'
import './shell.css'
const shapes: Record<string, string> = {
  heroes: 'M12 2 7 7l2 6 3 2 3-2 2-6z M8 13 3 17l-1 5h20l-1-5-5-4 M5 6l-2 4 2 3 M19 6l2 4-2 3',
  settings:
    'M9 4 12 1l3 3 4-.1.8 4L23 12l-3.2 4-.8 4-4-.1L12 23l-3-3-4 .1-.8-4L1 12l3.2-4 .8-4z M12 8a4 4 0 1 1-.01 0',
  map: 'M2 6 9 3l6 3 7-3v15l-7 3-6-3-7 3z M9 3v15 M15 6v15 M5 10l1 1-1 1-1-1z',
  inventory: 'M5 7Q12 3 19 7L22 20Q12 23 2 20z M9 6V3h6v3 M4 11l8 4 8-4 M12 13l2 2-2 2-2-2z',
  time: 'M12 1a11 11 0 1 1-0.01 0 M12 5v7l5 3 M3 12h2 M19 12h2 M12 19v2',
  campaign: 'M6 2h14v15l-8 5-8-5V2z M12 5l1.7 4.2 3.3 1.1-3.3 1.3L12 16l-1.7-4.4L7 10.3l3.3-1.1z',
  forge: 'M3 6l4-4 7 5-4 5z M15 6l3-2 3 3-2 3-5-2 M11 10 3 19l2 2 9-10 M17 13v8 M13 17h8',
  photo: 'M2 7h5l2-3h6l2 3h5v13H2z M12 9a4 4 0 1 1-.01 0',
  events: 'M12 1 15 9 23 12 15 15 12 23 9 15 1 12 9 9z M12 8l3 4-3 4-3-4z',
  play: 'M12 2l4 7 6 3-6 3-4 7-4-7-6-3 6-3z M12 8v8 M8 12h8',
  system: 'M3 6h18M3 12h18M3 18h18',
  close: 'M5 5l14 14M19 5 5 19',
  basin: 'M6 15a8 8 0 1 1 12 0 M2 17q3-2 5 0t5 0 5 0 5 0 M6 21h12 M12 4l1.5 4.5L17 10l-3.5 1.5L12 15l-1.5-3.5L7 10l3.5-1.5z',
  quay: 'M12 1v3M8 4h8l4 5-2 7H6L4 9zM5 9h14M8 16l-1 3h10l-1-3M12 19v4M9 4l-1 5 2 7M15 4l1 5-2 7',
  crown: 'M12 2a10 10 0 1 1-.01 0 M3 21C-4 14 14-4 21 3S10 28 3 21zM12 5l1.6 5.4L19 12l-5.4 1.6L12 19l-1.6-5.4L5 12l5.4-1.6z',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  check: 'M5 12l4 4L20 5',
  jump: 'M4 12l8-8 8 8M12 5v13M5 21h14',
  vitality: 'M12 21 3 12C-1 5 7 1 12 7c5-6 13-2 9 5Z',
  swap: 'M5 8h15l-4-4M19 16H4l4 4',
  bow: 'M4 3q3 9 17 17Q20 4 4 3zM3 21 16 8M5 15l-2 6 6-2M12 8h4v4',
  sword: 'M7 14 17 3l4-1-1 5L10 17M4 12l8 8M8 16l-5 5',
  pierce: 'M3 21 21 3l-8 1 7 7 1-8M7 17l-4 1 2-5M7 17l-1 4 5-2M5 10l5-5M14 19l5-5',
  volley: 'M12 22V2m-3 4 3-4 3 4M10 19 2 7l1 5M2 7l5 2M14 19l8-12-1 5M22 7l-5 2',
  storm: 'M3 3q9-3 18 0M8 6 3 17v-5M3 17l5-3M15 6l-7 16v-5M8 22l5-3M21 6l-5 11v-5M16 17l5-3',
  burst: 'M2 12h20l-5-4M22 12l-5 4M15 5a9 9 0 1 0 0 14M10 2l2 6 2 4-2 4-2 6-2-6-2-4 2-4z',
  slash: 'M2 14Q14 11 18 2Q12 8 2 9 M5 19Q16 14 21 5 M10 21Q20 16 22 10',
  charge: 'M2 16 18 5l4-1-2 4L6 18M5 12l4 7M3 8h7M1 11h4M14 16h6M11 19h4',
  spiral: 'M22 12a10 10 0 1 1-9-10A8 8 0 1 0 22 12z M8 8a5 5 0 0 1 9 4l-5 4 1-5Z',
  sundering: 'M12 22 9 10V6h6v4zM12 2v4M6 6h12M5 14l3 5-6-2M19 14l-3 5 6-2',
}
const icon = (id: string) =>
  `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.4" aria-hidden="true"><path d="${shapes[id] || shapes.events}"/></svg>`
const compass = `<svg viewBox="0 0 140 140" class="compass" fill="none" stroke="currentColor" aria-hidden="true">
<circle cx="70" cy="70" r="48"/><circle cx="70" cy="70" r="44" stroke-dasharray="1 4"/><circle cx="70" cy="70" r="25"/>
${Array.from({ length: 8 }, (_, i) => `<g transform="rotate(${i * 45} 70 70)"><path d="M70 5 76 56 70 70 64 56Z M70 12V55 M47 31Q68 45 93 31"/><circle cx="70" cy="18" r="2.6" fill="currentColor"/></g>`).join('')}
<path fill="#a5f9ff" d="M70 43 76 64 97 70 76 76 70 97 64 76 43 70 64 64Z"/></svg>`
const names: Record<string, string[]> = {
  play: ['Enter Sanctuary', 'Vào thánh địa'],
  heroes: ['Heroes', 'Nhân vật'],
  settings: ['Settings', 'Cài đặt'],
  time: ['Time of Day', 'Thời gian'],
  map: ['Fast Travel', 'Dịch chuyển'],
  campaign: ['Campaign', 'Chiến dịch'],
  inventory: ['Inventory', 'Túi đồ'],
  events: ['Observatory', 'Thiên văn'],
  forge: ['Forge & Shop', 'Rèn & mua'],
  photo: ['Photo Mode', 'Chụp ảnh'],
  system: ['System', 'Hệ thống'],
  cafe: ['Cliffside Café', 'Quán bên biển'],
  armory: ['Armory', 'Võ đường'],
  title: ['Title screen', 'Màn hình chính'],
}
const vi = () => settings.Language === 'Tiếng Việt'
const tr = (a: string, b: string) => (vi() ? b : a)
const name = (id: string) => names[id]?.[+vi()] ?? id
const zone = (i: number) => (vi() ? zones[i]!.vi : zones[i]!.name)
const btn = (id: string, text = name(id), cls = '') =>
  `<button class="${cls}" data-action="${id}">${text}</button>`
const list = (ids: string[], cls = '') =>
  ids.map(id => `<button class="${cls}" data-action="${id}" aria-label="${name(id)}" title="${name(id)}${id === 'campaign' ? ' · J' : ''}">${icon(id)}<span>${name(id)}</span></button>`).join('')
const rule = '<div class="rule">✦</div>'
function currencyHUD() {
  return `<span class="wallet">◈ &nbsp;${save.coins}　✧ &nbsp;${save.shards}</span>`
}
function row(label: string, value: string | number) {
  return `<div class="row"><span>${label}</span><strong>${value}</strong></div>`
}
const pages = Object.keys(schema)
const language: Record<string, string> = {
  High: 'Cao',
  Medium: 'Vừa',
  Low: 'Thấp',
  Hold: 'Giữ phím',
  Toggle: 'Bật / tắt',
  Silence: 'Im lặng',
  Tides: 'Thủy triều',
  Starlight: 'Ánh sao',
  Bloom: 'Quầng sáng',
  Graphics: 'Đồ họa',
  Controls: 'Điều khiển',
  Audio: 'Âm thanh',
  Camera: 'Máy quay',
  Language: 'Ngôn ngữ',
  System: 'Hệ thống',
  Preset: 'Chất lượng',
  'Render scale': 'Độ phân giải',
  Sharpness: 'Độ nét',
  'Terrain detail': 'Chi tiết đá ven biển',
  Exposure: 'Phơi sáng',
  'Bounced light': 'Ánh sáng gián tiếp',
  Reflections: 'Phản chiếu',
  'Rain pools': 'Vũng nước',
  Shadows: 'Bóng',
  'Shadow atlas': 'Độ phân giải bóng',
  Petals: 'Cánh hoa',
  Wind: 'Gió',
  'Contact shadows': 'Bóng tiếp xúc', 'Light shafts': 'Tia sáng',
  'Advance time': 'Thời gian tự trôi', 'Speed of time':'Tốc độ thời gian', 'Local reflections':'Phản chiếu kiến trúc',
  'Water refraction':'Khúc xạ nước', 'Water caustics':'Vân sáng dưới nước', Ambience:'Âm thanh môi trường',
  Rain:'Mưa', Storm:'Giông', 'Coastal cycle':'Chu kỳ ven biển',
  Weather: 'Thời tiết', 'After rain': 'Sau mưa', Clear: 'Trời quang', 'Sea mist': 'Sương biển',
  Atmosphere: 'Sương',
  'View distance': 'Tầm nhìn',
  Sensitivity: 'Độ nhạy',
  Master: 'Âm lượng',
  Music: 'Nhạc nền',
  Effects: 'Hiệu ứng',
  'Play intro': 'Chiếu mở đầu',
  'Show FPS': 'Hiện FPS',
  'Save progress': 'Lưu tiến trình',
  'Reduced motion': 'Giảm chuyển động',
  Theme: 'Bản nhạc',
  Interact: 'Tương tác',
  Sprint: 'Chạy nhanh',
  'Field of view': 'Góc nhìn',
  'Follow distance': 'Khoảng cách',
  Damping: 'Độ mượt',
  'Invert Y': 'Đảo trục Y',
}
const translate = (s: string) => (vi() ? language[s] || s : s)
function preferences(g: Game) {
  const group = pages[g.page]! as keyof typeof schema
  const tabs = pages
    .map((id, i) =>
      btn(
        'page' + i,
        icon(['events', 'play', 'time', 'photo', 'map', 'settings'][i]!) + translate(id),
        g.page === i ? 'current' : '',
      ),
    )
    .join('')
  return `<div class="prefs"><div class="tabs">${tabs}<div class="dialmark">${compass}</div></div><div class="options"><h3>${translate(group)}</h3>${Object.entries(
    schema[group],
  )
    .map(([id, choices]) => {
      const val = settings[id]
      const element =
        typeof val === 'boolean'
          ? `<input data-key="${id}" type="checkbox" ${val ? 'checked' : ''}>`
          : typeof val === 'number'
            ? `<input data-key="${id}" type="range" min="${choices[1]}" max="${choices[2]}" step="${choices[3]}" value="${val}"><output>${val}</output>`
            : `<select data-key="${id}">${choices.map((v: unknown) => `<option value="${v}" ${v === val ? 'selected' : ''}>${translate(String(v))}</option>`).join('')}</select>`
      return `<label class="row">${translate(id)}<span>${element}</span></label>`
    })
    .join(
      '',
    )}</div></div><div class="load"><span id="perf"></span><meter min="0" max="1" value="0"></meter>${btn('reset', tr('Restore defaults', 'Khôi phục'))}</div>`
}
function biography(g: Game) {
  const hero = roster[g.active]!
  const tabs = ['Overview', 'Weapons', 'Skills', 'Outfits', 'Lore'],
    translated = ['Tổng quan', 'Vũ khí', 'Kỹ năng', 'Trang phục', 'Tiểu sử']
  const w = g.active ? 'Celestial Recurve' : 'Runic Katana'
  const basic = moveFor(g.active, 0)
  const details = [
    row(tr('Level', 'Cấp'), level()) +
      row('EXP', save.xp) +
      row(tr('Weapon', 'Vũ khí'), w) +
      row(tr('Basic ATK', 'Đánh thường'), basic.damage) +
      row(tr('Reach', 'Tầm đánh'), basic.reach.toFixed(1) + ' m'),
    row(w, '◆ ' + save.upgrades[g.active]) +
      row('ATK', basic.damage) +
      row(tr('Growth', 'Tăng trưởng'), hero.basic.growth * 10),
    hero.skills
      .map((s, i) => {
        const move = moveFor(g.active, i + 1)
        return row(s.id + ' · ' + ['Q', 'X', 'E', 'R'][i], move.damage + ' ATK · ' + move.reach.toFixed(1) + ' m · ' + s.cd + ' s')
      })
      .join(''),
    row(g.active ? 'Celestial Tides' : 'Embersteel', tr('Equipped', 'Đang mặc')),
    g.active
      ? tr(
          'Roxie charts a route between the stars. Each arrow marks a passage home.',
          'Roxie vẽ đường giữa các vì sao. Mỗi mũi tên đánh dấu một lối về.',
        )
      : tr(
          'Gus guards the crossing. His scarf bears the colour of the last sunset before the Rift.',
          'Gus canh giữ lối qua. Khăn của anh mang màu hoàng hôn cuối cùng trước khe nứt.',
        ),
  ]
  return `<div class="switch">${[1, 0].map((i) => btn('hero' + i, roster[i]!.displayName, g.active === i ? 'current' : '')).join('')}</div>
 <h1>${hero.displayName}</h1><small>${w} &nbsp; ✧ &nbsp; ${hero.id}</small>${rule}
 <div class="tabs">${(vi() ? translated : tabs).map((s, i) => btn('tab' + i, s, g.tab === i ? 'current' : '')).join('')}</div><article>${details[g.tab]}</article>
 <div class="switch">${[tr('Full', 'Toàn thân'), tr('Upper', 'Thân trên'), tr('Face', 'Khuôn mặt')].map((s, i) => btn('zoom' + i, s)).join('')}${btn('pose', g.pose ? tr('Idle', 'Nghỉ') : tr('Weapon', 'Vũ khí'))}</div>`
}
function campaign(g: Game) {
  const stage = chapters[g.chapter]!
  const ended = save.completed === chapters.length
  const hints = [
    matchMedia('(pointer: coarse)').matches
      ? tr('Move out of the red circle or tap Jump.', 'Ra khỏi vòng đỏ hoặc chạm Nhảy để né.')
      : tr('Step outside the red circles or jump with Space.', 'Ra khỏi vòng đỏ hoặc nhấn Space để nhảy né.'),
    tr('Keep moving. The lanterns fire at your last position.', 'Liên tục di chuyển để né đạn nhắm vào chỗ vừa đứng.'),
    tr('Stay inside the hollow ring or jump over its rim.', 'Đứng vào giữa vòng rỗng hoặc nhảy qua vành sáng.'),
  ]
  const route = chapters.map((chapter, i) => {
    const locked = !canEnter(i, save.completed)
    const done = i < save.completed
    const label = tr(chapter.name, chapter.vi)
    const state = locked ? tr('Locked', 'Đang khóa') : done ? tr('Cleared', 'Đã qua') : tr('Available', 'Đã mở')
    return `<button data-action="chapter${i}" aria-pressed="${i === g.chapter}" ${locked ? 'disabled' : ''}
        aria-label="${label} · ${state}" title="${label} · ${state}">
      <span class="seal">${icon(['basin','quay','crown'][i]!)}${locked || done ? `<b>${icon(locked ? 'lock' : 'check')}</b>` : ''}</span>
      ${label}
    </button>`
  }).join('')
  const atGate = g.near === 0
  const launch = g.chapter < save.completed ? tr('Replay', 'Chơi lại') : tr('Start battle', 'Vào trận')
  return `<div class="passage">
    <div class="course"><span>${ended ? tr('Voyage complete', 'Hoàn tất hải trình') : tr('Coastal voyage', 'Hải trình')}</span>
      <span>${save.completed} / ${chapters.length}</span></div>
    <div class="route" role="group" aria-label="${tr('Choose a battle', 'Chọn ải')}" style="--progress:${Math.min(save.completed / (chapters.length-1),1)}">
      <div class="wake" aria-hidden="true"></div>${route}
    </div>
    <div class="briefing" aria-live="polite">
      <div class="encounter">
        <div><small>${tr('Boss','Trùm')}</small><strong>${tr(stage.boss,stage.bossVi)}</strong></div>
        <div><small>${tr('Health','Sinh lực')}</small><strong>${stage.bossHp}</strong></div>
        <div><small>${tr('Waves','Số đợt')}</small><strong>${stage.waves.length}</strong></div>
      </div>
      <p>${hints[g.chapter]}</p>
      <div class="spoils"><span>${tr('Rewards', 'Thưởng')}</span>
        <span title="${tr('Coins','Xu')}">◈ ${stage.coins}</span>
        <span title="${tr('Shards','Mảnh')}">✧ ${stage.shards}</span>
        <span>${stage.xp} XP</span>
      </div>
    </div>
    ${btn(atGate ? 'launch' : 'zone0',atGate ? launch : tr('To Rift Gate','Đến cổng'), 'primary')}
  </div>`
}
function skills(g: Game) {
  const glyphs = g.active ? ['bow','pierce','volley','storm','burst'] : ['sword','slash','charge','spiral','sundering']
  const change = tr('Switch to ', 'Đổi sang ') + roster[1 - g.active]!.displayName
  const slots = glyphs.map((glyph, i) => {
    const key = 'KQXER'[i]!
    const move = moveFor(g.active, i)
    const label = i ? tr('Skill ', 'Kỹ năng ') + key : tr('Basic attack · K or click', 'Đánh thường · K hoặc nhấp chuột')
    const title = `${label} · ${move.damage} ATK · ${move.reach.toFixed(1)} m${i ? ' · ' + move.cd + ' s' : ''}`
    return `<button data-action="act${i}" aria-label="${label}" title="${title}" aria-keyshortcuts="${key}">
       ${icon(glyph)}<kbd>${key}</kbd><span></span></button>`
  }).join('')
  return `<div class="skills">
    <button data-action="swap" aria-label="${change}" title="${change}">${icon('swap')}${roster[g.active]!.displayName}</button>
    ${slots}
  </div>`
}
function battle(g: Game) {
  const stage = chapters[g.chapter]!
  const vitality = tr('Health','Sinh lực') + ' · ' + g.endurance
  const hp = Array.from({length:3},(_, i) => `<span class="${i >= g.endurance ? 'spent' : ''}">${icon('vitality')}</span>`).join('')
  return `<div class="combat-status">
    <div class="battle-heading">
      <strong>${tr(stage.name,stage.vi)}</strong>
      <span class="health" role="img" aria-label="${vitality}">${hp}</span>
    </div>
    <div class="wave" role="status">${tr('Wave','Đợt')} ${g.wave+1} / ${stage.waves.length}<span></span></div>
    <div class="opponent" hidden>
      <div>${tr(stage.boss,stage.bossVi)}<span></span></div>
      <progress max="${stage.bossHp}" aria-label="${tr('Boss health','Sinh lực trùm')}"></progress>
    </div>
  </div>
  <div class="nav">${list(['system','photo'])}${btn('leave',tr('Retreat','Rút lui'))}</div>
  <button class="vault" data-action="jump" aria-keyshortcuts="Space" title="${tr('Jump · Space', 'Nhảy · Space')}">
    ${icon('jump')}<span>${tr('Jump','Nhảy')}</span>
  </button>
  <div class="dodge" role="status" hidden>${tr('Dodge!', 'Né đòn!')}</div>`
}
function body(g: Game) {
  const currency = `<div class="purse">◈ &nbsp;${save.coins} &emsp; ✧ &nbsp;${save.shards}</div>`
  const action = (id: string, s: string) => btn(id, s, 'primary')
  const who = roster[g.active]!
  switch (g.mode) {
    case 'system':
      return `<div class="profile">${compass}<div><h1>Traveler</h1><small>${who.displayName} &nbsp; ✧ &nbsp; ${level()}</small></div></div>${rule}<div class="grid">${list(['heroes', 'inventory', 'campaign', 'map', 'time', 'photo', 'events', 'settings', 'title'])}</div>${currency}`
    case 'settings':
      return preferences(g)
    case 'heroes':
      return biography(g)
    case 'time':
      return `<div class="dial" style="--a:${g.hour * 15}deg">${compass}<b>${String(Math.floor(g.hour)).padStart(2, '0')}:${String(Math.floor((g.hour%1)*60)).padStart(2,'0')}</b></div><input aria-label="Time" data-hour type="range" min="0" max="23.5" step=".5" value="${g.hour}"><div class="switch">${btn('day', tr('Golden Hour', 'Nắng chiều'))}${btn('night', tr('Twilight Comet', 'Sao chổi'))}</div>`
    case 'map':
      return zones.map((_, i) => btn('zone' + i, icon('events') + zone(i))).join('')
    case 'events': {
      const visit=visitAt(g.hour), i=zones.findIndex(z=>z.id===visit.place)
      return (
        row(tr('Tide journal','Nhật ký thủy triều'),stamps.size+' / 4')+
        row(vi()?visit.vi:visit.en,visit.start+'h – '+visit.end+'h')+
        btn('zone'+i,(stamps.has(visit.id)?'✓  ':tr('Travel to ','Đến '))+zone(i))+

        row(tr('Places visited', 'Địa điểm đã đến'), save.found.length + ' / 7') +
        row(tr('Victories', 'Chiến thắng'), save.clears) +
        list(['map', 'campaign'])
      )
    }
    case 'inventory':
      return (
        currency +
        row('Gus  ·  Runic Katana', '+' + save.upgrades[0]) +
        row('Roxie  ·  Celestial Recurve', '+' + save.upgrades[1]) +
        list(['map'])
      )
    case 'forge':
    case 'armory':
      return (
        currency +
        row(
          who.displayName,
          (g.active ? 'Celestial Recurve' : 'Runic Katana') + '  +' + save.upgrades[g.active],
        ) +
        btn('swap', tr('Switch hero', 'Đổi nhân vật')) +
        action('upgrade', tr('Upgrade', 'Nâng cấp') + '  ·  ◈ ' + cost(g) + '  ✧ 1') +
        btn('trade', tr('Exchange 1 shard for 20 coins', 'Đổi 1 tinh thể lấy 20 xu')) +
        list(['heroes'])
      )
    case 'campaign':
      return campaign(g)
    case 'cafe':
      return ['Tides', 'Starlight', 'Silence']
        .map((s) => btn('theme' + s, '♫   ' + translate(s), settings.Theme === s ? 'current' : ''))
        .join('')
    case 'photo':
      return `<label>FOV <input data-fov type="range" min="20" max="96" value="${g.photoFov}"></label><label>${name('time')} <input data-hour type="range" min="0" max="23.5" step=".5" value="${g.hour}"></label>${btn('pose', g.pose ? tr('Idle', 'Nghỉ') : tr('Weapon', 'Vũ khí'))}${btn('hide', tr('Hide UI · H', 'Ẩn giao diện · H'))}${action('snap', tr('Capture · Enter', 'Lưu ảnh · Enter'))}`
    default:
      return ''
  }
}
function cost(g: Game) {
  const item = roster[g.active]!.skills[0]!
  return item.cost + item.increment * save.upgrades[g.active]!
}
function touchMovement(g: Game) {
  const pad = document.createElement('div')
  pad.className = 'movement'
  const thumb = document.createElement('span')
  pad.append(thumb)
  document.body.append(pad)
  const directions = ['KeyD','KeyA','KeyS','KeyW']
  let pointer: number | undefined
  function steer(e: PointerEvent) {
    if (pointer !== e.pointerId) return
    const box = pad.getBoundingClientRect()
    const x = e.clientX - box.x - box.width / 2, y = e.clientY - box.y - box.height / 2
    const length = Math.hypot(x,y)
    const scale = Math.min(1,box.width * .33 / Math.max(length,1))
    thumb.style.translate = x * scale + 'px ' + y * scale + 'px'
    const axes = [x,-x,y,-y]
    directions.forEach((key,i) => {
      if (length > 7 && axes[i]! > length * .38) g.keys.add(key)
      else g.keys.delete(key)
    })
  }
  function stop() {
    if (pointer === undefined) return
    if (pad.hasPointerCapture(pointer)) pad.releasePointerCapture(pointer)
    pointer = undefined
    thumb.style.translate = ''
    directions.forEach(key => g.keys.delete(key))
  }
  pad.onpointerdown = e => {
    if (pointer !== undefined) return
    pointer = e.pointerId
    pad.setPointerCapture(pointer)
    steer(e)
  }
  pad.onpointermove = steer
  pad.onlostpointercapture = e => { if (pointer === e.pointerId) stop() }
  return stop
}
export function shell(g: Game, canvas: HTMLCanvasElement) {
  const ui = document.createElement('main')
  document.body.append(ui)
  const releasePad = touchMovement(g)
  const fps = document.createElement('aside')
  document.body.append(fps)
  const toast = document.createElement('output')
  toast.className = 'toast'
  document.body.append(toast)
  const draw = () => {
    const m = g.mode
    if (m !== 'play') releasePad()
    ui.classList.toggle('still', settings['Reduced motion'])
    ui.id = m === 'heroes' ? 'CharacterShowcase' : m === 'system' ? 'SystemMenu' : m
    const ornament =
      '<svg class="corner" width="72" height="72" viewBox="0 0 84 84" fill="none" stroke="currentColor" aria-hidden="true"><path d="M1 80V1H80M6 70V6H70M2 33Q23 29 33 2M2 44Q9 20 44 2M4 4L24 24 19 34 16 16 34 19 24 24"/><path fill="#c0f6fc" d="M3 15 6 6 15 3 10 10Z"/><circle cx="24" cy="24" r="4"/></svg>'
    const exit = btn('close', icon('close') + '<span class="sr-only">' + tr('Back', 'Quay lại') + '</span>', 'exit')
    document.documentElement.lang = vi() ? 'vi' : 'en'
    if (g.hidden || m === 'probe') {
      ui.innerHTML = g.hidden && m !== 'probe' ? btn('show', tr('Show controls', 'Hiện điều khiển'), 'show-ui') : ''
      return
    }
    if (m === 'intro') {
      ui.innerHTML = btn('skip', tr('Skip Intro  ›', 'Bỏ qua  ›'), 'skip')
      return
    }
    if (m === 'title') {
      ui.innerHTML = `<section class="title">${compass}<small>${tr('COASTAL', 'THÁNH ĐỊA')}</small><h1>${tr('Sanctuary', 'Hải Vân')}</h1>${rule}${btn('play', name('play'), 'primary')}${list(['heroes', 'time', 'settings'])}</section>`
      return
    }
    if (m === 'sit') {
      ui.innerHTML = `<div class="dock">${btn('close', tr('Stand · F', 'Đứng lên · F'))}${btn('hide', tr('Hide UI · P', 'Ẩn giao diện · P'))}${btn('snap', 'PNG')}</div>`
      return
    }
    if (m === 'play') {
      const hud = g.wave >= 0 ? battle(g) : `
        <div class="mini">${zones.map((_, i) => btn('zone' + i, '◆')).join('')}<i>▲</i></div>
        <div class="nav">${currencyHUD()}${list(['system', 'campaign', 'heroes', 'map', 'time', 'photo'])}</div>
        <div class="dock">${g.near >= 0 ? btn('use', '[' + settings.Interact + ']   ' + zone(g.near)) : ''}</div>`
      ui.innerHTML = hud + skills(g)
      return
    }
    ui.innerHTML = `<section class="glass ${m}">${ornament}${ornament}${exit}<header>${icon(m)}${name(m)}</header>${body(g)}</section>`
  }
  const paint = () => {
    const focused = document.activeElement as HTMLElement | null
    const previousMode = ui.id
    const selected = focused && ui.contains(focused) ? focused.dataset.action || focused.dataset.key : ''
    draw()
    if (ui.id === 'campaign' && ui.id !== previousMode)
      ui.querySelector<HTMLButtonElement>('.primary')?.focus({ preventScroll: true })
    if (selected && ui.id === previousMode) {
      for (const target of ui.querySelectorAll<HTMLElement>('[data-action],[data-key]')) {
        if (target.dataset.action === selected || target.dataset.key === selected) {
          target.focus({ preventScroll: true })
          break
        }
      }
    }
  }
  g.paint = paint
  paint()
  const act = (id: string) => {
    sound()
    if (id === 'close') {
      g.close()
      return
    }
    if (id === 'skip') {
      g.go('title')
      return
    }
    if (g.wave >= 0 && ['map', 'title', 'campaign'].includes(id)) {
      g.note(tr('Retreat from the mission first', 'Rút khỏi nhiệm vụ trước'))
      return
    }
    if (id === 'play') {
      g.go('play')
      return
    }
    if (/^chapter\d+$/.test(id)) {
      g.selectChapter(Number(id.slice(7)))
      return
    }
    if (id === 'jump') {
      g.key('Space')
      g.keys.delete('Space')
      return
    }
    if (id === 'launch') {
      g.launch()
      return
    }
    if (id === 'leave') {
      g.leave(false)
      return
    }
    if (id === 'use') {
      g.interact()
      return
    }
    if (/^zone\d/.test(id)) {
      g.travel(+id.slice(-1))
      return
    }
    if (/^hero\d/.test(id)) {
      g.swap(+id.slice(-1))
      return
    }
    if (/^act\d/.test(id)) {
      g.attack(+id.slice(-1))
      return
    }
    if (id === 'swap') {
      g.swap(1 - g.active)
      return
    }
    if (id === 'snap') {
      g.snapshot()
      return
    }
    if (id === 'hide' || id === 'show') g.hidden = id === 'hide'
    else if (id === 'pose') g.pose = !g.pose
    else if (id.startsWith('page')) g.page = +id.slice(-1)
    else if (id.startsWith('tab')) g.tab = +id.slice(-1)
    else if (id.startsWith('zoom')) g.zoom = [3.43, 1.62, 0.728][+id.slice(-1)]!
    else if (id.startsWith('theme')) settings.Theme = id.slice(5)
    else if (id === 'reset') {
      Object.assign(settings, defaults)
      g.apply()
    } else if (id === 'day' || id === 'night') g.hour = id === 'day' ? 16.5 : 18.5
    else if (id === 'trade') {
      if (save.shards) {
        save.shards--
        save.coins += 20
      } else g.note(tr('Visit a new landmark', 'Hãy đến một địa điểm mới'))
    } else if (id === 'upgrade') {
      if (save.coins >= cost(g) && save.shards > 0) {
        save.coins -= cost(g)
        save.shards--
        save.upgrades[g.active]!++
      } else g.note(tr('Insufficient materials', 'Chưa đủ nguyên liệu'))
    } else {
      g.go(id)
      return
    }
    if (!store()) g.note(tr('Local save unavailable', 'Không thể lưu trên máy'))
    paint()
  }
  ui.addEventListener('click', (e) => {
    const button = (e.target as Element).closest('button')
    if (e.detail && g.mode === 'play') button?.blur()
    if (button?.dataset.action) act(button.dataset.action)
  })
  // Mirror the accessible range input when dragging the face of the 24-hour dial.
  ui.addEventListener('pointerdown', (e) => {
    const dial = (e.target as Element).closest<HTMLElement>('.dial')
    if (!dial || e.button !== 0) return
    const input = ui.querySelector<HTMLInputElement>('[data-hour]')!
    const setTime = (p: PointerEvent) => {
      const r = dial.getBoundingClientRect()
      const x = p.clientX - r.left - r.width / 2, y = p.clientY - r.top - r.height / 2
      if (Math.hypot(x, y) < r.width * 0.08) return
      input.value = String(Math.round(Math.atan2(x, -y) * 24 / Math.PI + 48) % 48 / 2)
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }
    dial.setPointerCapture(e.pointerId)
    dial.onpointermove = setTime
    dial.onlostpointercapture = () => { dial.onpointermove = null }
    setTime(e)
  })
  ui.addEventListener('input', (e) => {
    const el = e.target as HTMLInputElement,
      id = el.dataset.key
    if (el.hasAttribute('data-hour')) {
      g.hour = +el.value
      const dial = ui.querySelector<HTMLElement>('.dial')
      if (dial) {
        dial.style.setProperty('--a', g.hour * 15 + 'deg')
        dial.querySelector('b')!.textContent =
          String(Math.floor(g.hour)).padStart(2, '0') + ':' + (g.hour % 1 ? '30' : '00')
      }
      return
    }
    if (el.hasAttribute('data-fov')) {
      g.photoFov = +el.value
      return
    }
    if (!id) return
    settings[id] = el.type === 'range' ? +el.value : el.type === 'checkbox' ? el.checked : el.value
    if (el.nextElementSibling) el.nextElementSibling.textContent = el.value
    if (id === 'Preset') {
      const high = el.value === 'High',
        low = el.value === 'Low'
      Object.assign(settings, {
        'Render scale': high ? 1 : low ? 0.55 : 0.8,
        'Shadow atlas': high ? '2048' : '1024',
        Shadows: !low,
        'Contact shadows': !low,
        'Light shafts': high,
        Reflections: !low,
        'Rain pools': high,
        SMAA: !low,
        Petals: !low,
        Bloom: low ? 0 : high ? defaults.Bloom : 0.34,
      })
    }
    if (!store()) g.note(tr('Local save unavailable', 'Không thể lưu trên máy'))
    g.apply()
    if (el.type !== 'range') paint()
  })
  let drag = false,
    startX = 0,
    startY = 0
  canvas.onpointerdown = (e) => {
    drag = true
    canvas.setPointerCapture(e.pointerId)
    startX = e.clientX
    startY = e.clientY
  }
  canvas.onpointerup = (e) => {
    if (
      drag &&
      e.button === 0 &&
      g.mode === 'play' &&
      Math.hypot(e.clientX - startX, e.clientY - startY) < 5
    ) {
      sound()
      g.attack(0)
    }
    drag = false
  }
  canvas.onpointercancel = () => {
    drag = false
  }
  canvas.onpointermove = (e) => {
    if (!drag) return
    const s = settings.Sensitivity * 0.006
    if (['heroes', 'system'].includes(g.mode)) g.heroYaw += e.movementX * s
    else {
      g.yaw -= e.movementX * s
      g.pitch = Math.max(-0.16, Math.min(1.31, g.pitch + e.movementY * s * (settings['Invert Y'] ? -1 : 1)))
    }
  }
  canvas.onwheel = (e) => {
    if (g.mode === 'heroes') g.zoom = Math.max(0.59, Math.min(4.8, g.zoom + e.deltaY * 0.003))
    else g.dist = Math.max(0.76, Math.min(10, g.dist + e.deltaY * 0.007))
  }
  window.onkeydown = (e) => {
    if (e.code === 'F1') e.preventDefault()
    if (
      e.code !== 'Escape' &&
      e.code !== 'F1' &&
      e.target instanceof HTMLElement &&
      e.target.matches('select,input')
    )
      return
    if (e.metaKey || e.ctrlKey || e.altKey) return
    if (g.mode === 'campaign') {
      if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
        e.preventDefault()
        g.selectChapter(g.chapter + (e.code === 'ArrowLeft' ? -1 : 1))
        ui.querySelector<HTMLButtonElement>('.primary')?.focus()
        return
      }
      if (e.code === 'Tab') {
        const first = ui.querySelector<HTMLButtonElement>('.exit')!
        const last = ui.querySelector<HTMLButtonElement>('.primary')!
        if (e.target === (e.shiftKey ? first : last)) {
          e.preventDefault()
          const next = e.shiftKey ? last : first
          next.focus()
        }
      }
    }
    if (e.code === 'Tab') return
    if (e.target instanceof HTMLButtonElement && (e.code === 'Space' || e.code === 'Enter')) return
    if (e.code === 'Space') e.preventDefault()
    if (!e.repeat) g.key(e.code)
  }
  window.onkeyup = (e) => g.keys.delete(e.code)
  window.onblur = () => {
    releasePad()
    g.keys.clear()
  }
  let frames = 0,
    last = performance.now(),
    rate = 0
  return () => {
    frames++
    const now = performance.now()
    if (now - last >= 1000) {
      rate = (frames * 1000) / (now - last)
      last = now
      frames = 0
    }
    fps.textContent = settings['Show FPS'] && !g.hidden ? rate.toFixed(1) + ' FPS' : ''
    const perf = ui.querySelector('#perf')
    if (perf) {
      perf.textContent = canvas.width + ' × ' + canvas.height + '   ·   ' + rate.toFixed(1) + ' FPS'
      ui.querySelector('meter')!.value = Math.min(1, 60 / Math.max(rate, 1) / 2)
    }
    toast.textContent = g.clock < g.textEnd && !g.hidden ? g.text : ''
    if (g.mode !== 'play' || g.hidden) return
    if (g.wave >= 0) {
      const status = ui.querySelector<HTMLElement>('.combat-status')!
      const alive = g.foes.filter(foe => foe.visible)
      const boss = alive.find(foe => foe.name === chapters[g.chapter]!.boss)
      const enemies = status.querySelector('.wave span')!
      const count = tr('Enemies', 'Địch') + ' ' + alive.length
      if (enemies.textContent !== count) enemies.textContent = count
      const opponent = status.querySelector<HTMLElement>('.opponent')!
      if (opponent.hidden !== !boss) opponent.hidden = !boss
      if (boss) {
        const progress = opponent.querySelector('progress')!
        if (progress.value !== boss.userData.hp) {
          progress.value = boss.userData.hp
          opponent.querySelector('span')!.textContent = progress.value + ' HP'
        }
      }
      const warning = ui.querySelector<HTMLElement>('.dodge')!
      const safe = g.strike - g.actionTime > warningTime
      if (warning.hidden !== safe) warning.hidden = safe
    }
    const map = ui.querySelector('.mini')
    map?.querySelectorAll('button').forEach((b, i) => {
      const z = zones[i]!.pos
      b.title = zone(i)
      b.style.left = 50 + (z[0]! - g.player.x) * 1.11 + '%'
      b.style.top = 50 + (z[2]! - g.player.z) * 1.11 + '%'
    })
    const arrow = ui.querySelector<HTMLElement>('i')
    if (arrow) arrow.style.transform = 'rotate(' + -g.yaw + 'rad)'
    ui.querySelectorAll<HTMLButtonElement>('.skills button[data-action^="act"]').forEach((el, i) => {
      const time = g.cd[g.active]![i] - g.actionTime
      if (time <= 0 && !el.disabled) return
      const timer = el.querySelector('span')!
      const label = time > 0 ? (Math.ceil(time * 10) / 10).toFixed(1) : ''
      if (timer.textContent === label) return
      timer.textContent = label
      el.disabled = time > 0
      if (time > 0) el.style.setProperty('--remaining', time / moveFor(g.active, i).cd + 'turn')
    })
  }
}
