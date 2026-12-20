import { visitAt,stamps } from './calendar.ts'
import { Game, sound, zones } from './game.ts'
import { defaults, moveFor, save, settings, store, level } from './state.ts'
import { roster } from './cast.ts'
import { canEnter, chapters, warningTime } from './campaign.ts'
import schema from '../data/settings_schema.json'
import rosterData from '../data/roster.json'
import { allCharacters, companions, chosen, chooseCompanion, memberAt, selectCharacter, usesSpear } from './company.ts'
import { equipmentPanel, handleEquipment } from './equipment-panel.ts'
import { equippedBadgeTitle, handleShop, shopPanel } from './shop.ts'
import { computeHeroStats, constellationWheelSvg, dossiers, unlockNextConstellation } from './lore.ts'
import { commissionBoardHtml, handleQuest } from './quests.ts'
import './shell.css'
const shapes: Record<string, string> = {
  heroes: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 7a4 4 0 1 0 0.01 0 M22 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 0 1 0 4h-.09c-.66 0-1.25.4-1.51 1z',
  map: 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3V6z M9 3v15 M15 6v15',
  inventory: 'M6 7h12l1.5 13h-15L6 7z M9 7V5a3 3 0 0 1 6 0v2',
  shop: 'M3 9h18l-1.5 11h-15L3 9z M3 9l2-5h14l2 5 M9 9v2a3 3 0 0 0 6 0V9',
  time: 'M12 2a10 10 0 1 0 0.01 0 M12 6v6l4 2',
  campaign: 'M12 2l7 4v6c0 5-3.2 8.8-7 10-3.8-1.2-7-5-7-10V6l7-4z',
  forge: 'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z',
  photo: 'M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z M12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  events: 'M12 2v4 M12 18v4 M4.93 4.93l2.83 2.83 M16.24 16.24l2.83 2.83 M2 12h4 M18 12h4 M4.93 19.07l2.83-2.83 M16.24 7.76l2.83-2.83 M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  play: 'M6 4l14 8-14 8V4z',
  system: 'M4 6h16 M4 12h16 M4 18h16',
  garden: 'M12 22V11 M12 14c-4.5 0-7-3-7-7 4 0 7 2.5 7 7z M12 11c4.5 0 7-3 7-7-4 0-7 2.5-7 7z',
  cafe: 'M17 8h1a4 4 0 1 1 0 8h-1 M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V8z M6 2v3 M10 2v3 M14 2v3',
  star: 'M12 3l2.4 5.8 6.2.5-4.7 4.1 1.4 6.1L12 16.2l-5.3 3.3 1.4-6.1L3.4 9.3l6.2-.5L12 3z',
  outfit: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  story: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20 M4 4.5A2.5 2.5 0 0 1 6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15z',
  full: 'M15 3h6v6 M9 21H3v-6 M21 3l-7 7 M3 21l7-7',
  upper: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  face: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M9 10h.01 M15 10h.01 M9.5 15a3.5 3.5 0 0 0 5 0',
  music: 'M9 18V5l12-2v13 M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0z M21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  controls: 'M6 12h4 M8 10v4 M15 13h.01 M18 11h.01 M4 7h16a2 2 0 0 1 2 2v6a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V9a2 2 0 0 1 2-2z',
  language: 'M12 2a10 10 0 1 0 0.01 0 M2 12h20 M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z',
  back: 'M19 12H5 M12 19l-7-7 7-7',
  title: 'M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9z M9 22V12h6v10',
  close: 'M18 6L6 18 M6 6l12 12',
  basin: 'M2 16c2-2 4-2 6 0s4 2 6 0 4-2 6 0 M2 20c2-2 4-2 6 0s4 2 6 0 4-2 6 0 M12 3v7 M8 7l4-4 4 4',
  quay: 'M4 20h16 M6 20V9h12v11 M9 9V4h6v5 M12 4V2',
  crown: 'M12 2a10 10 0 1 0 0.01 0 M12 6v12 M6 12h12 M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  lock: 'M5 11h14v10H5z M7 11V7a5 5 0 0 1 10 0v4',
  check: 'M20 6L9 17l-5-5',
  jump: 'M12 19V5 M5 12l7-7 7 7',
  vitality: 'M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78z',
  swap: 'M7 16V4m0 0L3 8m4-4l4 4 M17 8v12m0 0l4-4m-4 4l-4-4',
  bow: 'M4 20L20 4 M4 4c5 0 10 3 13 8s3 8 3 8 M14 4h6v6',
  sword: 'M14.5 17.5L3 6V3h3l11.5 11.5 M13 19l6-6 M16 16l4 4',
  pierce: 'M5 19L19 5 M13 5h6v6 M3 21l4-4',
  volley: 'M5 19L19 5 M13 5h6v6 M3 13l8-8 M11 21l8-8',
  storm: 'M19 16.9A5 5 0 0 0 18 7h-1.26a8 8 0 1 0-11.62 9 M13 11l-4 6h6l-4 6',
  burst: 'M12 2v4 M12 18v4 M4.93 4.93l2.83 2.83 M16.24 16.24l2.83 2.83 M2 12h4 M18 12h4 M12 12l4-4',
  slash: 'M4 20L20 4 M8 4h12v12',
  charge: 'M13 2L3 14h9l-1 8 10-12h-9l1-8z',
  spiral: 'M21 12a9 9 0 1 1-6.219-8.56',
  sundering: 'M12 2v16 M6 8l6 6 6-6 M4 21h16',
}
const icon = (id: string) =>
  `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.65" aria-hidden="true"><path d="${shapes[id] || shapes.events}"/></svg>`
