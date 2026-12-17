import { visitAt,stamps } from './calendar.ts'
import { Game, sound, zones } from './game.ts'
import { defaults, moveFor, save, settings, store, level } from './state.ts'
import { roster, mission } from './cast.ts'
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
  ids.map((id) => btn(id, icon(id) + `<span>${name(id)}</span>`, cls)).join('')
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
      return (
        row(tr('Mission', 'Nhiệm vụ'), mission.id) +
        row('Boss', mission.boss) +
        row(tr('Waves', 'Số đợt'), mission.waves.length) +
        row(tr('Recommended level', 'Cấp đề xuất'), mission.level) +
        (g.near === 0
          ? action('launch', tr('Enter mission', 'Vào nhiệm vụ'))
          : action('zone0', tr('Travel to Rift Gate', 'Đến Cổng Khe Nứt')))
      )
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
export function shell(g: Game, canvas: HTMLCanvasElement) {
  const ui = document.createElement('main')
  document.body.append(ui)
  const fps = document.createElement('aside')
  document.body.append(fps)
  const toast = document.createElement('output')
  toast.className = 'toast'
  document.body.append(toast)
  const draw = () => {
    const m = g.mode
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
      ui.innerHTML = `<div class="mini">${zones.map((_, i) => btn('zone' + i, '◆')).join('')}<i>▲</i></div><div class="nav">${currencyHUD()}${list(['system', 'heroes', 'map', 'time', 'photo'])}</div>
 <div class="dock">${g.wave >= 0 ? btn('leave', mission.id + '  ·  ' + (g.wave + 1) + '/' + mission.waves.length + '  ·  ' + '♥'.repeat(g.endurance) + '  ·  ' + tr('Retreat', 'Rút lui')) : g.near >= 0 ? btn('use', '[' + settings.Interact + ']   ' + zone(g.near)) : ''}</div>
 <div class="skills">${btn('swap', roster[g.active]!.displayName)}${btn('act0', 'K')}${['Q', 'X', 'E', 'R'].map((s, i) => btn('act' + (i + 1), s)).join('')}</div>`
      const attack = ui.querySelector<HTMLButtonElement>('[data-action="act0"]')!
      attack.title = tr('Basic attack · K or click', 'Đánh thường · K hoặc nhấp chuột')
      attack.setAttribute('aria-label', attack.title)
      if (g.wave >= 0) {
        const status = document.createElement('div')
        status.className = 'combat-status'
        status.setAttribute('role', 'status')
        ui.append(status)
      }
      return
    }
    ui.innerHTML = `<section class="glass ${m}">${ornament}${ornament}${exit}<header>${icon(m)}${name(m)}</header>${body(g)}</section>`
  }
  const paint = () => {
    const focused = document.activeElement as HTMLElement | null
    const previousMode = ui.id
    const selected = focused && ui.contains(focused) ? focused.dataset.action || focused.dataset.key : ''
    draw()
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
    const id = (e.target as Element).closest('button')?.dataset.action
    if (id) act(id)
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
    if (e.code === 'Tab' || e.metaKey || e.ctrlKey || e.altKey) return
    if (e.target instanceof HTMLButtonElement && (e.code === 'Space' || e.code === 'Enter')) return
    if (e.code === 'Space') e.preventDefault()
    if (!e.repeat) g.key(e.code)
  }
  window.onkeyup = (e) => g.keys.delete(e.code)
  window.onblur = () => g.keys.clear()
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
    if (g.mode !== 'play') return
    if (g.wave >= 0) {
      const status = ui.querySelector<HTMLElement>('.combat-status')
      const alive = g.foes.filter(foe => foe.visible)
      const boss = alive.find(foe => foe.name === mission.boss)
      const text = [
        tr('Wave', 'Đợt') + ' ' + (g.wave + 1) + '/' + mission.waves.length,
        tr('Enemies', 'Địch') + ' ' + alive.length,
        boss ? 'Boss ' + boss.name + ' · ' + boss.userData.hp + ' HP' : '',
        g.strike - g.actionTime < 0.92 ? tr('Dodge!', 'Né đòn!') : '',
      ].filter(Boolean).join('  ·  ')
      if (status && status.textContent !== text) status.textContent = text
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
      const label = time > 0 ? (Math.ceil(time * 10) / 10).toFixed(1) : 'KQXER'[i]!
      if (el.textContent !== label) el.textContent = label
      if (el.disabled !== (time > 0)) el.disabled = time > 0
    })
  }
}
