import { spawnSync } from 'node:child_process'
import assert from 'node:assert/strict'

const mode=process.env.CINEMA_VERIFY??'0'
assert(['0','1'].includes(mode),'CINEMA_VERIFY must be 0 (public QA) or 1 (local cinema QA)')
const run=(file,...args)=>{
  const out=spawnSync(process.execPath,['scripts/'+file+'.mjs',...args],{stdio:'inherit'})
  if(out.error)throw out.error
  if(out.status!==0)process.exit(out.status??1)
}
if(mode==='1'){
  console.log('Cinema verification: native WebGL2 + all five offline targets, then both manual reviews.')
  run('cinema-capture','--native')
}else{
  console.log('Public visual verification only. This is NOT a cinema approval. Use npm run verify:cinema with all five offline targets.')
}
run('review')
if(mode==='1')run('cinema-review')