const emblem = (id: string) =>
  `<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.5" aria-hidden="true"><path d="${shapes[id] || shapes.events}"/></svg>`
const compass = `<svg viewBox="0 0 120 120" class="compass" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true">
<circle cx="60" cy="60" r="46" stroke-opacity=".6"/><circle cx="60" cy="60" r="38" stroke-dasharray="1.5 5" stroke-opacity=".45"/><circle cx="60" cy="60" r="16" stroke-opacity=".75"/>
<path stroke-opacity=".7" d="M60 8v10M60 102v10M8 60h10M102 60h10"/>
<path fill="currentColor" fill-opacity=".9" d="M60 20 64 54 60 60 56 54Z"/></svg>`
const silverwork = ''
const engraving = (id: string) => icon(id)
const corner = `<i class="star-corner tl" aria-hidden="true"></i><i class="star-corner tr" aria-hidden="true"></i><i class="star-corner bl" aria-hidden="true"></i><i class="star-corner br" aria-hidden="true"></i>`
const seal = `<div class="crest-seal" aria-hidden="true"><svg viewBox="0 0 64 64" fill="none"><circle cx="32" cy="32" r="26" stroke="#d3bc8e" stroke-width="1.1" stroke-dasharray="2 4" stroke-opacity=".75"/><circle cx="32" cy="32" r="17" fill="rgba(86,196,216,0.12)" stroke="#d3bc8e" stroke-width="1"/><path d="M32 7 L36 28 L57 32 L36 36 L32 57 L28 36 L7 32 L28 28 Z" fill="#f2dfb0" stroke="#a68950" stroke-width="1"/></svg></div>`
const staminaArc = `<svg class="stamina-arc" viewBox="0 0 48 64" aria-hidden="true" hidden><path class="st-track" d="M12 58 A 30 30 0 0 0 12 6" fill="none" stroke="rgba(12,17,28,0.55)" stroke-width="5" stroke-linecap="round"/><path class="st-fill" d="M12 58 A 30 30 0 0 0 12 6" fill="none" stroke="#f2dfb0" stroke-width="3" stroke-linecap="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="0"/></svg>`

