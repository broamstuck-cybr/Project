import { enableSoundscape } from './soundscape.ts'
import { Impact } from './impact.ts'
import { SkillTrail, strikes } from './skill-trail.ts'
import { BowVfx, archerLead } from './projectile.ts'
import { T, plan, scene, pi, sin, cos, Kit, A, G, light, bronze } from './kit.ts'
import { ground } from './world.ts'
import { cinematic } from './cinema.ts'
import type { Actor } from './cast.ts'
import { power, relics } from './equipment.ts'
import { moveFor, save, settings, store } from './state.ts'
import { zones } from './landmarkLayout.ts'
import { animateSentinel, dressSentinel } from './sentinels.ts'
import { canEnter, chapters, threat, warningTime } from './campaign.ts'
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
export function sound(kind: 'click' | 'tab' | 'confirm' | 'close' = 'click') {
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
  if (kind === 'tab') tone(920, 0.045 * settings.Effects, 0.14)
  else if (kind === 'confirm') tone(660, 0.068 * settings.Effects, 0.28)
  else if (kind === 'close') tone(420, 0.048 * settings.Effects, 0.18)
  else tone(763, 0.052 * settings.Effects, 0.18)
}
const up = new T.Vector3(0, 1, 0)
const swingDuration = .5
const markerPlane = new T.CircleGeometry(1, 72).rotateX(-pi / 2)
function dangerMarker() {
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { hole: { value: 0 }, progress: { value: 0 } },
    vertexShader: `
      varying vec2 coord;
      void main(){
        coord = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 coord;
      uniform float hole, progress;
      void main(){
        float radius = length(coord);
        if(radius < hole) discard;
        float width = max(.014, fwidth(radius)*1.3);
        float edge = 1. - smoothstep(width, width*2., min(1.-radius, hole>0.?radius-hole:1.));
        float angle = atan(coord.y,coord.x);
        float ticks = smoothstep(.85,.98,cos(angle*16.)) * smoothstep(.86,.94,radius);
        float wave = 1. - smoothstep(width, width*2., abs(radius-mix(hole,1.,progress)));
        vec3 ember = mix(vec3(1.5,.047,.012),vec3(2.3,.64,.09),max(ticks, wave));
        gl_FragColor = vec4(ember, min(.95, .12 + .2*progress + .7*edge + .56*wave + .48*ticks));
      }`,
  })
  const mesh = new T.Mesh(markerPlane, material)
  mesh.renderOrder = 4
  mesh.visible = false
  return mesh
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
  heroYawVel = 0
  heroAngle = 0
  player = new T.Vector3(0, 0, 10.61)
  yaw = 0
  pitch = 0.18
  yawTarget = 0
  pitchTarget = 0.18
  dist = 4.5
  hour = 16.5
  speed = 0
  elevation = 0
  vy = 0
  private coyote = 0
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
  comboStep = 0
  private comboResetAt = 0
  private bufferedSlot = -1
  sprint = false
  dashCd = 0
  stamina = 100
  private staminaIdleAt = -10
  private mouseActiveAt = -10
  pointerLocked = false
  photoFilter = 'none'
  photoPose = 'idle'
  photoDist = 3.6
  popups: { text: string; world: T.Vector3; born: number; crit: boolean; color: string }[] = []
  private smoothPace = 0
  camera: T.PerspectiveCamera
  actors: Actor[]
  paint = () => {}
  apply = () => {}
  chapter = Math.min(save.completed, chapters.length - 1)
  wave = -1
  private turn = 0
  private turnRate = 0
  private guardReady = 0
  hits = 0
  hostile = new T.Group()
  private readonly trail = new SkillTrail()
  readonly slash = this.trail.mesh
  private readonly turnTarget = new T.Quaternion()
  private turning = false
  private readonly dash = new T.Vector3()
  private dashTime = 0
  private armed = false
  private readonly struck = new Set<T.Group>()
  private readonly poseDelay = [0, 0]
  private impulseAt = -Infinity
  private paused = 0
  hitstop = 0
  get skillPhase() {
    const left = this.swing - this.actionTime
    if (left <= 1e-9) return -1
    const {start, end} = strikes[this.skill]!
    const phase = 1 - (left + this.paused) / swingDuration
    if (Math.abs(phase - start) < 1e-9) return start
    if (Math.abs(phase - end) < 1e-9) return end
    if (!this.paused || phase <= end) return phase
    // WHY: Absorb contact time in the recovery so a cast still finishes at exactly 500 ms.
    const recovery = swingDuration * (1 - end) - this.paused
    return 1 - (1 - end) * left / recovery
  }
  bow = new BowVfx()
  private impact = new Impact()
  pedestal = new T.Group()
  foes: T.Group[] = []
  rings: ReturnType<typeof dangerMarker>[] = []
  strike = 0
  endurance = 3
  stagger = 0
  interacting = false
  private readonly focus = new T.Vector3()
  private readonly facing = new T.Vector3()
  readonly constrain: Awaited<ReturnType<typeof import('./boom.ts').cameraArm>>
  constructor(
    cam: T.PerspectiveCamera,
    actors: Actor[],
    constrain: Game['constrain'],
  ) {
    this.constrain = constrain
    this.camera = cam
    this.actors = actors
    for (const {root} of actors) root.rotation.reorder('YXZ')
    this.hostile.add(this.impact.mesh)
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
    for (let i = 0; i < 5; i++) {
      const sentinel = new T.Group()
      this.foes.push(sentinel)
      this.hostile.add(sentinel)
      const marker = dangerMarker()
      this.rings.push(marker)
      this.hostile.add(marker)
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
      this.yaw = this.yawTarget = 0
      this.pitch = this.pitchTarget = 0.16
      this.actors[this.active]!.root.rotation.y = pi
    }
    if (mode !== 'play') this.releasePointerLock()
    if (mode === 'photo') {
      this.photoDist = Math.min(7, Math.max(1.4, this.dist))
      if (!this.photoPose) this.photoPose = this.pose ? 'weapon' : 'idle'
    }
    if (mode === 'play' && ['heroes', 'system'].includes(this.mode))
      this.actors[this.active]!.root.rotation.y = this.yaw + pi
    this.mode = mode
    this.tab = this.page = 0
    if (mode === 'inventory') {
      this.page = this.active
      this.tab = -1
    }
    this.hidden = false
    this.keys.clear()
    if (mode === 'heroes' || mode === 'system') {
      this.heroYaw = this.heroAngle = this.heroYawVel = 0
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
    const vi = settings.Language === 'Tiếng Việt'
    const item = relics.find(r => 'zone' in r && r.zone === i)
    const loot = item ? ' · ' + (vi ? item.vi : item.en) + ' [B]' : ''
    this.note((vi ? zones[i]!.vi : zones[i]!.name) + ' · +15 ◈  +1 ✧' + loot)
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
    this.resetStrike()
    this.bow.clear()
    this.player.fromArray(z.pos)
    this.yaw = this.yawTarget = z.yaw
    this.elevation = this.vy = 0
    this.pitch = this.pitchTarget = i === 0 ? -0.032 : 0.21
    this.go('play')
    if (discover) this.visit(i)
    this.near = i
    this.chase = false
    this.paint()
  }
  sit() {
    this.resetStrike()
    this.go('sit')
    this.player.fromArray(plan.pergola.seat.pos)
    this.yaw = this.yawTarget = plan.pergola.seat.yaw
    this.pitch = this.pitchTarget = 0.17
  }
  swap(i: number) {
    if (this.active !== i) {
      this.resetStrike()
      this.bow.clear()
    }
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
  selectChapter(index: number) {
    if (this.mode !== 'campaign' || this.wave >= 0 || !canEnter(index, save.completed)) return
    this.chapter = index
    this.paint()
  }
  launch() {
    if (this.mode !== 'campaign' || this.wave >= 0 || !canEnter(this.chapter, save.completed)) return
    if (this.near !== 0) { this.travel(0); return }
    const stage = chapters[this.chapter]!
    this.go('play')
    this.player.set(stage.x, 0, stage.z + 4.89)
    this.actors[this.active]!.root.rotation.y = pi
    this.chase = false
    this.yaw = this.yawTarget = 0
    this.pitch = this.pitchTarget = 0.24
    this.endurance = 3
    this.near = -1
    this.elevation = this.vy = 0
    this.wave = 0
    this.resetStrike()
    this.stagger = this.guardReady = 0
    this.bow.clear()
    this.cd.forEach(slots => slots.fill(0))
    this.hostile.visible = true
    this.textEnd = -1
    this.next()
  }
  next() {
    this.armed = false
    this.strike = this.actionTime + 3
    this.hits = this.turn = 0
    const stage = chapters[this.chapter]!
    const { monsters } = stage.waves[this.wave]!
    this.foes.forEach((f, i) => {
      const id = monsters[i]
      f.visible = !!id
      this.rings[i]!.visible = false
      if (!id) return
      const boss = id === stage.boss
      f.name = id
      f.userData.hp = f.userData.maxHp = boss ? stage.bossHp : stage.hp
      f.userData.hitAt = -1
      f.rotation.set(0, 0, 0)
      const offset = this.chapter === 0 ? i - 2 : i - (monsters.length - 1) / 2
      f.position.set(stage.x + offset * 2, .16, stage.z - 3 + sin(i))
      f.scale.setScalar(boss ? 1.46 : 1)
      const astral = id === 'astronomer' || id === 'warden' || (boss && this.chapter === 2)
      dressSentinel(f, astral, threat(id, 0).aimed || id === 'astronomer', boss)
    })
    this.paint()
  }
  leave(won: boolean) {
    const stage = chapters[this.chapter]!
    if (this.wave < 0 || (won && this.wave !== stage.waves.length)) return
    const lost = !won && this.endurance <= 0
    this.hostile.visible = false
    this.wave = -1
    this.travel(0, false)
    const vi = settings.Language === 'Tiếng Việt'
    if (won) {
      const reward = this.chapter === save.completed
        ? relics.find(r => 'chapter' in r && r.chapter === this.chapter)
        : undefined
      const finale = this.chapter === chapters.length - 1 && save.completed < chapters.length
      save.clears++
      save.coins += stage.coins
      save.shards += stage.shards
      save.xp += stage.xp
      save.completed = Math.max(save.completed, this.chapter + 1)
      this.chapter = Math.min(this.chapter + 1, chapters.length - 1)
      const persisted = store() && settings['Save progress']
      const label = finale ? (vi ? 'Hoàn thành hải trình' : 'Voyage complete') : (vi ? 'Chiến thắng' : 'Victory')
      const detail = persisted ? '' : (vi ? ' · Chưa lưu' : ' · Unsaved')
      const loot = reward ? ' · ' + (vi ? reward.vi : reward.en) + ' [B]' : ''
      this.note(label + ' · +' + stage.coins + ' ◈  +' + stage.shards + ' ✧  +' + stage.xp + ' XP' + loot + detail)
      this.textEnd = this.clock + 4.5
      tone(finale ? 988 : 783, .1 * settings.Effects, 1.3)
      this.paint()
    } else if (lost) this.note(vi ? 'Thất bại · Trở về Khe Nứt' : 'Defeated · Back at the Rift')
    else this.note(vi ? 'Đã rút lui' : 'Retreated')
  }
  releasePointerLock() {
    this.pointerLocked = false
    if (typeof document !== 'undefined' && document.pointerLockElement && typeof document.exitPointerLock === 'function') {
      try { document.exitPointerLock() } catch {}
    }
  }
  lookDelta(dx: number, dy: number) {
    const s = settings.Sensitivity * 0.0046
    this.mouseActiveAt = this.clock
    this.yawTarget -= dx * s
    this.pitchTarget = Math.max(-0.22, Math.min(1.28, this.pitchTarget + dy * s * (settings['Invert Y'] ? -1 : 1)))
    if (settings['Reduced motion']) {
      this.yaw = this.yawTarget
      this.pitch = this.pitchTarget
    }
  }
  private resetStrike() {
    this.swing = this.paused = this.hitstop = this.dashTime = 0
    this.impulseAt = -Infinity
    this.bufferedSlot = -1
    this.armed = this.turning = false
    this.struck.clear()
    this.trail.clear()
  }
  dashBurst() {
    if (this.mode !== 'play' || this.actionTime < this.dashCd || this.elevation > 0.2) return false
    const step = this.direction()
    this.resetStrike()
    this.dashTime = 0.16
    this.dashCd = this.actionTime + 0.62
    this.stamina = Math.max(0, this.stamina - 18)
    this.staminaIdleAt = this.actionTime
    this.stagger = Math.max(this.stagger, this.actionTime + 0.24)
    if (step.lengthSq()) this.dash.copy(step)
    else this.dash.set(0, 0, 1).applyQuaternion(this.actors[this.active]!.root.quaternion)
    tone(440, 0.08 * settings.Effects, 0.18)
    return true
  }
  attack(slot: number) {
    if (this.mode !== 'play' || !Number.isInteger(slot) || slot < 0 || slot > 4) return
    if (this.cd[this.active]![slot] > this.actionTime || this.hitstop > 0) return
    if (this.swing > this.actionTime + 0.32) return
    if (this.swing > this.actionTime) {
      if (settings['Attack buffer'] && this.swing - this.actionTime <= 0.18) this.bufferedSlot = slot
      return
    }
    this.cd[this.active]![slot] = this.actionTime + moveFor(this.active, slot).cd
    this.skill = slot
    this.swing = this.actionTime + swingDuration
    this.paused = 0
    this.armed = true
    this.bufferedSlot = -1
    this.struck.clear()
    this.trail.clear()
    if (!slot) {
      if (this.actionTime > this.comboResetAt) this.comboStep = 0
      this.comboStep = (this.comboStep + 1) % 3
      this.comboResetAt = this.actionTime + 1.15
    }
    tone(213 + slot * 95 + (slot ? 0 : this.comboStep * 28), 0.13 * settings.Effects, 0.34)
    if (!slot) {
      const actor = this.actors[this.active]!
      if (!this.active) this.trail.sample(actor.item,actor.root.name,0,false)
      this.resolveStrike()
    }
  }
  private resolveStrike() {
    const slot = this.skill
    const stage = chapters[this.chapter]!
    const move = moveFor(this.active, slot)
    const targets = this.wave < 0 ? [] :
      this.foes.filter(f => f.visible && !this.struck.has(f) && f.position.distanceTo(this.player) <= move.reach)
    // WHY: A bow releases once. A blade can catch a new target until the active window closes.
    if (this.active === 1 || !slot || this.wave < 0) this.armed = false
    if (this.active === 1) this.bow.release(this.actors[1]!, this.camera, archerLead(targets,slot,stage.boss).map(f => {
      const at = f.position.clone()
      at.y += f.scale.y * 1.04
      return at
    }), this.actionTime, move.reach, slot)
    if (this.wave < 0) return
    for (const f of targets) {
      this.struck.add(f)
      const bonus = f.name === stage.boss ? power(save.gear, this.active, 'star') : 0
      const crit = slot === 4 || (!slot && this.comboStep === 2)
      const comboMult = !slot ? (this.comboStep === 2 ? 1.24 : this.comboStep === 1 ? 1.08 : 1) : 1
      const dmg = Math.round(move.damage * comboMult * (1 + bonus / 100))
      f.userData.hp -= dmg
      f.userData.hitAt = this.actionTime
      if (settings['Damage numbers']) {
        this.popups.push({
          text: String(dmg),
          world: f.position.clone().add(new T.Vector3((Math.random() - 0.5) * 0.45, f.scale.y * 1.45, (Math.random() - 0.5) * 0.35)),
          born: this.clock,
          crit,
          color: this.active ? '#2c8fa8' : '#d4952c',
        })
        if (this.popups.length > 14) this.popups.shift()
      }
      if (slot && f.name === '2204' && !settings['Reduced motion'] && settings['Hitstop']) {
        this.hitstop = strikes[slot]!.stop
        this.impulseAt = this.actionTime
      }
      f.visible = f.userData.hp > 0
      if (!settings['Reduced motion']) this.impact.emit(f.position,f.scale.y*1.04,this.actionTime,f.visible?'hit':'break')
      if (!f.visible) {
        this.hits++
        this.rings[this.foes.indexOf(f)]!.visible = false
      }
    }
    if (this.foes.every((f) => !f.visible)) {
      if (++this.wave === stage.waves.length) this.leave(true)
      else this.next()
    }
  }
  combat(dt: number) {
    if (this.wave < 0) return
    const stage = chapters[this.chapter]!
    const remaining = this.strike - this.actionTime
    const fire = remaining <= 0
    const reduced = settings['Reduced motion']
    this.foes.forEach((f, i) => {
      if (!f.visible) return
      const { outer, inner, aimed } = threat(f.name, this.turn)
      const dx = this.player.x - f.position.x, dz = this.player.z - f.position.z
      const dist = Math.hypot(dx, dz)
      const moving = remaining > warningTime && dist > (aimed ? 4.1 : 1.33)
      if (moving) {
        f.position.x += dx / dist * stage.speed * dt
        f.position.z += dz / dist * stage.speed * dt
      }
      const charge = Math.max(0, 1 - remaining / warningTime)
      const recoil = Math.max(0, 1 - (this.actionTime - f.userData.hitAt) / .21)
      const lean = reduced ? 0 : .14 * charge - .28 * recoil * recoil
      f.rotation.set(lean, Math.atan2(dx, dz), 0, 'YXZ')
      animateSentinel(f, reduced ? 0 : this.actionTime + i, moving && !reduced)
      if (f.name === stage.boss) {
        const halo = f.getObjectByName('crown')!
        halo.rotation.z = reduced ? 0 : this.actionTime * .54 + charge * .75
      }
      const marker = this.rings[i]!
      if (remaining > warningTime) return
      if (!marker.visible) {
        // WHY: A ranged strike commits to the first warning position, even if the player moves.
        marker.position.copy(aimed ? this.player : f.position).setY(.105)
        marker.scale.setScalar(outer)
        marker.material.uniforms.hole!.value = inner / outer
        marker.visible = true
      }
      marker.material.uniforms.progress!.value = reduced ? .6 : charge
      if (!fire) return
      marker.visible = false
      const range = Math.hypot(this.player.x - marker.position.x, this.player.z - marker.position.z)
      if (range >= inner && range < outer && this.elevation < .35 && this.stagger < this.actionTime) {
        this.stagger = this.actionTime + .42
        const guard = power(save.gear, this.active, 'pearl')
        if (guard && this.actionTime >= this.guardReady) {
          this.guardReady = this.actionTime + guard
          this.note(settings.Language === 'Tiếng Việt' ? 'Châu Hồ Gương đỡ đòn' : 'Mirror Pearl blocked a hit')
          if (!reduced) this.impact.emit(this.player,1.1,this.actionTime,'break')
          tone(693, .13 * settings.Effects, .47)
          return
        }
        this.endurance--
        if (!reduced) this.impact.emit(this.player,1.1,this.actionTime,'hurt')
        tone(95, .19 * settings.Effects, .38)
      }
    })
    if (fire) {
      this.turn++
      this.strike = this.actionTime + stage.waves[this.wave]!.interval
      if (this.endurance <= 0) this.leave(false)
      else this.paint()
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
    if (code === 'AltLeft' || code === 'AltRight') {
      this.releasePointerLock()
      return
    }
    if (['play', 'heroes', 'system', 'forge', 'armory', 'shop'].includes(this.mode) && ['Digit1', 'Digit2'].includes(code)) {
      this.swap(code === 'Digit1' ? 1 : 0)
      return
    }
    if (this.mode === 'title' && code === 'Enter') {
      this.go('play')
      return
    }
    const panel = (
      { KeyC: 'heroes', KeyB: 'inventory', KeyV: 'shop', KeyJ: 'campaign', KeyM: 'map' } as Record<string, string>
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
    if ((code === 'ShiftLeft' || code === 'ShiftRight') && this.skill && this.skillPhase > strikes[this.skill]!.end) {
      this.cancelRecovery(this.direction(), true)
    }
    if (code === 'KeyK') this.attack(0)
    if (code === 'Space' && (this.elevation === 0 || (this.coyote > 0 && this.vy <= 0))) {
      this.vy = 5.14
      this.coyote = 0
    }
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
    const src = document.querySelector('canvas')!
    const a = document.createElement('a')
    const filter = this.photoFilterCss()
    if (filter && filter !== 'none') {
      const off = document.createElement('canvas')
      off.width = src.width
      off.height = src.height
      const ctx = off.getContext('2d')!
      ctx.filter = filter
      ctx.drawImage(src, 0, 0)
      a.href = off.toDataURL()
    } else {
      a.href = src.toDataURL()
    }
    a.download = 'Sanctuary.png'
    a.click()
  }
  photoFilterCss() {
    return ({
      none: 'none',
      sunset: 'contrast(1.06) saturate(1.22) sepia(0.18) brightness(1.03)',
      afterlight: 'contrast(1.12) saturate(1.10) brightness(0.98) sepia(0.08)',
      moonlit: 'contrast(1.08) saturate(0.92) brightness(0.95) hue-rotate(12deg)',
      ivory: 'contrast(0.96) saturate(0.84) brightness(1.08) sepia(0.10)',
    } as Record<string, string>)[this.photoFilter] ?? 'none'
  }
  private direction() {
    const k = (id: string) => +this.keys.has(id)
    return new T.Vector3(k('KeyD') - k('KeyA'), 0, k('KeyS') - k('KeyW')).normalize().applyAxisAngle(up, this.yaw)
  }
  private cancelRecovery(step: T.Vector3, dash: boolean) {
    this.resetStrike()
    if (!dash || this.elevation) return
    this.dashTime = .12
    if (step.lengthSq()) this.dash.copy(step)
    else this.dash.set(0, 0, 1).applyQuaternion(this.actors[this.active]!.root.quaternion)
  }
  walk(dt: number) {
    // WHY: Hold just the attack clip and its pose clock. The encounter, movement and cooldowns keep advancing.
    const held = Math.min(dt, this.hitstop)
    this.hitstop -= held
    this.paused += held
    this.poseDelay[this.active]! += held
    const root = this.actors[this.active]!.root
    const step = this.direction()
    const input = step.lengthSq() > 0
    const shift = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')
    const window = strikes[this.skill]!
    if (this.skill && this.skillPhase > window.end && (input || shift)) this.cancelRecovery(step, shift)
    if (this.swing <= this.actionTime && this.bufferedSlot >= 0) {
      const nextSlot = this.bufferedSlot
      this.bufferedSlot = -1
      this.attack(nextSlot)
    }
    const dashStep = Math.min(dt, this.dashTime)
    this.dashTime -= dashStep
    if (dashStep) step.copy(this.dash)
    const moving = input || dashStep > 0
    const sprinting = input && (settings.Sprint === 'Toggle' ? this.sprint : shift)
    if (sprinting || dashStep > 0) {
      this.stamina = Math.max(0, this.stamina - 22 * dt)
      this.staminaIdleAt = this.actionTime
    } else if (this.actionTime - this.staminaIdleAt > 0.35) {
      this.stamina = Math.min(100, this.stamina + 28 * dt)
    }
    const targetPace = input ? (sprinting ? 1 : .51) : 0
    this.smoothPace = targetPace > this.smoothPace
      ? Math.max(targetPace, this.smoothPace)
      : T.MathUtils.damp(this.smoothPace, 0, 14, dt)
    this.speed = dashStep ? 1 : (input ? targetPace : (this.smoothPace > 0.04 ? this.smoothPace : 0))
    const distance = 9.8 * dashStep + (dt - dashStep) * targetPace * 5.2
    const stage = this.wave >= 0 ? chapters[this.chapter] : null
    const n = Math.ceil(Math.max(dt / 0.019, distance / .1))
    this.coyote = this.elevation === 0 ? 0.12 : Math.max(0, this.coyote - dt)
    for (let j = 0; j < n; j++) {
      let moved = false
      const airborne = this.elevation > 0.03 || this.vy > 0
      const absY = this.player.y + this.elevation
      for (const axis of ['x', 'z'] as const) {
        const p = this.player.clone()
        p[axis] += step[axis] * distance / n
        if (stage && Math.hypot(p.x - stage.x, p.z - stage.z) > 7.66) continue
        const y = stage && this.chapter > 0 ? 0 : ground(p.x, absY, p.z, 0.24, airborne)
        if (y !== null) {
          this.elevation = airborne || absY - y > 0.32 ? Math.max(0, absY - y) : 0
          this.player.set(p.x, y, p.z)
          moved = true
        }
      }
      // WHY: Rotated café and garden railings run obliquely to world axes; probe ±45° tangents so movement glides instead of snagging.
      if (!moved && moving && !stage) {
        const reach = distance / n
        const curAbsY = this.player.y + this.elevation
        for (const angle of [0.7854, -0.7854]) {
          const c = cos(angle),
            s = sin(angle)
          const p = this.player.clone()
          p.x += (step.x * c - step.z * s) * reach * 0.65
          p.z += (step.x * s + step.z * c) * reach * 0.65
          const y = ground(p.x, curAbsY, p.z, 0.24, airborne)
          if (y !== null) {
            this.elevation = airborne || curAbsY - y > 0.32 ? Math.max(0, curAbsY - y) : 0
            this.player.set(p.x, y, p.z)
            break
          }
        }
      }
      this.vy -= (12 * dt) / n
      this.elevation = Math.max(0, this.elevation + (this.vy * dt) / n)
      if (!this.elevation) {
        this.vy = 0
        if (!stage && ground(this.player.x, this.player.y, this.player.z, 0.24, false) === null) {
          for (const d of [0.32, 0.64, 0.96]) {
            let freed = false
            for (const angle of [0, 1.57, -1.57, 3.14]) {
              const tx = this.player.x + Math.sin(angle) * d, tz = this.player.z + Math.cos(angle) * d
              const y = ground(tx, this.player.y, tz, 0.24, false)
              if (y !== null) { this.player.set(tx, y, tz); freed = true; break }
            }
            if (freed) break
          }
        }
      }
    }
    const heading = moving ? Math.atan2(step.x, step.z) : this.yaw + pi
    const diff = heading - root.rotation.y
    const deltaYaw = Math.atan2(sin(diff), cos(diff))
    this.turning = !moving && !this.elevation && this.skillPhase < 0 &&
      Math.abs(deltaYaw) > (this.turning ? .012 : 65 * pi / 180)
    const blend = moving || this.turning ? 1 - Math.exp(-(moving ? 18 : 10) * dt) : 0
    if (blend) root.quaternion.slerp(this.turnTarget.setFromAxisAngle(up, heading), blend)
    this.turnRate = T.MathUtils.damp(this.turnRate, deltaYaw * blend / Math.max(dt, .001), 10, dt)
    if (this.armed && this.skillPhase >= window.start && this.skillPhase <= window.end) this.resolveStrike()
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
    if (m === 'intro' || m === 'title' || ((m === 'time' || m === 'settings' || m === 'shop') && this.from === 'title')) {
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
      if (exhibit) {
        if (Math.abs(this.heroYawVel) > 0.0005) {
          this.heroYaw += this.heroYawVel * dt
          this.heroYawVel *= Math.exp(-5.2 * dt)
        } else this.heroYawVel = 0
        a.rotation.y = -2.73 + (this.heroAngle = T.MathUtils.damp(this.heroAngle, this.heroYaw, 18, dt))
      }
      else if (sit) a.rotation.y = 1.095
      if (m === 'play' && !document.hidden) {
        if (!manual && !settings['Reduced motion']) {
          const camDamp = 1 - Math.exp(-22 * dt)
          this.yaw += (this.yawTarget - this.yaw) * camDamp
          this.pitch += (this.pitchTarget - this.pitch) * camDamp
        } else {
          this.yawTarget = this.yaw
          this.pitchTarget = this.pitch
        }
        if (!manual && settings['Auto-center'] && this.clock - this.mouseActiveAt > 0.7 && !this.pointerLocked) {
          const strafe = (+this.keys.has('KeyD')) - (+this.keys.has('KeyA'))
          if (strafe && !this.keys.has('KeyW') && !this.keys.has('KeyS')) {
            this.yawTarget -= strafe * 0.55 * dt
          }
        }
      }
      if (typeof document !== 'undefined' && typeof document.querySelector === 'function') {
        const el = document.querySelector('canvas')
        if (m === 'photo') {
          const f = this.photoFilterCss()
          if (el && el.style.filter !== f) el.style.filter = f === 'none' ? '' : f
        } else if (el && el.style.filter) el.style.filter = ''
      }
      this.popups = this.popups.filter(p => this.clock - p.born < 0.9)
      const dist = exhibit ? (m === 'heroes' ? this.zoom : 3.43) : sit ? 3.04 : m === 'photo' ? this.photoDist : this.dist
      const pitch = exhibit ? 0.028 : this.pitch,
        yaw = exhibit ? -2.73 : this.yaw
      const look = a.position.clone()
      look.y += exhibit ? (dist < 1 ? 1.542 : dist < 2 ? 1.295 : 0.925) : sit ? 1.18 : 1.31
      const combatZoom = settings['Combat zoom'] && this.wave >= 0 && m === 'play' ? 1.8 : 0
      const fov = exhibit ? 36 : m === 'photo' ? this.photoFov : settings['Field of view'] + (m === 'play' && this.speed > 0.75 && !settings['Reduced motion'] ? 2.6 : 0) + combatZoom
      const dest = new T.Vector3(sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch))
        .multiplyScalar(dist)
        .add(look)
      if (exhibit) {
        const halfHeight=dist*Math.tan(fov*pi/360)
        const portrait=cam.aspect<.8
        const offset = portrait ? 0 : halfHeight * cam.aspect * (m === 'heroes' ? 0.06 : 0.362)
        if(portrait){
          const lift=dist<1?.62:dist<2?.48:0
          look.y-=lift*halfHeight
          dest.y-=lift*halfHeight
        }
        look.x -= offset * cos(yaw)
        dest.x -= offset * cos(yaw)
        look.z += offset * sin(yaw)
        dest.z += offset * sin(yaw)
      }
      const offshore = this.wave >= 0 && this.chapter > 0
      if (offshore) dest.y = Math.max(.95, dest.y)
      else if (!exhibit) this.constrain(look, dest)
      const factor =
        manual || !this.chase || settings['Reduced motion'] ? 1 : 1 - Math.exp(-settings.Damping * dt)
      this.chase = true
      cam.position.lerp(dest, factor)
      if (m === 'play' && !offshore) this.constrain(look, cam.position)
      const recoil = this.actionTime - this.impulseAt
      if (m === 'play' && !settings['Reduced motion'] && recoil < .15) {
        const kick = .008 * dist * cos(32 * recoil) * (1 - recoil / .15) ** 2
        look.y += kick
        look.x += .48 * kick * cos(yaw)
        look.z -= .48 * kick * sin(yaw)
      }
      cam.fov = T.MathUtils.lerp(cam.fov, fov, factor)
      cam.quaternion.slerp(
        new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(dest, look, cam.up)),
        factor,
      )
      cam.updateProjectionMatrix()
    }
    const photoSkill = m === 'photo' && /^skill[1-4]$/.test(this.photoPose) ? Number(this.photoPose.slice(-1)) : 0
    const phase = m === 'play' ? this.skillPhase : photoSkill ? 0.44 : -1
    const hit = phase > 0 ? sin(phase * pi) : 0
    const onFoot = m === 'play' && !(this.wave >= 0 && this.chapter > 0)
    const look = this.focus
    let aim = false
    if (this.wave >= 0 && m === 'play') {
      let nearest = 144
      for (const foe of this.foes) if (foe.visible) {
        const d = foe.position.distanceToSquared(a.position)
        if (d < nearest) {
          nearest=d
          look.copy(foe.position)
          look.y += 1.16
          aim=true
        }
      }
    }
    if (!aim && !intro && m !== 'title') {
      const forward = this.facing.set(0,0,1).applyQuaternion(a.quaternion)
      const toCamera = look.subVectors(cam.position,a.position).setY(0).normalize()
      if (forward.dot(toCamera) > -.1) look.copy(cam.position)
      else {
        cam.getWorldDirection(look).multiplyScalar(6).add(a.position)
        look.y+=1.58
      }
      aim=true
    }
    this.actors.forEach((c, i) =>
      c.pose(
        t - this.poseDelay[i]!,
        i === this.active ? this.speed : 0,
        m === 'sit' || (m === 'photo' && this.from === 'sit'),
        i === this.active ? hit : 0,
        i === this.active ? (photoSkill || this.skill) : this.skill,
        (this.pose && ['heroes', 'photo'].includes(m)) || (m === 'photo' && this.photoPose === 'weapon'),
        this.elevation > 0.05,
        m === 'heroes' || m === 'system',
        m === 'intro' || m === 'title',
        i === this.active ? this.turnRate : 0,
        i === this.active ? phase : -1,
        i === this.active && onFoot ? this.constrain.footHeight : undefined,
        i === this.active && aim ? look : null,
        settings['Reduced motion'],
      ),
    )
    this.impact.update(this.actionTime,this.wave >= 0 && !settings['Reduced motion'])
    this.bow.update(this.actionTime, m === 'play', settings['Reduced motion'])
    const window = strikes[this.skill]!
    if (phase >= 0 && phase <= window.end && (this.skill || !this.active) && !settings['Reduced motion']) {
      this.trail.sample(actor.item, actor.root.name, phase * swingDuration, phase >= window.start)
    } else this.trail.clear()
  }
  photoFov = 52
}
