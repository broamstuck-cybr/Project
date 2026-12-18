// Real user input against an isolated local browser. Read game state but never
// warp a character, set health, grant loot, skip a wave or advance the clock.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { openSession } from './hub-session.mjs'
import { hubManifest } from './hub-manifest.mjs'
import schema from '../src/data/settings_schema.json' with { type: 'json' }
import roster from '../src/data/roster.json' with { type: 'json' }

const { page: p, manifest, initial, ready, inspect, close, errors } = await openSession({ touch: true })
const qa = process.env.SANCTUARY_QA_DIR || 'qa'
mkdirSync(qa, { recursive: true })
const report = { build: manifest.digest, backend: initial.backend, viewport: [initial.width, initial.height],
  status: 'failed', checkpoints: [], samples: {}, errors }
const key = k => p.keyboard.press(k)
const control = action => p.locator('[data-action="' + action + '"]')
const click = action => control(action).click()
const opt = name => p.locator('[data-key="' + name + '"]')
const mode = async expected => assert.equal(await p.evaluate(() => game.mode), expected)
const progress = () => p.evaluate(() => JSON.parse(localStorage.getItem('sanctuary.state')))
const options = () => p.evaluate(() => JSON.parse(localStorage.getItem('sanctuary.options')))
const frozen = () => p.evaluate(() => [game.wave, game.endurance, game.strike - game.actionTime,
  game.cd[game.active].map(until => until - game.actionTime), game.foes.map(f => f.position.toArray())])
