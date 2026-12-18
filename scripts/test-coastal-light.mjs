// Offline by default. --upstream checks just five pinned files in memory,
// without downloading an asset pack or installing any external code.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { lightPeriods, periodStarts } from '../src/hub/sky-clock.ts'

const silver = 'SilverPalaceGame/SilverPalace-Resources/99df42f691a1b0bb9256cfe50b06fe6fc32dab49/TableData/ReadableData/Client/'
const resources = [
  [silver+'p_gametimetable.txt', '846237c3b85721f2858a76560440fddc1ffcf5a8f346a972d7414cd681daffe2'],
  [silver+'c_gameweather.txt', '83219f0cb0916eb5573ed1c8cb1bd7e06de528122e2e8025a2996c6def7020d0'],
  ['kaze-mio/UnityGenshinToonShader/af8f00c7a0cac455b308238576b344df7ed1cc1f/Shaders/ToonForwardPass.hlsl',
    '1fee67035752e024f1484d8e7bc4e0c505890f75be41dbd0060b603aefcd5751'],
  ['Gaolingx/GenshinCelShaderURP/de973d8d7dd796fc48030497db1893b3626a3559/Shaders/V5.0Beta/ShaderLibrary/AvatarSpecularHelper.hlsl',
    '5004b1134408672457a0c5d23261ca8834761e0f99b0b3e5f05c00d92665dfd9'],
  ['Gaolingx/GenshinCelShaderURP/de973d8d7dd796fc48030497db1893b3626a3559/Shaders/V5.0Beta/ShaderLibrary/AvatarShaderUtils.hlsl',
    '8b35d3fbacc3c0e5dbdeff7f568bf8f23df36621491b5e92b095ebf6360d4c0e'],
]
if (process.argv.includes('--upstream')) {
  for (const [i,[path,hash]] of resources.entries()) {
    const response = await fetch('https://raw.githubusercontent.com/'+path, {signal:AbortSignal.timeout(15000)})
    assert.equal(response.status,200)
    const bytes = Buffer.from(await response.arrayBuffer())
    assert.equal(createHash('sha256').update(bytes).digest('hex'), hash)
    const text = bytes.toString('utf8')
    if (!i) assert.deepEqual(Array.from(text.matchAll(/Start:\s*(\d+):00/g), match=>Number(match[1])), periodStarts)
    if (i===1) {
      const pairs = Array.from(text.matchAll(/PeriodID:\s*(\d+)\s+Weather_Type:\s*(\d+)/g), m=>m[1]+'/'+m[2])
      assert.deepEqual(new Set(pairs),new Set([1,2,3,5].flatMap(p=>[1,2,3,4].map(w=>p+'/'+w))))
    }
    console.log(path.split('/').at(-1),bytes.length,'bytes verified')
  }
}

const terms = readFileSync('src/hub/optics/coastal-light.glsl','utf8')
for(const notice of ['Copyright (c) 2023 Gaolingx','Copyright (c) 2023 风澪瑟','Permission is hereby granted'])
  assert.ok(terms.includes(notice))
for(let i=0;i<1440;i++) {
  const now = Object.values(lightPeriods(i/60))
  assert.ok(now.every(n=>Number.isFinite(n)&&n>=0&&n<=1))
  assert.ok(Math.abs(now.reduce((x,y)=>x+y)-1)<1e-8)
  for(const [j,value] of Object.values(lightPeriods((i+1)/60)).entries())
    assert.ok(Math.abs(now[j]-value)<.017)
}
for(const [i,h] of [8,13,18,23].entries())
  assert.equal(Object.values(lightPeriods(h))[i],1)
assert.deepEqual(lightPeriods(0),lightPeriods(-24))
console.log('Four continuous lighting periods, midnight wrap and shader notices verified')