const names: Record<string, string[]> = {
  play: ['Enter Sanctuary', 'Vào thánh địa'],
  heroes: ['Heroes', 'Nhân vật'],
  settings: ['Settings', 'Cài đặt'],
  time: ['Time', 'Thời gian'],
  map: ['Map', 'Bản đồ'],
  campaign: ['Campaign', 'Chiến dịch'],
  inventory: ['Inventory', 'Túi đồ'],
  shop: ['Shop', 'Cửa hàng'],
  events: ['Commissions', 'Ủy thác'],
  forge: ['Forge & Shop', 'Rèn & mua'],
  photo: ['Photo', 'Chụp ảnh'],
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
  ids.map(id => `<button class="${cls}" data-action="${id}" aria-label="${name(id)}" title="${name(id)}${id === 'campaign' ? ' · J' : ''}">${engraving(id)}<span>${name(id)}</span></button>`).join('')
const rule = '<hr class="rule">'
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
  Rain:'Mưa rào', Storm:'Giông bão', Drizzle:'Mưa phùn', 'Coastal cycle':'Chu kỳ ven biển',
  'Amber afterglow':'Hoàng hôn đồng', 'Blossom wind':'Gió hoa', 'Coastal snow':'Tuyết biển',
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
  'Camera mode': 'Kiểu xoay cam',
  'Free Look': 'Tự do (khóa chuột)',
  Drag: 'Kéo chuột',
  'Right-click dash': 'Chuột phải để lướt',
  'Attack buffer': 'Đệm nối chiêu',
  'Auto-center': 'Tự căn cam khi đi ngang',
  'Combat zoom': 'Mở góc khi giao chiến',
  'Damage numbers': 'Hiện số sát thương',
  Hitstop: 'Khựng đòn uy lực',
  'HUD opacity': 'Độ rõ giao diện',
  'Field of view': 'Góc nhìn',
  'Follow distance': 'Khoảng cách',
  Damping: 'Độ mượt',
  'Invert Y': 'Đảo trục Y',
}
const translate = (s: string) => (vi() ? language[s] || s : s)
function controlsExtra() {
  const free = settings['Camera mode'] === 'Free Look'
  const binds: [string, string][] = [
    ['W A S D', tr('Move', 'Di chuyển')],
    [free ? tr('Mouse / Alt', 'Chuột / Alt') : tr('L/R Drag', 'Kéo chuột'), tr('Orbit camera', 'Xoay góc nhìn')],
    [tr('LMB / K', 'Chuột trái / K'), tr('Basic combo (×3)', 'Đánh thường 3 nhịp')],
    [tr('RMB / Shift', 'Chuột phải / Shift'), tr('Dodge dash / Sprint', 'Lướt né / Chạy')],
    ['Space', tr('Jump / Drop', 'Nhảy / Rơi cầu thang')],
    ['Q / X / E / R', tr('Skills & Burst', 'Chiêu thức & Nộ')],
    ['1 / 2', tr('Switch party', 'Đổi nhân vật')],
    ['F', tr('Interact / Sit', 'Tương tác / Ngồi')],
    ['C / B / V', tr('Hero / Bag / Shop', 'Nhân vật / Túi / Shop')],
    ['M / J / P', tr('Map / Trial / Photo', 'Bản đồ / Ải / Chụp')],
  ]
  return `<div class="preset-strip">
    <strong>${tr('Quick preset', 'Mẫu điều khiển nhanh')}</strong>
    <div>
      ${btn('ctrlpreset:free', icon('star') + tr('Genshin Free Look', 'Tự do kiểu Genshin'), free ? 'current' : '')}
      ${btn('ctrlpreset:drag', icon('full') + tr('Classic Drag', 'Kéo chuột cổ điển'), !free ? 'current' : '')}
    </div>
  </div>
  <div class="keybind-sheet">
    <strong>${tr('Key bindings', 'Bảng phím tắt')}</strong>
    <div class="keybind-grid">${binds.map(([k, d]) => `<div><kbd>${k}</kbd><span>${d}</span></div>`).join('')}</div>
  </div>`
}
function preferences(g: Game) {
  const group = pages[g.page]! as keyof typeof schema
  const tabs = pages
    .map((id, i) =>
      btn(
        'page' + i,
        icon(['events', 'controls', 'music', 'photo', 'language', 'settings'][i]!) + translate(id),
        g.page === i ? 'current' : '',
      ),
    )
    .join('')
  const extra = group === 'Controls' ? controlsExtra() : ''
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
    .join('')}${extra}</div></div><div class="load"><span id="perf"></span><meter min="0" max="1" value="0"></meter>${btn('reset', icon('back') + tr('Restore defaults', 'Khôi phục'))}</div>`
}

const sites = ['basin','crown','sword','garden','forge','cafe','quay']
const chart = `<svg viewBox="0 0 128 128" class="chart" aria-hidden="true" fill="none" stroke="currentColor">
  <circle cx="64" cy="64" r="63" fill="#112728" stroke-width="2"/>
  <circle cx="64" cy="64" r="58" stroke-dasharray="1 4" stroke-width="3"/>
  <path stroke-opacity=".25" d="M10 64h108M64 10v108M25 25l78 78M25 103l78-78"/>
  <g transform="translate(64 71) scale(1.44)" stroke-width=".65">
    <path fill="#48534c" d="M-22 21Q-31 19-26 9L-27-8Q-26-24-13-23L-5-27Q-6-35 11-30L15-34Q27-30 24-18L28-2Q30 12 21 17L14 24 4 19-3 22Z"/>
    <path stroke-opacity=".5" d="M-21 18Q-26 17-23 8L-24-9Q-22-20-12-20L-1-24Q9-24 15-29Q24-28 20-20Q26 2 20 12L13 20 7 16-8 18Z"/>
    <circle r="14.8"/><circle r="8.3" fill="#284c51"/><circle r="3" fill="#687265"/>
    <path d="${zones.map(z=>`M0 0L${z.pos[0]} ${z.pos[2]}`).join('')}" stroke-width="1.3" stroke-opacity=".63"/>
    ${zones.map(z=>`<circle cx="${z.pos[0]}" cy="${z.pos[2]}" r="2.1" fill="#c4fff1" stroke="#12232a"/>`).join('')}
  </g>
  <path fill="#f7efdb" d="M64 3 68 13 64 11 60 13Z"/>
