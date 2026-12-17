import { strict as assert } from 'node:assert'
import { checkTiming } from './hub-timing.mjs'
const limit = {
  frames: 270, elapsed: 6000, peak: 399, missed: 0, blocked: false, preset: 'High', width: 1280, height: 720,
  gl: 0, noVideoTextures: true, noRefsLoadedAsTextures: true,
}
assert.deepEqual(checkTiming(limit), [])
for (const patch of [
  { elapsed: 6000.5 }, { frames: 9 }, { width: 704, height: 396, frames: 360 }, { peak: 400 },
  { preset: 'Low' }, { blocked: true }, { gl: 1280 }, { noVideoTextures: false },
  { noRefsLoadedAsTextures: false }, { missed: 1 }, { elapsed: Infinity }, { frames: NaN },
]) assert.ok(checkTiming({ ...limit, ...patch }).length > 0, JSON.stringify(patch))
console.log('Timing thresholds and negative controls verified')
