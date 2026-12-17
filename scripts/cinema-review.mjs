import assert from 'node:assert/strict'
import { readFile, readdir, realpath } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { SHOTS, assertIndependentPairs, validateAudit } from './cinema-capture.mjs'

const root='captures/cinema_diffs'
const json=async path=>JSON.parse(await readFile(path,'utf8'))
const digest=async path=>createHash('sha256').update(await readFile(path)).digest('hex')
const listed=async path=>(await readdir(path,{recursive:true,withFileTypes:true})).flatMap(f=>{
  assert(!f.isSymbolicLink(),'Unexpected link in audited output')
  return f.isDirectory()?[]:[(f.parentPath+'/'+f.name).replaceAll('\\','/').slice(path.length+1)]
}).sort()
const latest=await json(root+'/latest.json')
assert.match(latest.id,/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/)
const dir=root+'/'+latest.id
assert.equal(resolve(dir),await realpath(dir),'External capture directory')
assert.equal(latest.manifest,latest.id+'/manifest.json')
const manifest=dir+'/manifest.json'
assert.equal(await digest(manifest),latest.sha256,'Manifest changed')
const run=await json(manifest)
assert.equal(run.id,latest.id)
assert.equal(run.captureMode,'native-gpu','Cinema release needs real hardware')
assert.match(run.engine.version,/^WebGL 2/)
assert(!/swiftshader|llvmpipe|software|unavailable/i.test(run.engine.renderer))
assertIndependentPairs(run.pairs)
const inspected=[],names=SHOTS.map(s=>s[0])
let last=-1
for(const [i,pair] of run.pairs.entries()){
  const [name,probe]=SHOTS[i]
  assert.equal(pair.probe,probe)
  validateAudit(pair.audit,probe,last);last=pair.audit.frame
  const {reference,render,comparison}=pair
  assert.equal(reference.file,name)
  assert.equal(render.file,'renders/'+name)
  assert.equal(comparison.file,name)
  assert.equal(comparison.left,'reference')
  assert.equal(comparison.right,'render')
  inspected.push(comparison.file,render.file)
}
assert.deepEqual((await listed(dir)).filter(f=>f.endsWith('.png')),inspected.sort(),'Missing or extra cinema image')
const path=dir+'/review.json'
console.log('Inspect every production PNG + offline comparison, then fill',path)
const pending=r=>names.some(n=>!r.comparisons[n]||r.comparisons[n].scores?.includes(null)||r.comparisons[n].regressions===null)
const limit=Date.now()+1000*Number(process.env.REVIEW_WAIT_SECONDS??0)
let review=await json(path)
while(pending(review)&&Date.now()<limit){
  await delay(1200)
  try{review=await json(path)}catch{continue}
}
assert(!pending(review),'Cinema review pending. No automatic approvals.')
assert.equal(latest.id,(await json(root+'/latest.json')).id,'Cinema run superseded')
assert.equal(review.id,run.id,'Stale cinema assessment')
assert.equal(review.manifestSha256,latest.sha256)
assert.equal(await digest(manifest),latest.sha256)
assert.deepEqual(await listed('dist'),Object.keys(run.buildFiles).map(f=>f.slice(1)).sort())
for(const [name,sha] of Object.entries(run.buildFiles))assert.equal(await digest('dist'+name),sha,'Build changed: '+name)
assert.deepEqual(review.inspected.toSorted(),inspected)
assert.deepEqual(Object.keys(review.comparisons).sort(),names.toSorted())
for(const {comparison,render,reference} of run.pairs){
  assert.equal(await digest('refs/cinema/'+reference.file),reference.sha256,'Target changed after capture')
  for(const item of [comparison,render])assert.equal(await digest(dir+'/'+item.file),item.sha256,item.file+' changed')
  const row=review.comparisons[comparison.file]
  assert.equal(row.sha256,comparison.sha256)
  assert.equal(row.scores?.length,5)
  assert(row.scores.every(n=>Number.isInteger(n)&&n>=8&&n<=10),comparison.file+' needs iteration')
  assert.deepEqual(row.regressions,[],comparison.file+' unresolved regression')
  assert(typeof row.evidence==='string'&&row.evidence.trim().length>35,comparison.file+' needs specific observations')
  console.log(comparison.file,row.scores.join(' / '))
}
console.log('Cinema visual review accepted for',run.id)
