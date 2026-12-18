import assert from 'node:assert/strict'
import { Group, PerspectiveCamera, Vector3 } from 'three'
import { Game } from '../src/hub/game.ts'
import { moveFor, settings } from '../src/hub/state.ts'

globalThis.document = { hidden: false }
globalThis.location = { search: '?manual' }
const party = ['Traveler', 'Mira'].map(name => {
  const root = new Group(), hand = new Group(), item = new Group()
  root.name = name
  root.add(hand)
  hand.add(item)
  hand.position.set(.31, 1.3, -.72)
  return { root, item, pose(time, speed, sit, attack, slot, show, air, showcase, cinema, turnRate, phase) {
    hand.rotation.z = 2 * phase
    this.sample = {time, turnRate, phase}
  }}
})
const game = new Game(new PerspectiveCamera(), party, () => {})
const advance = dt => game.update(game.clock + dt, true)
const near = (a, b) => assert(Math.abs(a-b) < 1e-6, a+' != '+b)
function bossRoom(index, distance = 1) {
  if (game.wave >= 0) game.leave(false)
  game.travel(0, false)
  game.go('campaign')
  game.launch()
  game.swap(index)
  game.wave = 3
  game.next()
  const boss = game.foes.find(f => f.visible && f.name === '2204')
  game.player.copy(boss.position).setY(0).z += distance
  return boss
}
const windows = [[13,22,45,45],[11,24,48,50],[16,32,54,40],[21,38,70,65]]
for (const [i, [start, end, length, stop]] of windows.entries()) {
  const slot = i+1
  for (const [index, actor] of party.entries()) {
    const boss = bossRoom(index)
    const {damage, cd} = moveFor(index, slot)
    const t0 = game.actionTime
    game.attack(slot)
    advance(.08)
    advance(.5 * start / length - .081)
    assert.equal(boss.userData.hp, boss.userData.maxHp)
    assert.equal(game.slash.visible, false)
    advance(.002)
    assert.equal(game.slash.visible, true)
    assert.equal(boss.userData.hp, boss.userData.maxHp - damage)
    near(game.hitstop, stop / 1000)
    if (stop) {
      const {time, phase} = actor.sample
      const clock = game.actionTime
      const player = game.player.clone()
      game.key('KeyA')
      advance(stop / 2000)
      game.keys.clear()
      near(actor.sample.phase, phase)
      near(actor.sample.time, time)
      near(game.actionTime - clock, stop / 2000)
      assert(game.player.distanceTo(player) > 0)
      advance(stop / 2000)
    }
    near(game.cd[index][slot], t0 + cd)
    near(game.swing, t0 + .5)
    const geometry = game.slash.geometry
    const tip = new Vector3(...(index ? [0,.644,-.132] : [.022,1.03,0])).applyMatrix4(actor.item.matrixWorld)
    const tipIndex = geometry.index.getX(geometry.drawRange.count - 1)
    near(tip.distanceTo(new Vector3().fromBufferAttribute(geometry.attributes.position, tipIndex)), 0)
    advance(.07)
    advance(.5 * (end - start) / length - .072)
    assert.equal(game.slash.visible, true)
    advance(.002)
    assert.equal(game.slash.visible, false)
    assert.equal(boss.userData.hp, boss.userData.maxHp - damage)
    const at = game.player.clone()
    game.key(index ? 'ShiftLeft' : 'KeyD')
    game.keys.delete('ShiftLeft')
    advance(.05)
    assert.equal(game.skillPhase, -1)
    assert(game.player.distanceTo(at) > (index ? .4 : .1))
    game.keys.clear()
  }
}
const missed = bossRoom(0, 7)
game.attack(1)
advance(.1)
advance(.1)
near(game.hitstop, 0)
assert.equal(missed.userData.hp, missed.userData.maxHp)
game.swap(1)
assert.equal(game.slash.visible, false)
settings['Reduced motion'] = true
const boss = bossRoom(1)
game.attack(4)
advance(.1)
advance(.1)
assert(boss.userData.hp < boss.userData.maxHp)
near(game.hitstop, 0)
assert.equal(game.slash.visible, false)
settings['Reduced motion'] = false
game.leave(false)
game.yaw = 1
party[1].root.rotation.y = Math.PI
advance(.05)
near(party[1].root.rotation.y, Math.PI)
game.yaw = 1.3
advance(.05)
assert(party[1].sample.turnRate > 0)
for (let i = 0; i < 10; i++) advance(.05)
assert(Math.abs(Math.sin(party[1].root.rotation.y - game.yaw)) < .02)
console.log('Verified skill contacts, grip, hitstop, cancellations, misses, reduced motion and idle pivot')
