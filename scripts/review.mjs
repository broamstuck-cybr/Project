import { readFile,readdir } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
const read=async name=>JSON.parse(await readFile('captures/'+name+'.json','utf8'))
const run=await read('current')
const limit=Date.now()+Number(process.env.REVIEW_WAIT_SECONDS??0)*1000
console.log('Open each raw image and comparison. Complete captures/review.json for '+run.id)
async function check(){
  let review=await read('review')
  assert.equal(review.id,run.id,'Stale review')
  const incomplete=r=>Object.values(r.comparisons).some(c=>c.regressions===null||c.scores.includes(null))
  while(incomplete(review)&&Date.now()<limit){
    await delay(1200)
    try{review=await read('review')}catch{continue}
  }
  assert.equal(review.id,run.id)
  assert(!incomplete(review),'Review pending. Inspect every sheet before accepting.')
  // Cinema has its own immutable per-run manifest, inspected by cinema-review.
  // No other child folder (or extra loose PNG) escapes this legacy review.
  const files=(await readdir('captures',{recursive:true})).map(f=>f.replaceAll('\\','/'))
    .filter(f=>f.endsWith('.png')&&!f.startsWith('cinema_diffs/')).sort()
  assert.deepEqual(files,Object.keys(run.images).sort())
  assert.deepEqual(review.inspected.toSorted(),files,'Every generated PNG requires review')
  assert.equal(Object.keys(run.comparisons).length,5)
  for(const probe of ['crescent','whorl','volley','warning','portrait','evade','victory']){
    const key='battle_'+probe
    assert(run.images[key+'.png']&&run.combat?.[key],key+' missing combat evidence')
  }
  assert.equal(run.combat.battle_victory.result,'victory')
  for(const name of files){
    const sha=createHash('sha256').update(await readFile('captures/'+name)).digest('hex')
    assert.equal(sha,run.images[name],name+' changed since capture')
    if(!name.startsWith('diffs/'))continue
    const row=review.comparisons[name]
    assert.equal(row.sha256,sha)
    assert(Array.isArray(row.scores)&&row.scores.length===5&&row.scores.every(s=>Number.isInteger(s)&&s>=8&&s<=10),name+' needs iteration')
    assert(typeof row.evidence==='string'&&row.evidence.trim().length>35,name+' requires observations')
    assert.deepEqual(row.regressions,[],name+' unresolved regression')
    console.log(name,row.scores.join(' / '))
  }
  console.log('Visual review accepted for',run.id)
}
await check()