</svg>`
function voyager() {
  return `<div class="atlas">
    <button data-action="map" class="mini">${chart}
      <i><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#ffdf99" stroke="#1b2526" stroke-width="1.5" d="M12 1 21 22 12 17 3 22Z"/></svg></i>
      <span>${name('map')}</span>
    </button>
    <button data-action="time" class="clock" aria-label="${name('time')}" title="${name('time')}">${engraving('time')}<span><b></b></span></button>
  </div>
  <nav class="nav">${list(['campaign','heroes','inventory','shop','photo','system'])}</nav>`
}
function atlas(g: Game) {
  return `<div class="gazette">
    <div class="rose">${chart}<i style="left:${50+g.player.x*1.125}%;top:${55.47+g.player.z*1.125}%"></i></div>
    <div class="places">${zones.map((z,i) => btn('zone'+i,icon(sites[i]!) + '<span>'+zone(i)+'</span><small>'+
      Math.round(Math.hypot(z.pos[0]! - g.player.x, z.pos[2]! - g.player.z)) + ' m</small>', i===g.near ? 'current' : '')).join('')}</div>
  </div>`
}
const weaponName = (index: number) => index ? tr('Celestial Recurve','Cung Thiên Tinh') : usesSpear(memberAt(0).name) ? tr('Astrolabe Spear','Thương Thiên Nghi') : tr('Runic Katana','Kiếm Phù Văn')
const roleName = (index: number) => index ? tr('Bow','Cung') : companions[0]!.length>2 || usesSpear(memberAt(0).name) ? tr('Melee','Cận chiến') : tr('Blade','Kiếm')
const roleIcon = (index: number) => icon(index ? 'bow':'sword')
function biography(g: Game) {
  const hero = roster[g.active]!
  const member = companions[g.active]![chosen[g.active]!]!
  const dossier = dossiers[member.name]
  const stats = computeHeroStats(g.active, member.name)
  const tabs = ['Overview', 'Weapon', 'Talents', 'Constellation', 'Lore']
  const translated = ['Tổng quan', 'Vũ khí', 'Thiên phú', 'Tinh hồn', 'Cốt truyện']
  const w = weaponName(g.active)
  const basic = moveFor(g.active, 0)
  const nextConst = dossier.constellations[stats.constCount]
  const constBtn = nextConst
    ? `<button class="primary const-btn" data-action="unlockconst" ${save.shards >= nextConst.cost ? '' : 'disabled'}>${tr('Unlock ', 'Mở ')}C${stats.constCount + 1} · ✧ ${nextConst.cost}</button>`
    : `<span class="const-max">C6 MAX</span>`
  const details = [
    `<div class="stat-grid">
      <div class="stat-cell"><small>HP</small><strong>${stats.hp.toLocaleString()}</strong></div>
      <div class="stat-cell"><small>${tr('ATK', 'Tấn công')}</small><strong>${stats.atk}</strong></div>
      <div class="stat-cell"><small>${tr('DEF', 'Phòng ngự')}</small><strong>${stats.def}</strong></div>
      <div class="stat-cell"><small>${tr('CRIT', 'Tỷ lệ BK')}</small><strong>${stats.critRate}%</strong></div>
      <div class="stat-cell"><small>${tr('CDMG', 'ST BK')}</small><strong>${stats.critDmg}%</strong></div>
      <div class="stat-cell"><small>${tr('ER', 'Nạp NL')}</small><strong>${stats.energy}%</strong></div>
    </div>
    ${row(tr('Level', 'Cấp'), `${level()} · ${save.xp} XP`)}
    ${row(tr('Basic', 'Đánh thường'), `${basic.damage} · ${basic.reach.toFixed(1)} m`)}
    ${row(tr('Relic', 'Báu vật'), stats.relicLabel)}`,
    row(w, '+' + save.upgrades[g.active]) +
      row(tr('Damage', 'Sát thương'), basic.damage) +
      row(tr('Reach', 'Tầm đánh'), basic.reach.toFixed(1) + ' m') +
      row(tr('Growth', 'Mỗi cấp'), hero.basic.growth * 10) +
      `<div class="inline-links">${list(['inventory', 'shop'])}</div>`,
    hero.skills.map((_, i) => {
      const move = moveFor(g.active, i + 1)
      return row(skillName(g.active,i+1) + ' · ' + 'QXER'[i], move.damage + ' · ' + Number(move.cd.toFixed(2)) + 's')
    }).join('') +
      `<div class="passive-box"><strong>${tr(dossier.passive.nameEn, dossier.passive.nameVi)}</strong><small>${tr(dossier.passive.descEn, dossier.passive.descVi)}</small></div>`,
    `<div class="const-panel">
      ${constellationWheelSvg(member.name, stats.constCount)}
      <div class="const-info">
        <strong>C${stats.constCount} / 6</strong>
        <small>${nextConst ? tr(nextConst.nameEn, nextConst.nameVi) : tr('Awakened', 'Đã khai mở')}</small>
        ${constBtn}
      </div>
    </div>` +
      companions.map((group,i) => row(roleName(i), group[chosen[i]!]!.name)).join(''),
    `<blockquote class="hero-quote">${tr(dossier.quoteEn, dossier.quoteVi)}</blockquote>
    <div class="lore-chapters">${(vi() ? dossier.storiesVi : dossier.storiesEn).map((p, i) => `<p><b>${['I', 'II', 'III'][i]}</b> ${p}</p>`).join('')}</div>`,
  ]
  const roles = [1,0].map(i=>btn('hero'+i,roleIcon(i)+roleName(i),g.active===i?'current':'')).join('')
  const quickAll = g.wave < 0
    ? `<div class="hero-strip">${allCharacters().map(({ slot, index, entry, stars }) => {
        const selected = g.active === slot && chosen[slot] === index
        const el = dossiers[entry.name]
        return `<button data-action="pickchar:${slot}:${index}" class="r${stars}${selected ? ' current' : ''}">
          <i class="el-dot" style="background:${el.color}"></i><span>${entry.name}</span></button>`
      }).join('')}</div>`
    : ''
  const stars5 = '★'.repeat(dossier.rarity)
  return `<div class="hero-stage">
    <div class="hero-top">
      <div class="hero-top-title">${engraving('heroes')}<span>${name('heroes')}</span></div>
      ${quickAll}
      <div class="hero-top-roles">${roles}</div>
      <button class="exit hero-exit" data-action="close" aria-label="${tr('Back','Quay lại')}">${icon('close')}</button>
    </div>
    <nav class="hero-tabs">${(vi()?translated:tabs).map((s,i)=>btn('tab'+i,`<i class="nav-gem"></i><span>${s}</span>`,g.tab===i?'current':'')).join('')}</nav>
    <aside class="hero-wing">
      <div class="hero-name">
        <div class="hero-stars" aria-label="${dossier.rarity} stars">${stars5}</div>
        <div class="hero-title-row"><h1>${member.name}</h1><span class="el-badge" style="--el:${dossier.color}">${tr(dossier.elementEn, dossier.elementVi)}</span></div>
        <small>${w}</small>
      </div>
      <div class="hero-divider" aria-hidden="true"></div>
      <article>${details[g.tab]}</article>
      <div class="roster-actions">${btn('play', icon('play') + tr('Deploy', 'Ra sân'), 'primary')}${btn('shop', icon('shop') + name('shop'))}</div>
    </aside>
    <div class="viewer-dock">
      <div class="switch lens">${[tr('Full','Toàn'),tr('Upper','Trên'),tr('Face','Mặt')].map((s,i)=>btn('zoom'+i,icon(['full','upper','face'][i]!)+`<span>${s}</span>`)).join('')}${btn('pose',roleIcon(g.active)+`<span>${g.pose ? tr('Idle','Nghỉ') : tr('Pose','Thế')}</span>`)}</div>
      <span class="viewer-hint">${tr('Drag: 360° · Wheel: Zoom', 'Kéo: Xoay 360° · Cuộn: Phóng')}</span>
    </div>
  </div>`
}
function skillName(index:number,slot:number) {
  const archer = [tr('Shoot','Bắn'),tr('Pierce','Xuyên'),tr('Volley','Liên xạ'),tr('Rain','Mưa tên'),tr('Flare','Tinh tú')]
  const blade = [tr('Cut','Chém'),tr('Slash','Trảm'),tr('Lunge','Đột kích'),tr('Spiral','Xoáy'),tr('Rift','Phá trận')]
  return (index ? archer : blade)[slot]!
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
function partyRail(g: Game) {
  const slots = [1, 0].map((slot, idx) => {
    const member = companions[slot]![chosen[slot]!]!
    const el = dossiers[member.name]
    const active = g.active === slot
    const burstReady = g.cd[slot]![4] <= g.actionTime
    const hpPct = g.wave >= 0 ? Math.round((g.endurance / 3) * 100) : 100
    return `<button data-action="hero${slot}" class="party-card ${active ? 'active' : ''}" style="--el:${el.color}" aria-label="${member.name}">
      <span class="party-meta"><strong>${member.name}</strong><em class="party-hp"><i style="width:${hpPct}%"></i></em></span>
      <span class="party-gem">${icon(slot ? 'bow' : 'sword')}${burstReady ? '<i class="burst-dot"></i>' : ''}</span>
      <kbd>${idx + 1}</kbd>
    </button>`
  }).join('')
  return `<div class="party-rail hud-fade">${slots}</div>`
}
function controlHint(g: Game) {
  if (g.wave >= 0) return ''
  const free = settings['Camera mode'] === 'Free Look'
  const text = g.pointerLocked
    ? tr('Free Look · Alt: Cursor · RMB: Dash', 'Xoay tự do · Alt: Chuột · Phải: Lướt')
    : free
      ? tr('Click: Free Look · RMB: Dash', 'Nhấp: Xoay cam · Phải: Lướt')
      : tr('Drag: Orbit · RMB: Dash', 'Kéo: Xoay cam · Phải: Lướt')
  return `<div class="ctrl-hint hud-fade">${text}</div>`
}
function skills(g: Game) {
  const glyphs = g.active ? ['bow','pierce','volley','storm','burst'] : ['sword','slash','charge','spiral','sundering']
  const change = tr('Switch to ', 'Đổi sang ') + roster[1 - g.active]!.displayName
  const slots = glyphs.map((glyph, i) => {
    const key = 'KQXER'[i]!
    const move = moveFor(g.active, i)
    const label = skillName(g.active,i) + ' · ' + key
    const title = `${label} · ${move.damage} ATK · ${move.reach.toFixed(1)} m${i ? ' · ' + move.cd + ' s' : ''}`
    return `<button data-action="act${i}" aria-label="${label}" title="${title}" aria-keyshortcuts="${key}">
       <b>${icon(glyph)}<kbd>${key}</kbd><span></span></b>${skillName(g.active,i)}</button>`
  }).join('')
  const dashBtn = `<button class="dash-orb" data-action="dash" aria-label="${tr('Dash', 'Lướt')}" title="${tr('Dash · RMB / Shift', 'Lướt · Chuột phải / Shift')}">${icon('charge')}<kbd>Shift</kbd></button>`
  return `<div class="skills hud-fade">
    <button class="swap-orb" data-action="swap" aria-label="${change}" title="${change}">${icon('swap')}</button>
    ${dashBtn}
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
  <div class="nav">${list(['system','photo'])}${btn('leave',icon('back') + tr('Retreat','Rút lui'))}</div>
  <button class="vault" data-action="jump" aria-keyshortcuts="Space" title="${tr('Jump · Space', 'Nhảy · Space')}">
    ${icon('jump')}<span>${tr('Jump','Nhảy')}</span>
  </button>
  <div class="dodge" role="status" hidden>${tr('Dodge!', 'Né đòn!')}</div>`
}
function body(g: Game) {
  const currency = `<div class="purse">${currencyHUD()}</div>`
  const action = (id: string, s: string) => btn(id, s, 'primary')
  const who = roster[g.active]!
  switch (g.mode) {
    case 'system': {
      const styleRibbon = equippedBadgeTitle()
      const curLv = level()
      const prevXp = curLv > 1 ? (rosterData.progression[curLv - 2] ?? 0) : 0
      const nextXp = rosterData.progression[curLv - 1] ?? (prevXp + 1000)
      const xpPct = Math.max(0, Math.min(100, Math.round(((save.xp - prevXp) / Math.max(1, nextXp - prevXp)) * 100)))
      return `<div class="profile">${compass}<div class="profile-meta"><h1>Traveler</h1><small>${tr('AR / Lv.','Cấp')} ${level()} · ${save.xp} XP${styleRibbon ? ' · ' + styleRibbon : ''}</small><div class="xp-bar"><span style="width:${xpPct}%"></span></div></div></div>${rule}<div class="grid">${list(['heroes', 'inventory', 'shop', 'campaign', 'map', 'time', 'photo', 'events', 'settings', 'title'])}</div>${currency}`
    }
    case 'shop':
      return shopPanel(g)
    case 'settings':
      return preferences(g)
    case 'heroes':
      return biography(g)
    case 'time': {
      const weathers = schema.Graphics.Weather as string[]
      return `<div class="dial" style="--a:${g.hour * 15}deg">${compass}<b>${String(Math.floor(g.hour)).padStart(2, '0')}:${String(Math.floor((g.hour%1)*60)).padStart(2,'0')}</b></div><input aria-label="Time" data-hour type="range" min="0" max="23.5" step=".5" value="${g.hour}"><div class="switch">${btn('day', icon('events')+tr('Golden Hour', 'Nắng chiều'))}${btn('night', icon('star')+tr('Twilight', 'Chạng vạng'))}</div><div class="weather-label">${tr('Weather', 'Thời tiết')}</div><div class="weather-grid">${weathers.map(w => btn('weather:' + w, translate(w), settings.Weather === w ? 'current' : '')).join('')}</div>`
    }
    case 'map':
      return atlas(g)
    case 'events': {
      const visit=visitAt(g.hour), i=zones.findIndex(z=>z.id===visit.place)
      return (
        `<div class="tide-strip"><div><strong>${tr('Tide journal','Nhật ký thủy triều')} (${stamps.size}/4)</strong><small>${vi()?visit.vi:visit.en} · ${visit.start}h–${visit.end}h</small></div>${btn('zone'+i,(stamps.has(visit.id)?'✓ ':tr('Go ','Đến '))+zone(i))}</div>` +
        commissionBoardHtml() +
        `<div class="inline-links">${list(['map', 'campaign', 'shop'])}</div>`
      )
    }
    case 'inventory':
      return equipmentPanel(g)
    case 'forge':
    case 'armory':
      return (
        currency +
        row(
          who.displayName,
          weaponName(g.active) + '  +' + save.upgrades[g.active],
        ) +
        btn('swap', icon('swap') + tr('Switch hero', 'Đổi nhân vật')) +
        action('upgrade', icon('forge') + tr('Upgrade', 'Nâng cấp') + '  ·  ◈ ' + cost(g) + '  ✧ 1') +
        btn('trade', icon('swap') + tr('Exchange','Quy đổi') + ' · 1 ✧ → 20 ◈') +
        list(['heroes','inventory','shop'])
      )
    case 'campaign':
      return campaign(g)
    case 'cafe':
      return ['Tides', 'Starlight', 'Silence']
        .map((s) => btn('theme' + s, icon('music') + translate(s), settings.Theme === s ? 'current' : ''))
        .join('')
    case 'photo': {
      const poses: [string, string][] = [
        ['idle', tr('Idle', 'Nghỉ')],
        ['weapon', tr('Weapon', 'Vũ khí')],
        ['skill1', tr('Q', 'Chiêu Q')],
        ['skill2', tr('X', 'Chiêu X')],
        ['skill3', tr('E', 'Chiêu E')],
        ['skill4', tr('R', 'Chiêu R')],
      ]
      const filters: [string, string][] = [
        ['none', tr('Original', 'Gốc')],
        ['sunset', tr('Sunset', 'Hoàng hôn')],
        ['afterlight', 'Afterlight'],
        ['moonlit', tr('Moonlit', 'Ánh trăng')],
        ['ivory', tr('Ivory', 'Ngà dịu')],
      ]
      return `<label>FOV <input data-fov type="range" min="20" max="96" value="${g.photoFov}"></label>` +
        `<label>${tr('Distance', 'Khoảng cách')} <input data-pdist type="range" min="1.4" max="7" step="0.1" value="${g.photoDist}"></label>` +
        `<label>${name('time')} <input data-hour type="range" min="0" max="23.5" step=".5" value="${g.hour}"></label>` +
        `<div class="weather-label">${tr('Pose', 'Tư thế')}</div>` +
        `<div class="photo-chips">${poses.map(([id, label]) => btn('photopose:' + id, label, g.photoPose === id ? 'current' : '')).join('')}</div>` +
        `<div class="weather-label">${tr('Color filter', 'Bộ lọc màu')}</div>` +
        `<div class="photo-chips">${filters.map(([id, label]) => btn('photofilter:' + id, label, g.photoFilter === id ? 'current' : '')).join('')}</div>` +
        btn('pose', roleIcon(g.active) + (g.pose ? tr('Idle', 'Nghỉ') : tr('Weapon', 'Vũ khí'))) +
        btn('hide', icon('close') + tr('Hide UI · H', 'Ẩn giao diện · H')) +
        action('snap', icon('photo') + tr('Capture · Enter', 'Lưu ảnh · Enter'))
    }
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
  document.body.insertAdjacentHTML('beforeend', silverwork)
  document.body.append(ui)
  const releasePad = touchMovement(g)
  const fps = document.createElement('aside')
  document.body.append(fps)
  const dmgLayer = document.createElement('div')
  dmgLayer.className = 'dmg-layer'
  document.body.append(dmgLayer)
  const toast = document.createElement('output')
  toast.className = 'toast'
  document.body.append(toast)
  const draw = () => {
    const m = g.mode
    if (m !== 'play') releasePad()
    ui.classList.toggle('still', settings['Reduced motion'])
    ui.id = m === 'heroes' ? 'CharacterShowcase' : m === 'system' ? 'SystemMenu' : m
    const exit = btn('close', icon('close') + '<span>' + tr('Back', 'Quay lại') + '</span>', 'exit')
    document.documentElement.lang = vi() ? 'vi' : 'en'
    if (g.hidden || m === 'probe') {
      ui.innerHTML = g.hidden && m !== 'probe' ? btn('show', tr('Show controls', 'Hiện điều khiển'), 'show-ui') : ''
      return
    }
    if (m === 'intro') {
      ui.innerHTML = btn('skip', icon('play') + tr('Skip Intro', 'Bỏ qua'), 'skip')
      return
    }
    if (m === 'title') {
      const strip = allCharacters().map(({ slot, index, entry, stars }) => {
        const current = g.active === slot && chosen[slot] === index
        const el = dossiers[entry.name]
        return `<button data-action="pickchar:${slot}:${index}" class="r${stars}${current ? ' current' : ''}">
          <i class="el-dot" style="background:${el.color}"></i><span>${entry.name}</span></button>`
      }).join('')
      ui.innerHTML = `<section class="title">
        <div class="title-mark">${seal}<div class="title-words"><small>${tr('COASTAL', 'THÁNH ĐỊA')}</small><h1>${tr('Sanctuary', 'Hải Vân')}</h1></div></div>
        <div class="title-rule" aria-hidden="true"></div>
        <div class="title-roster">${strip}</div>
        <div class="title-cta">${btn('play', icon('play') + name('play'), 'primary')}</div>
        <div class="title-sub">${list(['heroes', 'time', 'settings'])}</div>
      </section>`
      return
    }
    if (m === 'sit') {
      ui.innerHTML = `<div class="dock">${btn('close', tr('Stand · F', 'Đứng · F'))}${btn('hide', icon('close') + tr('Hide · P', 'Ẩn · P'))}${btn('snap', 'PNG')}</div>`
      return
    }
    if (m === 'play') {
      ui.style.setProperty('--hud-opacity', String(settings['HUD opacity'] ?? 1))
      const curLv = level()
      const hpPct = g.wave >= 0 ? Math.round((g.endurance / 3) * 100) : 100
      const hpRibbon = g.wave >= 0 ? '' : `<div class="player-hp hud-fade" aria-hidden="true"><span>Lv. ${curLv}</span><div class="hp-track"><i style="width:${hpPct}%"></i></div><b>${hpPct}%</b></div>`
      const hud = g.wave >= 0 ? battle(g) : `
        ${voyager()}
        <div class="dock">${g.near >= 0 ? btn('use', icon(sites[g.near]!) + '[' + settings.Interact + '] ' + zone(g.near)) : ''}</div>`
      ui.innerHTML = hud + staminaArc + partyRail(g) + controlHint(g) + hpRibbon + skills(g)
      return
    }
    ui.style.removeProperty('--hud-opacity')
    if (m === 'heroes') {
      ui.innerHTML = biography(g)
      return
    }
    if (m === 'system') {
      const styleRibbon = equippedBadgeTitle()
      const curLv = level()
      const prevXp = curLv > 1 ? (rosterData.progression[curLv - 2] ?? 0) : 0
      const nextXp = rosterData.progression[curLv - 1] ?? (prevXp + 1000)
      const xpPct = Math.max(0, Math.min(100, Math.round(((save.xp - prevXp) / Math.max(1, nextXp - prevXp)) * 100)))
      const tiles = ['heroes', 'inventory', 'shop', 'campaign', 'map', 'events']
        .map(id => `<button class="sys-tile" data-action="${id}" aria-label="${name(id)}">${emblem(id)}<span>${name(id)}</span></button>`)
        .join('')
      const rail = ['settings', 'time', 'photo', 'title']
        .map(id => `<button class="sys-rail-btn" data-action="${id}" aria-label="${name(id)}" title="${name(id)}">${icon(id)}</button>`)
        .join('')
      ui.innerHTML = `<div class="sys-shell">
        <aside class="sys-rail">${rail}</aside>
        <section class="sys-main">
          <button class="exit sys-exit" data-action="close" aria-label="${tr('Back','Quay lại')}">${icon('close')}</button>
          <div class="profile">
            ${compass}
            <div class="profile-meta">
              <div class="profile-row"><h1>Traveler</h1><span class="profile-uid">UID 800102418</span></div>
              <small>AR ${curLv} · ${save.xp} XP${styleRibbon ? ' · ' + styleRibbon : ''}</small>
              <div class="xp-bar"><span style="width:${xpPct}%"></span></div>
            </div>
          </div>
          <div class="sys-divider" aria-hidden="true"><span>${tr('Sanctuary Terminal', 'Trung tâm Hải Vân')}</span></div>
          <div class="sys-grid">${tiles}</div>
          <div class="purse">${currencyHUD()}</div>
        </section>
      </div>`
      return
    }
    ui.innerHTML = `<section class="glass ${m}">${corner}${exit}<header>${engraving(m)}${name(m)}</header>${body(g)}</section>`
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
    sound(id === 'close' ? 'close' : /^(tab|page|shoptab)/.test(id) ? 'tab' : /^(play|launch|unlockconst|shopwish|shopbuy)/.test(id) ? 'confirm' : 'click')
    if (handleEquipment(g,id)) return
    if (handleShop(g,id)) return
    if (handleQuest(g,id)) return
    if (id === 'unlockconst') {
      unlockNextConstellation(g, memberAt(g.active).name)
      return
    }
    if (id === 'dash') {
      g.dashBurst()
      return
    }
    if (id.startsWith('ctrlpreset:')) {
      const free = id.endsWith('free')
      settings['Camera mode'] = free ? 'Free Look' : 'Drag'
      settings['Right-click dash'] = true
      settings['Auto-center'] = free
      settings['Attack buffer'] = true
      store()
      g.apply()
      paint()
      return
    }
    if (id.startsWith('photopose:')) {
      g.photoPose = id.slice(10)
      g.pose = g.photoPose === 'weapon'
      paint()
      return
    }
    if (id.startsWith('photofilter:')) {
      g.photoFilter = id.slice(12)
      paint()
      return
    }
    if (id.startsWith('pickchar:')) {
      const [, slotStr, idxStr] = id.split(':')
      selectCharacter(g, Number(slotStr), Number(idxStr), false)
      return
    }
    if (/^member[012]$/.test(id)) {
      chooseCompanion(g,+id.slice(-1))
      return
    }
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
    else if (id.startsWith('weather:')) {
      settings.Weather = id.slice(8)
      g.apply()
    } else if (id === 'trade') {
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
    if (el.hasAttribute('data-pdist')) {
      g.photoDist = +el.value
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
    dragBtn = 0,
    startX = 0,
    startY = 0
  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === canvas
    if (g.pointerLocked !== locked) {
      g.pointerLocked = locked
      if (g.mode === 'play') paint()
    }
  })
  canvas.addEventListener('contextmenu', (e) => {
    if (g.mode === 'play') e.preventDefault()
  })
  canvas.onpointerdown = (e) => {
    drag = true
    dragBtn = e.button
    startX = e.clientX
    startY = e.clientY
    if (g.mode === 'play' && g.pointerLocked) {
      if (e.button === 0) {
        sound()
        g.attack(0)
      } else if (e.button === 2 && settings['Right-click dash']) {
        g.dashBurst()
      }
      return
    }
    try { canvas.setPointerCapture(e.pointerId) } catch {}
  }
  canvas.onpointerup = (e) => {
    if (g.mode === 'play' && !g.pointerLocked && Math.hypot(e.clientX - startX, e.clientY - startY) < 6) {
      if (e.button === 0) {
        sound()
        g.attack(0)
        if (settings['Camera mode'] === 'Free Look' && typeof canvas.requestPointerLock === 'function' && e.pointerType === 'mouse') {
          try { canvas.requestPointerLock() } catch {}
        }
      } else if (e.button === 2 && settings['Right-click dash']) {
        g.dashBurst()
      }
    }
    drag = false
  }
  canvas.onpointercancel = () => {
    drag = false
  }
  canvas.onpointermove = (e) => {
    if (g.mode === 'play' && g.pointerLocked) {
      g.lookDelta(e.movementX, e.movementY)
      return
    }
    if (!drag) return
    if (['heroes', 'system'].includes(g.mode)) {
      const delta = e.movementX * settings.Sensitivity * 0.0068
      g.heroYaw += delta
      g.heroYawVel = delta * 52
    } else if (dragBtn === 0 || dragBtn === 2) {
      g.lookDelta(e.movementX, e.movementY)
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
    if (g.mode === 'play' && !g.hidden && g.popups.length && settings['Damage numbers']) {
      const w = canvas.clientWidth || window.innerWidth
      const h = canvas.clientHeight || window.innerHeight
      dmgLayer.innerHTML = g.popups.map((p) => {
        const age = g.clock - p.born
        const proj = p.world.clone().project(g.camera)
        if (proj.z > 1) return ''
        const x = (proj.x * 0.5 + 0.5) * w
        const y = (-proj.y * 0.5 + 0.5) * h - age * 42
        const alpha = Math.max(0, 1 - age / 0.88)
        return `<span class="${p.crit ? 'crit' : ''}" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;opacity:${alpha.toFixed(2)};color:${p.crit ? '#f3b742' : p.color}">${p.text}${p.crit ? '!' : ''}</span>`
      }).join('')
    } else if (dmgLayer.innerHTML) dmgLayer.innerHTML = ''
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
    const stArc = ui.querySelector<SVGElement>('.stamina-arc')
    if (stArc) {
      const showSt = g.stamina < 99.5
      stArc.toggleAttribute('hidden', !showSt)
      if (showSt) {
        const fill = stArc.querySelector<SVGPathElement>('.st-fill')!
        fill.style.strokeDashoffset = String(100 - g.stamina)
        fill.style.stroke = g.stamina < 25 ? '#e87d6d' : '#f2dfb0'
      }
    }
    const arrow = ui.querySelector<HTMLElement>('.mini i')
    if (arrow) {
      arrow.style.left = 50 + g.player.x * 1.125 + '%'
      arrow.style.top = 55.47 + g.player.z * 1.125 + '%'
      arrow.style.transform = 'rotate(' + -g.yaw + 'rad)'
      const clock = ui.querySelector('.clock b')!
      const hour = String(Math.floor(g.hour)).padStart(2, '0') + ':' + String(Math.floor((g.hour%1)*60)).padStart(2,'0')
      if (clock.textContent !== hour) clock.textContent = hour
    }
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
