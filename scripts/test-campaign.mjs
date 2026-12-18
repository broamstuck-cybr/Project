import assert from 'node:assert/strict'
import { Group, PerspectiveCamera } from 'three'
import { Game } from '../src/hub/game.ts'
import { chapters } from '../src/hub/campaign.ts'
import { cleanSave, save } from '../src/hub/state.ts'

const storage = new Map()
Object.defineProperty(globalThis, 'localStorage', { value: { setItem: (k, v) => storage.set(k,v) } })
globalThis.document = { hidden: false }
globalThis.location = { search: '?manual' }
const party = [0,1].map(() => ({root:new Group(), item:new Group(), pose(){}}))
const game = new Game(new PerspectiveCamera(), party, () => {})
function step(n = 1) {
  for (let i = 0; i < n; i++) game.update(game.clock + .05, true)
}
game.key('Space')
game.key('Enter')
game.key('KeyJ')
game.selectChapter(2)
assert.equal(game.chapter, 0)
game.launch()
assert.equal(game.near, 0)
game.key('KeyF')
game.launch()
game.leave(true)
assert.equal(game.wave, 0)
game.leave(false)
assert.equal(save.clears, 0)
game.key('KeyF')
game.launch()
step(340)
assert.equal(game.endurance, 0)
assert.equal(game.wave, -1)
assert.equal(save.clears, 0)

for (const index of [0, 1, 2, 0]) {
  const chapter = chapters[index]
  const before = { ...save }
  game.key('KeyJ')
  if (index === 0 && save.completed) game.selectChapter(index)
  assert.equal(game.chapter, index)
  game.launch()
  game.key('KeyW')
  step(30)
  game.keys.clear()
  assert(Math.abs(game.player.z - chapter.z - .912) < .02)
  game.travel(1)
  assert.equal(game.near, -1)
  game.key('Escape')
  const pause = game.actionTime
  step(65)
  assert.equal(game.actionTime, pause)
  game.key('Escape')
  let wave = -1
  for (let i = 0; i < 1200 && game.wave >= 0; i++) {
    if (game.wave !== wave) {
      wave = game.wave
      assert.deepEqual(game.foes.filter(f => f.visible).map(f => f.name), chapter.waves[wave].monsters)
    }
    if (i % 6 === 0) {
      const skill = [4,2,1,3].find(s => game.cd[game.active][s] <= game.actionTime)
      game.key('Key' + 'KQXER'[skill ?? 0])
    }
    if (game.strike - game.actionTime > .42 && game.strike - game.actionTime < .48) game.key('Space')
    step()
  }
  assert.equal(game.wave, -1)
  assert.equal(game.near, 0)
  game.leave(true)
  assert.equal(save.clears, before.clears + 1)
  assert.equal(save.completed, Math.max(before.completed, index + 1))
  for (const key of ['coins','shards','xp']) assert.equal(save[key], before[key] + chapter[key])
  assert.deepEqual(cleanSave(JSON.parse(storage.get('sanctuary.state'))), save)
}
console.log('Campaign controls, locked stages, pause, defeat, retreat, 11 waves, rewards and replay verified')
