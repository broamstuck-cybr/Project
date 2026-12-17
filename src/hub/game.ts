import { enableSoundscape } from './soundscape.ts'
import { BowVfx, roxieLead } from './projectile.ts'
import { T, plan, scene, pi, tau, sin, cos, Kit, A, G, light, bronze } from './kit.ts'
import { ground } from './world.ts'
import { cinematic } from './cinema.ts'
import { mission, type Actor } from './cast.ts'
import { moveFor, save, settings, store } from './state.ts'
import { zones } from './landmarkLayout.ts'
import data from '../data/roster.json'
export { zones }
let audio: AudioContext | undefined
let bar = 0
function tone(hz: number, gain: number, release: number) {
  if (!audio) return
  const osc = audio.createOscillator(),
    amp = audio.createGain(),
    t = audio.currentTime
  osc.frequency.value = hz
  osc.type = 'sine'
  osc.connect(amp)
  amp.connect(audio.destination)
  amp.gain.setValueAtTime(0.00001, t)
  amp.gain.exponentialRampToValueAtTime(0.00001 + settings.Master * gain, t + 0.021)
  amp.gain.exponentialRampToValueAtTime(0.00001, t + release)
  osc.start()
  osc.stop(t + release)
}
export function sound() {
  if (!audio) {
    audio = new AudioContext()
    window.setInterval(() => {
      if (document.hidden || settings.Theme === 'Silence') return
      const f = (
        settings.Theme === 'Tides'
          ? [294, 440, 587, 494, 392, 440, 370, 330]
          : [247, 370, 494, 587, 740, 659, 494, 330]
      )[bar++ % 8]!
      tone(f, 0.072 * settings.Music, 2.54)
      if (bar % 4 === 1) tone(f / 2, 0.059 * settings.Music, 3.4)
    }, 720)
  }
  enableSoundscape(audio)
  tone(763, 0.066 * settings.Effects, 0.24)
}
export class Game {
  mode = settings['Play intro'] ? 'intro' : 'title'
  from = 'play'
  active = 1
  page = 0
  tab = 0
  pose = false
  hidden = false
  zoom = 3.43
  heroYaw = 0
  heroAngle = 0
  player = new T.Vector3(0, 0, 10.61)
  yaw = 0
  pitch = 0.18
  dist = 4.5
  hour = 18.5
  speed = 0
  elevation = 0
  vy = 0
  clock = 0
  actionTime = 0
  last = 0
  introStart = 0
  chase = true
  keys = new Set<string>()
  near = -1
  text = ''
  textEnd = -1
  cd = [Array(5).fill(0), Array(5).fill(0)]
  skill = 0
  swing = 0
  sprint = false
  camera: T.PerspectiveCamera
  actors: Actor[]
  paint = () => {}
  apply = () => {}
  wave = -1
  hits = 0
  hostile = new T.Group()
  slash = new T.Group()
  bow = new BowVfx()
  pedestal = new T.Group()
  foes: T.Group[] = []
  rings: T.Group[] = []
  strike = 0
  endurance = 3
  stagger = 0
  interacting = false
  constructor(
    cam: T.PerspectiveCamera,
    actors: Actor[],
    readonly constrain: (from: T.Vector3, to: T.Vector3) => void,
  ) {
    this.camera = cam
    this.actors = actors
    scene.add(this.hostile, this.slash, this.bow.root)
    this.hostile.visible = this.slash.visible = false
    this.dist = settings['Follow distance']
    const podium = new Kit()
    podium.cyl(0, 0.036, 5.32, 1.12, 0.12, 0x283354, bronze, 48)
    podium.band(0, 0.097, 5.32, 1.04, 0.013, 0.021, G, bronze)
    podium.band(0, 0.098, 5.32, 0.88, 0.009, 0.012, A, light)
    podium.at(0, 0, 5.32, -2.73, () => {
      for (const radius of [1.32, 1.385])
        podium.arch(0, 1.01, -1.53, radius, 0.012, 0.013, G, bronze, -pi, pi, 128)
      for (let i = 0; i < 60; i++) {
        const a = (i * pi) / 30
        const pt = (r: number): [number, number, number] => [r * sin(a), 1.01 + r * cos(a), -1.53]
        podium.beam(pt(1.334), pt(i % 5 ? 1.36 : 1.449), 0.009, 0.012, G, bronze)
        if (!(i % 5)) podium.ball(...pt(1.425), 0.023, 0.023, 0.023, i % 3 ? G : A, i % 3 ? bronze : light)
      }
    })
    this.pedestal = podium.finish('showcase')
    this.pedestal.visible = false
    this.pedestal.position.set(0, 9.2, 22)
    const slash = new Kit()
    slash.arch(0, 0, 0, 1.54, 0.072, 0.043, A, light, -1.9, 1.7, 34)
    slash.finish('slash', this.slash)
    for (let i = 0; i < 5; i++) {
      const k = new Kit()
      k.cyl(0, 0.91, 0, 0.37, 0.91, 0x303048, bronze, 7, 0.59)
      k.ball(0, 1.62, 0, 0.276, 0.354, 0.267, 0x474164, bronze)
      k.box(0, 1.63, 0.204, 0.32, 0.052, 0.047, 0xff462e, light)
      for (const s of [-1, 1]) {
        k.beam([0.16 * s, 1.75, 0], [0.36 * s, 2.1, -0.13], 0.084, 0.092, G, bronze)
        k.ball(0.32 * s, 1.27, 0, 0.278, 0.24, 0.274, 0x74444e, bronze)
        k.beam([0.36 * s, 1.25, 0], [0.54 * s, 0.67, 0.21], 0.168, 0.18, 0x2c3141, bronze)
        k.beam([0.14 * s, 0.62, 0], [0.22 * s, 0.02, 0], 0.167, 0.18, 0x29263f, bronze)
      }
      this.foes.push(k.finish('sentinel', this.hostile))
      k.band(0, 0.136, 0, 1.7, 0.026, 0.05, 0xff4518, light)
      this.rings.push(k.finish('warning', this.hostile))
    }
  }
  go(mode: string) {
    // The viewing dais is across the bay. Switch with a quick lens transition instead of flying through buildings.
    const onDais = (m: string) => m === 'heroes' || m === 'system'
    if (onDais(this.mode) !== onDais(mode)) {
      this.chase = false
      if (!settings['Reduced motion'] && !new URLSearchParams(location.search).has('manual')) {
        document.querySelector('canvas')?.animate(
          [
            { filter: 'blur(6px) brightness(.4)', transform: 'scale(1.025)' },
            { filter: 'none', transform: 'scale(1)' },
          ],
          { duration: 330, easing: 'ease-out' },
        )
      }
    }
    if (this.mode === 'title' || this.mode === 'play' || this.mode === 'system' || this.mode === 'sit')
      this.from = this.mode
    if (mode === 'play' && this.mode === 'sit') this.player.fromArray(zones[6]!.pos)
    if (mode === 'play' && this.mode === 'title') {
      this.yaw = 0
      this.pitch = 0.16
      this.actors[this.active]!.root.rotation.y = pi
    }
    if (mode === 'play' && ['heroes', 'system'].includes(this.mode))
      this.actors[this.active]!.root.rotation.y = this.yaw + pi
    this.mode = mode
    this.tab = this.page = 0
    this.hidden = false
    this.keys.clear()
    if (mode === 'heroes' || mode === 'system') {
      this.heroYaw = this.heroAngle = 0
      this.zoom = 3.43
    }
    if (mode === 'play') this.camera.clearViewOffset()
    if (mode === 'intro') this.introStart = this.clock
    this.paint()
  }
  close() {
    if (this.mode === 'intro') this.go('title')
    else if (this.mode === 'play') this.go('system')
    else if (this.mode === 'system' || this.mode === 'sit') this.go('play')
    else if (this.mode !== 'title') this.go(this.from)
  }
  note(s: string) {
    this.text = s
    this.textEnd = this.clock + 2.5
  }
  visit(i: number) {
    if (save.found.includes(i)) return
    save.found.push(i)
    save.coins += 15
    save.shards++
    store()
    this.note((settings.Language === 'Tiếng Việt' ? zones[i]!.vi : zones[i]!.name) + ' · +15 ◈')
  }
  travel(i: number, discover = true) {
    if (this.wave >= 0) {
      this.note(
        settings.Language === 'Tiếng Việt'
          ? 'Hãy rời nhiệm vụ trước khi dịch chuyển'
          : 'Leave the mission before traveling',
      )
      return
    }
    const z = zones[i]!
    this.bow.clear()
    this.player.fromArray(z.pos)
    this.yaw = z.yaw
    this.elevation = this.vy = 0
    this.pitch = i === 0 ? -0.032 : 0.21
    this.go('play')
    if (discover) this.visit(i)
    this.near = i
    this.chase = false
    this.paint()
  }
  sit() {
    this.go('sit')
    this.player.fromArray(plan.pergola.seat.pos)
    this.yaw = plan.pergola.seat.yaw
    this.pitch = 0.17
  }
  swap(i: number) {
    if (this.active !== i) this.bow.clear()
    this.actors[i]!.root.rotation.y = this.actors[this.active]!.root.rotation.y
    this.active = i
    this.paint()
  }
  interact() {
    if (this.near < 0 || this.wave >= 0) return
    this.visit(this.near)
    if (this.near === 6) this.sit()
    else this.go(['campaign', 'events', 'armory', 'map', 'forge', 'cafe'][this.near]!)
  }
  launch() {
    if (this.mode !== 'campaign' || this.wave >= 0) return
    if (this.near !== 0) { this.travel(0); return }
    this.go('play')
    this.player.set(0, 0, 4.89)
    this.yaw = 0
    this.pitch = 0.24
    this.endurance = 3
    this.near = -1
    this.elevation = this.vy = 0
    this.wave = 0
    this.swing = this.stagger = 0
    this.bow.clear()
    this.cd.forEach(slots => slots.fill(0))
    this.hostile.visible = true
    this.next()
  }
  next() {
    this.strike = this.actionTime + 3
    this.hits = 0
    const waves = mission.waves[this.wave]!.monsters
    this.foes.forEach((f, i) => {
      const id = waves[i]
      f.visible = !!id
      this.rings[i]!.visible = false
      f.name = id ?? ''
      f.userData.hp = id === mission.boss ? 420 : 65
      f.position.set((i - 2) * 2, 0.16, -3 + sin(i))
      f.scale.setScalar(id === mission.boss ? 1.46 : 1)
    })
    this.paint()
  }
  leave(won: boolean) {
    if (this.wave < 0 || (won && this.wave !== mission.waves.length)) return
    const lost = !won && this.endurance <= 0
    this.swing = 0
    this.bow.clear()
    this.hostile.visible = false
    this.wave = -1
    if (won) {
      save.clears++
      save.coins += 150
      save.shards += 4
      save.xp += data.progression[0]!
      store()
    }
    this.travel(0, false)
    const vi = settings.Language === 'Tiếng Việt'
    if (won) this.note((vi ? 'Chiến thắng' : 'Victory') + ' · +150 ◈  +4 ✧  +' + data.progression[0] + ' XP')
    else if (lost) this.note(vi ? 'Thất bại · Trở về Khe Nứt' : 'Defeated · Back at the Rift')
    else this.note(vi ? 'Đã rút lui' : 'Retreated')
  }
  attack(slot: number) {
    if (this.mode !== 'play' || !Number.isInteger(slot) || slot < 0 || slot > 4) return
    const move = moveFor(this.active, slot)
    if (this.cd[this.active]![slot] > this.actionTime || this.swing > this.actionTime + 0.32) return
    this.cd[this.active]![slot] = this.actionTime + move.cd
    this.skill = slot
    this.swing = this.actionTime + 0.5
    tone(213 + slot * 95, 0.13 * settings.Effects, 0.34)
    const targets = this.wave < 0 ? [] :
      this.foes.filter(f => f.visible && f.position.distanceTo(this.player) <= move.reach)
    if (this.active === 1) this.bow.release(this.actors[1]!, this.camera, roxieLead(targets,slot,mission.boss).map(f => {
      const at = f.position.clone()
      at.y += f.scale.y * 1.04
      return at
    }), this.actionTime, move.reach, slot)
    if (this.wave < 0) return
    for (const f of targets) {
      f.userData.hp -= move.damage
      f.visible = f.userData.hp > 0
      if (!f.visible) {
        this.hits++
        this.rings[this.foes.indexOf(f)]!.visible = false
      }
    }
    if (this.foes.every((f) => !f.visible)) {
      if (++this.wave === mission.waves.length) this.leave(true)
      else this.next()
    }
  }
  combat(dt: number) {
    if (this.wave < 0) return
    const fire = this.actionTime >= this.strike
    this.foes.forEach((f, i) => {
      this.rings[i]!.visible = f.visible && this.strike - this.actionTime < 0.92
      if (!f.visible) return
      const dir = this.player.clone().sub(f.position)
      dir.y = 0
      const dist = dir.length()
      if (this.strike - this.actionTime > 0.92 && dist > 1.33)
        f.position.addScaledVector(dir.normalize(), 1.74 * dt)
      f.rotation.y = Math.atan2(dir.x, dir.z)
      f.position.y = 0.18 + 0.06 * sin(this.actionTime * 3 + i)
      this.rings[i]!.position.copy(f.position).setY(0)
      if (fire && dist < 1.7 && this.elevation < 0.35 && this.stagger < this.actionTime) {
        this.stagger = this.actionTime + 0.42
        this.endurance--
      }
    })
    if (fire) {
      this.strike = this.actionTime + Math.max(2, mission.skills[this.wave]!.cd * 0.34)
      if (this.endurance <= 0) this.leave(false)
      this.paint()
    }
  }
  key(code: string) {
    if (code === 'F1') {
      if (this.mode === 'settings') this.close()
      else if (['play', 'title', 'system'].includes(this.mode)) this.go('settings')
      return
    }
    if (code === 'Escape') {
      if (this.hidden) {
        this.hidden = false
        this.paint()
        return
      }
      this.close()
      return
    }
    if (this.mode === 'intro') {
      if (code === 'Space') this.go('title')
      return
    }
    if (this.mode === 'sit' && (code === 'KeyF' || code === 'KeyE')) {
      this.go('play')
      return
    }
    if (code === 'KeyP') {
      if (this.mode === 'photo') this.close()
      else if (this.mode === 'sit') {
        this.hidden = !this.hidden
        this.paint()
      } else if (this.mode === 'play') this.go('photo')
      return
    }
    if (this.mode === 'photo') {
      if (code === 'KeyH') {
        this.hidden = !this.hidden
        this.paint()
      }
      if (code === 'Enter') this.snapshot()
      return
    }
    if (['play', 'heroes', 'system', 'forge', 'armory'].includes(this.mode) && ['Digit1', 'Digit2'].includes(code)) {
      this.swap(code === 'Digit1' ? 1 : 0)
      return
    }
    if (this.mode === 'title' && code === 'Enter') {
      this.go('play')
      return
    }
    const panel = (
      { KeyC: 'heroes', KeyB: 'inventory', KeyJ: 'campaign', KeyM: 'map' } as Record<string, string>
    )[code]
    if (panel) {
      if (this.wave >= 0 && (panel === 'campaign' || panel === 'map')) {
        this.note(settings.Language === 'Tiếng Việt' ? 'Hãy rút lui trước' : 'Retreat from the mission first')
        return
      }
      if (this.mode === panel) this.close()
      else if ((this.mode === 'play' || this.mode === 'title') && !(this.wave >= 0 && panel === 'map'))
        this.go(panel)
      return
    }
    if (this.mode !== 'play') return
    this.keys.add(code)
    if (code === 'ShiftLeft' && settings.Sprint === 'Toggle') this.sprint = !this.sprint
    if (code === 'KeyK') this.attack(0)
    if (code === 'Space' && this.elevation === 0) this.vy = 5.14
    if ((code === 'KeyF' || (code === 'KeyE' && settings.Interact === 'E')) && this.near >= 0) {
      this.interact()
      return
    }
    const slot = ['', 'KeyQ', 'KeyX', 'KeyE', 'KeyR'].indexOf(code)
    if (code === 'KeyG') {
      settings['Bounced light'] = !settings['Bounced light']
      this.apply()
      store()
      return
    }
    if (slot > 0) this.attack(slot)
    else if (code === 'KeyT') {
      this.hour = this.hour > 18 ? 16.5 : 18.5
      this.paint()
    }
  }
  snapshot() {
    const a = document.createElement('a')
    a.href = document.querySelector('canvas')!.toDataURL()
    a.download = 'Sanctuary.png'
    a.click()
  }
  walk(dt: number) {
    const k = (id: string) => +this.keys.has(id)
    const dx = k('KeyD') - k('KeyA'),
      dz = k('KeyS') - k('KeyW')
    const step = new T.Vector3(dx, 0, dz).normalize().applyAxisAngle(new T.Vector3(0, 1, 0), this.yaw)
    const moving = step.length() > 0
    this.speed = moving ? ((settings.Sprint === 'Toggle' ? this.sprint : k('ShiftLeft')) ? 1 : 0.51) : 0
    const n = Math.ceil(dt / 0.019)
    for (let j = 0; j < n; j++) {
      for (const axis of ['x', 'z'] as const) {
        const p = this.player.clone()
        p[axis] += (step[axis] * this.speed * dt * 5.2) / n
        if (this.wave >= 0 && Math.hypot(p.x, p.z) > 7.66) continue
        const y = ground(p.x, p.y, p.z)
        if (y !== null) this.player.set(p.x, y, p.z)
      }
      this.vy -= (12 * dt) / n
      this.elevation = Math.max(0, this.elevation + (this.vy * dt) / n)
      if (!this.elevation) this.vy = 0
    }
    if (moving) {
      const root = this.actors[this.active]!.root
      const diff = Math.atan2(step.x, step.z) - root.rotation.y
      root.rotation.y += Math.atan2(sin(diff), cos(diff)) * (1 - Math.exp(-18 * dt))
    }
    const near =
      this.wave < 0
        ? zones.findIndex((z) => this.player.distanceTo(new T.Vector3().fromArray(z.pos)) < z.radius)
        : -1
    if (near !== this.near) {
      this.near = near
      this.paint()
    }
    this.combat(dt)
  }
  update(t: number, manual = false, movie = false) {
    const dt = T.MathUtils.clamp(t - this.last, 0, 0.1)
    this.last = t
    this.clock = t
    const cam = this.camera,
      actor = this.actors[this.active]!,
      a = actor.root
    const intro = movie || this.mode === 'intro'
    if (intro && t - this.introStart >= 20 && !manual) this.go('title')
    this.pedestal.visible = this.mode === 'heroes' || this.mode === 'system'
    const m = movie ? 'intro' : this.mode
    if (m === 'intro' || m === 'title' || ((m === 'time' || m === 'settings') && this.from === 'title')) {
      this.speed = 0
      cinematic(
        m === 'intro' ? t - this.introStart : 20 + Math.max(0, t - this.introStart - 20),
        cam,
        this.actors,
      )
    } else {
      const exhibit = m === 'system' || m === 'heroes',
        sit = m === 'sit' || (m === 'photo' && this.from === 'sit')
      if (m === 'play' && !document.hidden) {
        this.actionTime += dt
        this.walk(dt)
      } else this.speed = 0
      for (const c of this.actors) c.root.visible = c === actor
      if (exhibit) a.position.set(0, 9.298, 27.32)
      else a.position.copy(this.player)
      a.position.y += this.elevation
      if (exhibit)
        a.rotation.y = -2.73 + (this.heroAngle = T.MathUtils.damp(this.heroAngle, this.heroYaw, 18, dt))
      else if (sit) a.rotation.y = 1.095
      const dist = exhibit ? (m === 'heroes' ? this.zoom : 3.43) : sit ? 3.04 : this.dist
      const pitch = exhibit ? 0.028 : this.pitch,
        yaw = exhibit ? -2.73 : this.yaw
      const look = a.position.clone()
      look.y += exhibit ? (dist < 1 ? 1.542 : dist < 2 ? 1.295 : 0.925) : sit ? 1.18 : 1.31
      const fov = exhibit ? 36 : m === 'photo' ? this.photoFov : settings['Field of view']
      const dest = new T.Vector3(sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch))
        .multiplyScalar(dist)
        .add(look)
      if (exhibit) {
        const offset = dist * Math.tan((fov * pi) / 360) * cam.aspect * 0.362
        look.x -= offset * cos(yaw)
        dest.x -= offset * cos(yaw)
        look.z += offset * sin(yaw)
        dest.z += offset * sin(yaw)
      }
      if (!exhibit) this.constrain(look, dest)
      const factor =
        manual || !this.chase || settings['Reduced motion'] ? 1 : 1 - Math.exp(-settings.Damping * dt)
      this.chase = true
      cam.position.lerp(dest, factor)
      if (m === 'play') this.constrain(look, cam.position)
      cam.fov = T.MathUtils.lerp(cam.fov, fov, factor)
      cam.quaternion.slerp(
        new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(dest, look, cam.up)),
        factor,
      )
      cam.updateProjectionMatrix()
    }
    const hit = m === 'play' && this.swing > this.actionTime ? sin((this.swing - this.actionTime) * tau) : 0
    this.actors.forEach((c, i) =>
      c.pose(
        t,
        i === this.active ? this.speed : 0,
        m === 'sit',
        hit,
        this.skill,
        this.pose && ['heroes', 'photo'].includes(m),
        this.elevation > 0.05,
        m === 'heroes' || m === 'system',
        m === 'intro' || m === 'title',
      ),
    )
    this.bow.update(this.actionTime, m === 'play', settings['Reduced motion'])
    this.slash.visible = this.active === 0 && hit > 0 && m === 'play'
    if (this.slash.visible) {
      this.slash.position.copy(a.position)
      this.slash.position.y += 1
      this.slash.rotation.set(pi / 2, hit * 3, 0.21)
    }

  }
  photoFov = 52
}