const check = async name => {
  const s = await inspect()
  assert.equal(s.manual, false)
  report.checkpoints.push(name)
  console.log(name, s.mode, s.drawCalls)
}
async function travel(i) {
  await key('m')
  await mode('map')
  await click('zone' + i)
  await mode('play')
  assert.equal(await p.evaluate(() => game.near), i)
}
async function launch() {
  await key('f')
  await mode('campaign')
  await click('launch')
  await mode('play')
  assert.equal(await p.evaluate(() => game.wave), 0)
}
async function waitSwing() {
  await p.waitForFunction(() => game.swing - game.actionTime < 0.29 || game.wave < 0)
}
async function moveToCentre() {
  await p.keyboard.down('w')
  try { await p.waitForFunction(() => game.player.z < 1.1) }
  finally { await p.keyboard.up('w') }
}
try {
  assert.deepEqual(report.viewport, [1280, 720])
  await click('skip')
  await mode('title')
  // Tab into Settings. Native Enter must not also enter the game.
  await control('play').focus()
  for (let i = 0; i < 3; i++) await key('Tab')
  assert.equal(await p.evaluate(() => document.activeElement.dataset.action), 'settings')
  await key('Enter')
  await mode('settings')
  const seen = []
  for (const [i, group] of Object.values(schema).entries()) {
    await click('page' + i)
    const present = await p.locator('.options [data-key]').evaluateAll(els => els.map(el => el.dataset.key))
    assert.deepEqual(present, Object.keys(group))
    seen.push(...present)
  }
  report.samples.options = seen.length
  await click('page0')
  for (const [preset, width] of [['Low', 704], ['Medium', 1024], ['High', 1280]]) {
    await opt('Preset').selectOption(preset)
    assert.equal(await p.evaluate(() => document.querySelector('canvas').width), width)
    await p.waitForFunction(w => document.querySelector('canvas').width === w, width)
    await inspect()
  }
  await opt('Bounced light').click()
  assert.equal((await options())['Bounced light'], false)
  await opt('Bounced light').click()
  await click('page1')
  await opt('Interact').selectOption('E')
  await click('page2')
  await opt('Theme').selectOption('Starlight')
  await click('page3')
  await opt('Follow distance').focus()
  await key('ArrowRight')
  await click('page4')
  await opt('Language').selectOption('Tiếng Việt')
  await click('page5')
  await opt('Play intro').click()
  await opt('Show FPS').click()
  const changed = await options()
  assert.equal(changed['Follow distance'], 4.6)
  assert.equal(changed['Play intro'], false)
  await p.reload()
  await ready()
  await mode('title')
  assert.deepEqual(await options(), changed)
  assert.equal(await p.evaluate(() => document.documentElement.lang), 'vi')
  await check('settings-six-tabs-save-reload')
  await click('time')
  const box = await p.locator('.dial').boundingBox()
  await p.mouse.click(box.x + box.width * .84, box.y + box.height * .5)
  assert.equal(await p.evaluate(() => game.hour), 6)
  await click('night')
  await key('Escape')
  await click('heroes')
  for (const id of [1, 0]) {
    await click('hero' + id)
    const tabs = new Set()
    for (let tab = 0; tab < 5; tab++) {
      await click('tab' + tab)
      tabs.add(await p.locator('article').innerText())
    }
    assert.equal(tabs.size, 5)
    for (const [i, z] of [3.43, 1.62, .728].entries()) {
      await click('zoom' + i)
      assert.equal(await p.evaluate(() => game.zoom), z)
    }
    await click('pose')
    assert.equal(await p.evaluate(() => game.pose), true)
    await click('pose')
  }
  await key('Escape')
  await mode('title')
  await key('Enter')
  await mode('play')
  await key('1')
  await key('Space')
  await p.waitForFunction(() => game.elevation > .3)
  await p.waitForFunction(() => game.elevation === 0)
  await key('k')
  await p.waitForFunction(() => {
    const state = window.__GAME_AUDIT__()
    return state.arrows > 0 && !state.bladeTrail && game.swing > game.actionTime && game.skill === 0
  })
  await p.waitForFunction(() => game.swing - game.actionTime < 0.29)
  await key('2')
  await key('k')
  await p.waitForFunction(() => {
    const state = window.__GAME_AUDIT__()
    return state.bladeTrail && state.hero === 'Traveler'
  })
  await key('1')
  report.samples.weaponEffects = ['Mira arrows without blade trail', 'Traveler blade trail']
  await check('dial-heroes-input-jump')
  await key('p')
  await p.locator('[data-fov]').focus()
  await key('ArrowRight')
  assert.equal(await p.evaluate(() => game.photoFov), 53)
  await control('hide').tap()
  assert(await p.evaluate(() => game.hidden))
  await control('show').tap()
  assert(!(await p.evaluate(() => game.hidden)))
  const [photo] = await Promise.all([p.waitForEvent('download'), click('snap')])
  const image = await sharp(await photo.path()).metadata()
  assert.deepEqual([image.format, image.width, image.height], ['png', 1280, 720])
  await key('Escape')
  await travel(6)
  await key('e')
  await mode('sit')
  await control('hide').tap()
  await control('show').tap()
  await click('close')
  await mode('play')
  await check('photo-png-and-touch-unhide')
  await key('j')
  await mode('campaign')
  assert.equal(await control('launch').count(), 0)
  await click('zone0')
  await mode('play')
  assert.equal(await p.evaluate(() => game.near), 0)
  const atGate = await progress()
  assert.equal(atGate.coins, 30)
  await launch()
  await key('q')
  await key('j')
  await key('m')
  await mode('play')
  assert.equal(await control('map').count(), 0)
  await key('Escape')
  const t0 = await frozen()
  await p.waitForTimeout(3400)
  assert.deepEqual(await frozen(), t0)
  await click('campaign')
  await mode('system')
  await key('Escape')
  await mode('play')
  await click('leave')
  await mode('play')
  assert.deepEqual(await progress(), atGate)
  await check('pause-and-retreat-no-reward')
  await launch()
  await p.waitForFunction(() => game.wave < 0, null, { timeout: 22000 })
  assert.equal(await p.evaluate(() => game.endurance), 0)
  assert.equal(await p.evaluate(() => game.near), 0)
  assert.deepEqual(await progress(), atGate)
  await check('defeat-no-reward')
  await launch()
  await moveToCentre()
  const defeated = []
  for (let wave = 0; wave < 4; wave++) {
    const foes = await p.evaluate(() => game.foes.filter(f => f.visible).map(f => f.name))
    assert.deepEqual(foes, roster.mission.waves[wave].monsters)
    if (wave === 3) {
      assert(await p.locator('.combat-status').innerText().then(t => t.includes(roster.mission.boss)))
      await p.screenshot({ path: join(qa, 'mission-boss.png') })
    }
    const deadline = Date.now() + 15000
    let start = true
    while (await p.evaluate(() => game.wave) === wave) {
      assert(Date.now() < deadline, 'No progress on wave ' + wave)
      await waitSwing()
      if (await p.evaluate(() => game.wave) !== wave) break
      await key(start ? ['x', 'q', 'e', 'r'][wave] : 'k')
      start = false
    }
    defeated.push(foes)
    await check('wave-' + (wave + 1))
  }
  report.samples.defeated = defeated
  await mode('play')
  const result = await progress()
  assert.deepEqual(result, { ...atGate, coins: atGate.coins + 150, shards: atGate.shards + 4,
    xp: atGate.xp + roster.progression[0], clears: atGate.clears + 1, completed: 1 })
  assert.equal(await p.evaluate(() => game.near), 0)
  await key('k')
  await travel(0)
  assert.deepEqual(await progress(), result)
  await p.reload()
  await ready()
  assert.deepEqual(await progress(), result)
  report.samples.reward = { xp: result.xp - atGate.xp, coins: result.coins - atGate.coins,
    shards: result.shards - atGate.shards, clears: result.clears - atGate.clears }
  await check('reward-once-and-reload')
  await click('play')
  await travel(4)
  await key('e')
  await mode('forge')
  const before = await progress()
  await click('upgrade')
  const after = await progress()
  assert.equal(after.upgrades[1], 1)
  assert.equal(after.coins, before.coins - roster.heroes[1].skills[0].cost)
  assert.equal(after.shards, before.shards - 1)
  await click('upgrade')
  assert.deepEqual(await progress(), after)
  await click('trade')
  assert.deepEqual(await progress(), { ...after, coins: after.coins + 20, shards: after.shards - 1 })
  await click('heroes')
  assert((await p.locator('article').innerText()).includes('20'))
  await key('Escape')
  await check('forge-upgrade-limit-trade')
  // An obsolete save should never be able to inject markup or pin the canvas at zero.
  // This is an isolated ephemeral browser context, not a user's real save.
  await p.evaluate(() => {
    localStorage.setItem('sanctuary.options', JSON.stringify({
      'Render scale': 'obsolete', Language: 42, 'Follow distance': null, 'Play intro': false,
    }))
    localStorage.setItem('sanctuary.state', JSON.stringify({ found: [1,1,3,8], coins: '<em>fake</em>', upgrades: [null] }))
  })
  await p.reload()
  await ready()
  await mode('title')
  assert.equal(await p.evaluate(() => document.querySelector('canvas').width), 1280)
  await click('play')
  assert.equal(await p.locator('.wallet em').count(), 0)
  await travel(6)
  assert.deepEqual(await progress(), { coins: 15, shards: 1, xp: 0, clears: 0, completed: 0, gear: { slots: [null, null], ranks: {} }, found: [1,3,6], upgrades: [0,0] })
  await check('recover-incompatible-save')
  assert.equal(hubManifest().digest, manifest.digest)
  assert.deepEqual(errors, [])
  report.status = 'passed'
} catch (e) {
  console.error(e)
  errors.push(String(e).slice(0, 180))
  process.exitCode = 1
} finally {
  await close()
  writeFileSync(join(qa, 'hub-flow.json'), JSON.stringify(report, null, 2) + '\n')
}
