// Local-only integration test. No account, live provider or quota is involved.
import { createServer } from 'node:http'
import { once } from 'node:events'
import { mkdtemp, copyFile, readFile, writeFile, mkdir, rm } from 'node:fs/promises'
import { join, dirname, resolve } from 'node:path'
import { promisify } from 'node:util'
import { execFile } from 'node:child_process'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { targets, describe } from './ui-pack.mjs'
import { backoff } from './gen-assets-9router.mjs'
import { chooseModel } from './local-router.mjs'
assert.equal(backoff(0,null),5000)
assert.equal(backoff(1,'1'),10000)
assert.equal(backoff(2,'25'),25000)
assert.equal(chooseModel(['other/nano-banana-3'],new Set(['ag'])),undefined)
assert.equal(chooseModel(['ag/gemini-nano-banana-3'],new Set(['ag'])),'ag/gemini-nano-banana-3')
await mkdir('.cache',{recursive:true})
const work=resolve(await mkdtemp('.cache/router-test-'))
const manifest=JSON.parse(await readFile('assets/manifest.json','utf8'))
const source=t=>manifest.art.find(a=>a.target===t.path).path
const calls=[]
let active=0,max=0
const server=createServer(async(req,res)=>{
  if(req.url==='/v1/models/image')return res.end(JSON.stringify({data:[{id:'nano-banana-3'}]}))
  assert.equal(req.url,'/v1/images/generations')
  assert.equal(req.method,'POST')
  const pieces=[]
  for await(const b of req)pieces.push(b)
  const opts=JSON.parse(Buffer.concat(pieces))
  assert.equal(opts.model,'nano-banana-3')
  assert.equal(opts.n,1)
  assert.equal(req.headers.authorization,'Bearer local-test')
  assert(!JSON.stringify(opts).includes('local-test'))
  active++;max=Math.max(max,active)
  const call={start:Date.now(),prompt:opts.prompt}
  calls.push(call)
  res.on('finish',()=>{call.end=Date.now();active--})
  if(calls.length===1){res.writeHead(429,{'Retry-After':'1'});return res.end()}
  const t=targets.find(t=>t.prompt===opts.prompt)
  const img=calls.length===2?await sharp(source(t)).flatten({background:'white'}).png().toBuffer():await readFile(source(t))
  res.end(JSON.stringify({data:[{b64_json:img.toString('base64')}]}))
})
try{
  await mkdir(join(work,'scripts'))
  for(const name of ['gen-assets-9router','ui-pack','local-router','asset-sheet','fallback-art'])
    await copyFile('scripts/'+name+'.mjs',join(work,'scripts',name+'.mjs'))
  for(const [i,t] of targets.entries()){
    await mkdir(dirname(join(work,t.path)),{recursive:true})
    if(i!==2&&i!==8)await copyFile(source(t),join(work,t.path))
  }
  await writeFile(join(work,'assets/manifest.json'),'{}')
  await writeFile(join(work,targets[8].path),'broken image')
  const opaqueCorner=await sharp(source(targets[2])).composite([{input:{create:{width:9,height:9,channels:4,background:'#fff'}},left:0,top:0}]).png().toBuffer()
  await assert.rejects(()=>describe(opaqueCorner,targets[2]),/corner/)
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const env={PATH:process.env.PATH,HOME:work,NINE_ROUTER_HOME:work}
  const command=['scripts/gen-assets-9router.mjs']
  const run=()=>promisify(execFile)(process.execPath,command,{cwd:work,env})
  await writeFile(join(work,'.env.local'),'NINE_ROUTER_URL=http://127.0.0.1:'+server.address().port+'/v1\nNINE_ROUTER_KEY=local-test\n')
  const first=run()
  await once(server,'request')
  await assert.rejects(run(),e=>e.stderr.includes('holds .cache/9router.lock'))
  const log=await first
  assert(!(log.stdout+log.stderr).includes('local-test'))
  assert.equal(max,1)
  assert.equal(calls.length,4)
  for(let i=1;i<calls.length;i++)assert(calls[i].start-calls[i-1].end>=(i===1?4950:2450))
  const registry=JSON.parse(await readFile(join(work,'assets/manifest.json'),'utf8'))
  assert.equal(registry.art.filter(r=>r.origin==='9router').length,2)
  assert.equal(registry.art.filter(r=>r.origin==='existing').length,10)
  assert(!JSON.stringify(registry).includes('local-test'))
  const again=await run()
  assert.equal(calls.length,4)
  assert.equal(again.stdout.match(/Verified and skipped/g).length,12)
  console.log('Local server passed. Peak concurrent requests',max,'intervals in ms',calls.slice(1).map((r,i)=>r.start-calls[i].end))
  console.log('Opaque corner rejected, invalid PNG repaired, concurrent run locked, 12 valid images skipped.')
}finally{server.close();await rm(work,{recursive:true,force:true})}
