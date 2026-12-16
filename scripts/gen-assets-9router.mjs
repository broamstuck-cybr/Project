import { configuration } from './local-router.mjs'
import { sheet } from './asset-sheet.mjs'
import { fallback } from './fallback-art.mjs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, resolve } from 'node:path'
import { mkdir, open, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { setTimeout as sleep } from 'node:timers/promises'
import { targets, describe, optimize } from './ui-pack.mjs'

const root=fileURLToPath(new URL('../',import.meta.url))
const cooldown=2500,limit=48*1024*1024
const optional=async path=>readFile(path).catch(e=>{if(e.code!=='ENOENT')throw e})
async function bounded(response){
  const stream=[]
  let size=0
  for await(const chunk of response.body){
    size+=chunk.length
    if(size>limit)throw Error('Image response too large')
    stream.push(chunk)
  }
  return Buffer.concat(stream)
}
async function decode(response,api){
  const bytes=await bounded(response)
  if(response.headers.get('content-type')?.startsWith('image/'))return bytes
  let record
  try{record=JSON.parse(bytes).data?.[0]}catch{throw Error('Expected an image or a JSON image response')}
  const payload=record?.b64_json??record?.url
  if(typeof payload!=='string')throw Error('Missing image data in 9router response')
  if(record.b64_json||payload.startsWith('data:image/'))return Buffer.from(payload.split(',').at(-1),'base64')
  let link
  try{link=new URL(payload,api)}catch{throw Error('Invalid image URL')}
  if(link.username||link.password||(link.origin!==api.origin&&link.protocol!=='https:'))throw Error('Rejected unsafe image URL')
  // Never forward the generation credential to a download host.
  const download=await fetch(link,{redirect:'error',signal:AbortSignal.timeout(90000)})
  if(!download.ok)throw Error('Image download failed with status '+download.status)
  return bounded(download)
}
export function backoff(attempt,header,now=Date.now()){
  const retry=header&&/^\d+(\.\d+)?$/.test(header)?Number(header)*1000:Date.parse(header||'')-now
  return Math.max(cooldown*2**(attempt+1),Number.isFinite(retry)?retry:0)
}
async function request(target,{api,model,key}){
  const headers={'Content-Type':'application/json'}
  if(key)headers.Authorization='Bearer '+key
  const dimension=target.alpha?1024:2048
  const body=JSON.stringify({model,prompt:target.prompt,n:1,size:dimension+'x'+dimension,response_format:'b64_json',background:target.alpha?'transparent':'opaque',output_format:'png'})
  for(let attempt=0;attempt<=5;attempt++){
    const due=Number((await optional('.cache/9router.next'))?.toString()||0)
    while(due>Date.now())await sleep(Math.min(due-Date.now(),60000))
    let wait=cooldown
    try{
      const r=await fetch(api,{method:'POST',headers,body,redirect:'error',signal:AbortSignal.timeout(480000)})
      if(r.status===429){
        await r.body?.cancel()
        wait=backoff(attempt,r.headers.get('retry-after'))
        if(attempt===5)throw Error('429 retry limit reached. Run again later to resume.')
        console.log('Rate limited. Waiting',Math.ceil(wait/1000),'s before retrying this asset.')
        continue
      }
      if(!r.ok){
        await r.body?.cancel()
        throw Error('9router returned HTTP '+r.status+' for '+target.path)
      }
      return await decode(r,api)
    }finally{
      // Persist the cooldown across failures and restarts of this process.
      await writeFile('.cache/9router.next',String(Date.now()+wait))
    }
  }
}
async function atomic(path,bytes){
  const tmp='.cache/generated-'+process.pid+'.tmp'
  await mkdir(dirname(path),{recursive:true})
  await writeFile(tmp,bytes)
  await rename(tmp,path)
}
export async function generate(){
  const path='assets/manifest.json'
  const manifest=JSON.parse(await readFile(path,'utf8'))
  manifest.licenseScope='Poly Haven hdri and pbr only'
  const known=new Map((manifest.art??[]).map(entry=>[entry.target,entry]))
  const save=async(target,record,origin)=>{
    const old=known.get(target.path)
    known.set(target.path,{...record,target:target.path,origin})
    manifest.art=targets.map(t=>known.get(t.path)).filter(Boolean)
    await atomic(path,JSON.stringify(manifest,null,2)+'\n')
    if(old?.origin==='procedural'&&old.path!==record.path&&old.path===backup(target))
      await rm(old.path,{force:true})
  }
  const backup=t=>t.path.replace('assets/','assets/fallbacks/')
  const missing=[]
  for(const t of targets){
    const bytes=await optional(t.path)
    let record
    if(bytes)try{record=await describe(bytes,t)}catch{
      // Preserve any broken input outside the build rather than discarding it.
      await mkdir('.cache/rejected',{recursive:true})
      await rename(t.path,'.cache/rejected/'+Date.now()+'-'+t.path.split('/').at(-1))
    }
    if(!record){missing.push(t);continue}
    const prev=known.get(t.path)
    await save(t,record,prev?.sha256===record.sha256?prev.origin:'existing')
    console.log('Verified and skipped',t.path)
  }
  console.log(missing.length,'of',targets.length,'production images missing.')
  let config
  if(missing.length&&!process.argv.includes('--offline')){
    try{config=await configuration()}
    catch{console.warn('Using local artwork. No reachable 9router with an unambiguous configured image model.')}
  }
  for(const target of missing){
    if(config){
      for(let attempt=0;attempt<2;attempt++){
        console.log('Generating',target.path)
        let bytes
        try{bytes=await request(target,config)}
        catch{
          console.warn('9router unavailable, request rejected or rate limit exhausted. Pausing all further calls.')
          config=undefined
          break
        }
        let png,record
        try{
          png=await optimize(bytes,target)
          record=await describe(png,target)
          if([...known.values()].some(other=>other.target!==target.path&&other.sha256===record.sha256))throw Error('Duplicate output')
        }catch{
          console.warn('Failed quality check for',target.path,attempt?'using fallback.':'retrying once.')
          continue
        }
        // IO failures should not spend quota on another rendition of a valid image.
        await atomic(target.path,png)
        await save(target,record,'9router')
        console.log('Registered',target.path)
        break
      }
      if(await optional(target.path))continue
    }
    const dest=backup(target)
    let png=await optional(dest),record
    if(png)try{record=await describe(png,target)}catch{/* Rebuild invalid fallback. */}
    if(!record){
      png=await fallback(target)
      record=await describe(png,target)
      await atomic(dest,png)
    }
    await save(target,{...record,path:dest},'procedural')
    console.log('Fallback',dest)
  }
  await sheet(manifest.art)
  console.log('Sheet ready. Production',manifest.art.filter(a=>a.origin!=='procedural').length,'Fallbacks',manifest.art.filter(a=>a.origin==='procedural').length)
}
async function main(){
  process.chdir(root)
  await mkdir('.cache',{recursive:true})
  const path='.cache/9router.lock'
  let lock
  try{lock=await open(path,'wx',0o600)}
  catch(e){if(e.code==='EEXIST')throw Error('A generator holds .cache/9router.lock. Wait for that job to finish.');throw e}
  try{
    await lock.writeFile(String(process.pid))
    await generate()
  }finally{
    await lock.close()
    await rm(path,{force:true})
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  main().catch(e=>{
    // Fetch errors may contain private URLs. Do not print request objects or response bodies.
    console.error(e instanceof TypeError||e instanceof DOMException?'9router connection failed or timed out. Check the local service.':e.message)
    process.exitCode=1
  })
}
