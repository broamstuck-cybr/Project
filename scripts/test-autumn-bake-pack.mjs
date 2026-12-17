import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'

for (const mode of [[],['--autumn-slender']]) {
  execFileSync(process.execPath,['tools/hub/bake.mjs','--pack-only',...mode],{stdio:'inherit',timeout:60000})
}
function snapshot(dir) {
  const data=fs.readFileSync(dir+'/.cache/pass.bin')
  const fields=new Float32Array(data.buffer,data.byteOffset,data.byteLength/4)
  const triangles=fields[2], lamps=fields[3], first=4+7*lamps, width=19
  assert.equal(fields.length,first+triangles*width)
  const chartHash=createHash('sha256')
  let chartTriangles=0
  for(let i=first;i<fields.length;i+=width) {
    if(fields[i+3]<0 || fields[i+4]<0) continue
    chartTriangles++
    chartHash.update(data.subarray(i*4,(i+width)*4))
  }
  return {triangles,lamps,chartTriangles,chartHash:chartHash.digest('hex'),
    lampHash:createHash('sha256').update(data.subarray(16,first*4)).digest('hex'),
    dimensions:[fields[0],fields[1]]}
}
const baseline=snapshot('.cache/hub-bake'), trial=snapshot('.cache/hub-bake-slender-audit')
const delta=trial.triangles-baseline.triangles
assert(delta>0 && delta%248===0,'368 current crown replacements each yield 304−56 triangles; allow different crown counts')
assert.deepEqual({...baseline,triangles:trial.triangles},trial,'unchanged lamp data and atlas chart records')
console.log(JSON.stringify({baseline,trial,crowns:delta/248}))
