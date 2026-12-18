import { strict as assert } from 'node:assert'
import { cleanOptions, cleanSave, defaults, moveFor, save, store } from '../src/hub/state.ts'
import roster from '../src/data/roster.json' with { type: 'json' }

assert.deepEqual(cleanOptions({}), defaults)
assert.deepEqual(cleanOptions({ 'Render scale': 'bad', 'Follow distance': null, Language: 42, Exposure: -2,
  'View distance': Infinity, '__proto__': { untrusted: true } }), defaults)
assert.equal(cleanOptions({ Sensitivity: 2.23 }).Sensitivity, 2.2)
assert.equal(cleanOptions({ Language: 'Tiếng Việt' }).Language, 'Tiếng Việt')
assert.deepEqual(cleanSave({ coins: '<em>', shards: NaN, xp: -2, clears: '5', found: [0,1,1,3.5,-2,7,'5'], upgrades: [3] }),
  { coins: 0, shards: 0, xp: 0, clears: 0, completed: 0, gear: { slots: [null, null], ranks: {} }, found: [0,1], upgrades: [3,0] })
assert.equal(cleanSave({ clears: 8 }).completed, 1)
assert.equal(cleanSave({ clears: 8, completed: 2 }).completed, 2)
assert.equal(cleanSave({ clears: 1, completed: 3 }).completed, 1)
assert.equal(cleanSave({ clears: 8, completed: 99 }).completed, 1)
assert.equal(moveFor(0, 0).reach, 2.2)
assert.equal(moveFor(1, 0).reach, 10)
for (const [i, hero] of roster.heroes.entries()) {
  save.upgrades[i] = 1
  for (const [slot, move] of [hero.basic, ...hero.skills].entries()) {
    const spec = moveFor(i, slot)
    assert.equal(spec.damage, (move.baseATK + move.growth) * (slot ? 1 : 10))
    assert.equal(spec.cd, move.cd)
    assert(spec.reach > 0 && spec.reach < 20)
  }
}
Object.defineProperty(globalThis, 'localStorage', { get: () => { throw Error('Blocked') }, configurable: true })
assert.equal(store(), false)
console.log('Options and save recovery, blocked storage, both heroes and all weapon modifiers passed')
