import { preview } from 'vite'
import { resolve } from 'node:path'
import { mkdir, writeFile, readFile, readdir, rm } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { createHash,randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { blockedPath, canonicalPath } from './cinema-capture.mjs'
import { sheet as assetSheet } from './asset-sheet.mjs'
import { checkHero } from './hero-check.mjs'
import { modelImages, embeddedGate } from './embedded-images.mjs'
import { playEncounter } from './encounter-route.mjs'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
process.env.PLAYWRIGHT_BROWSERS_PATH ??= resolve('.cache/ms-playwright')
process.env.TMPDIR=resolve('.cache/tmp')
await mkdir(process.env.TMPDIR,{recursive:true})
const {chromium}=await import('playwright')
const width=1280,height=720
const targets={world_north:'01_world_north.png',world_south:'02_world_south.png',
  ground_puddle_closeup:'03_ground_material.png',hero_front:'04_hero_360.png',hero_back:'04_hero_360.png'}
const probes=['world_north','world_south','world_east','world_west','ground_puddle_closeup',
  ...['hero','athy'].flatMap(h=>['front','back','side','closeup','gameplay'].map(p=>h+'_'+p))]
const root='captures/'
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const forbidden=/(?:^|\/)refs\/|0[1-4]_(?:world_north|world_south|ground_material|hero_360)\.png/i
const refs=new Set()
for(const name of new Set(Object.values(targets))){
  const bytes=await readFile('refs/'+name)
  assert.equal((await sharp(bytes).metadata()).format,'png')
  refs.add(digest(bytes))
}
for(const f of await readdir('dist',{recursive:true,withFileTypes:true})){
  if(!f.isFile())continue
  const name=f.parentPath+'/'+f.name
  assert(!forbidden.test(name)&&!blockedPath(canonicalPath(name)),'Reference or video path in build')
  const bytes=await readFile(name)
  assert(!refs.has(digest(bytes)),'Copied reference in build')
  if(/\.(js|html|css)$/.test(name))assert(!forbidden.test(bytes.toString()),'Reference import in '+name)
}
await mkdir(root+'diffs',{recursive:true})
await rm(root+'current.json',{force:true})
const run={id:randomUUID(),images:{},comparisons:{},audit:null}
async function save(name,bytes){
  await writeFile(root+name,bytes)
  run.images[name]=digest(bytes)
}
async function sheet(left,right,title,labels=['VISUAL TARGET','PLAYWRIGHT   /   WEBGL 2']){
  const header=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="2568" height="64">
    <g fill="#B4DBFF" font-family="DejaVu Sans" font-size="21" font-weight="bold" letter-spacing="2">
    <text x="24" y="41">`+labels[0]+`</text><text x="1312" y="41">`+labels[1]+`</text></g>
    <text x="2540" y="41" text-anchor="end" font-family="DejaVu Sans" font-size="21" fill="#EAC990">`+title+`</text></svg>`)
  return sharp({create:{width:2*width+8,height:height+64,channels:3,background:'#101a27'}})
    .composite([{input:header,top:0,left:0},{input:left,top:64,left:0},{input:right,top:64,left:width+8}]).png().toBuffer()
}
async function compare(name,right) {
  const target=targets[name]
  if(!target)return
  const input=sharp('refs/'+target)
  if(name.startsWith('hero_')){
    const m=await input.metadata()
    const w=Math.floor(m.width/3)
    input.extract({left:name==='hero_front'?0:w,top:0,width:w,height:m.height})
  }
  const left=await input.resize(width,height,{fit:'contain',background:'#111b29'}).png().toBuffer()
  const path='diffs/'+name+'.png'
  await save(path,await sheet(left,right,name.replaceAll('_',' ').toUpperCase()))
  run.comparisons[path]={target,sha256:run.images[path],scores:[null,null,null,null,null],evidence:'',regressions:null}
}

const manifest=JSON.parse(await readFile('assets/manifest.json','utf8'))
const embedded=await modelImages('dist',manifest)
for(const i of embedded)assert(!refs.has(i.sha256),'Reference in embedded material')
const server=await preview({preview:{host:'127.0.0.1',port:0},logLevel:'error'})
let browser
try{
  browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
  page.setDefaultTimeout(120000)
  const errors=[]
  const gate=embeddedGate('http://127.0.0.1:'+server.httpServer.address().port,embedded)
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',req=>{
    try{
      if(gate.request(req))return
      const path=canonicalPath(new URL(req.url()).pathname)
      if(forbidden.test(path)||blockedPath(path)||req.resourceType()==='media')errors.push(path)
    }catch(e){errors.push(e.message)}
  })
  page.on('response',r=>{try{if(gate.response(r))return}catch(e){errors.push(e.message)}
    if(r.status()>=400||/^video\//i.test(r.headers()['content-type']??''))errors.push(r.url())})
  page.on('requestfailed',req=>errors.push(req.url()))
  await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/?review')
  await page.waitForFunction(()=>window.__SCENE_READY__ || document.querySelector('output')?.textContent?.includes('Error'))
  async function audit(){
    await gate.finish()
    assert.deepEqual(errors,[])
    const state=await page.evaluate(()=>window.__GAME_AUDIT__())
    for(const key of ['nativeResolution','shadowsEnabled','postProcessingEnabled','noRefsLoadedAsTextures','noVideoTextures'])assert.equal(state[key],true,key)
    for(const key of ['unusedManifestAssets','webglErrors','consoleErrors'])assert.equal(state[key],0,key)
    assert.deepEqual(state.forbidden,[])
    const tex=state.textureAudit
    assert(tex?.shaderUniforms>0&&tex.materials>0&&tex.generated>0&&tex.verified>0&&tex.unapproved===0)
    assert.equal(tex.verified+tex.generated,tex.textures,'Unaccounted texture')
    assert(state.detail.authored>0&&state.detail.active>0&&state.detail.active<=state.detail.authored,'Missing live detail')
    return state
  }
  const seen=new Set()
  async function capture(name,out=name){
    const ok=await page.evaluate(n=>window.__SET_CAMERA_PROBE__(n),name)
    assert.equal(ok,true,'Missing '+name)
    const image=await page.screenshot({type:'png'})
    const a=await audit()
    assert.equal(a.probeName,name)
    if(name==='hero_front'||name==='athy_front')checkHero(a,heroModels,name==='hero_front'?'gus':'athy')
    assert.equal(a.bounced,out==='gi_off'?0:1)
    assert(!seen.has(digest(image)),'Duplicate '+out);seen.add(digest(image))
    const stats=await sharp(image).stats()
    assert(stats.channels[0].stdev>5 && stats.channels[2].stdev>5,'Blank '+out)
    await save(out+'.png',image)
    await compare(name,image)
    console.log('Captured',out)
    return image
  }
  run.audit=await audit()
  const {art,heroModels}=manifest
  await assetSheet(art)
  run.images['asset_sheet.png']=digest(await readFile(root+'asset_sheet.png'))
  await page.keyboard.press('h')
  await capture('phase3_assets')
  const overlay=(await audit()).phase3
  assert(overlay.shown&&overlay.draws>run.audit.phase3.draws&&overlay.icons===10,'Missing artwork in Phase 3 preview')
  assert.equal(await page.locator('#roster img:visible').count(),10)
  await page.keyboard.press('h')
  assert(!(await audit()).phase3.shown)
  for(const name of probes)await capture(name)
  await page.keyboard.press('g')
  const before=await capture('gi_wall','gi_off')
  await page.keyboard.press('g')
  const after=await capture('gi_wall','gi_on')
  const a=await sharp(before).greyscale().raw().toBuffer()
  const b=await sharp(after).greyscale().raw().toBuffer()
  let delta=0,changed=0
  for(let i=0;i<a.length;i++){delta+=b[i]-a[i];if(Math.abs(b[i]-a[i])>=2)changed++}
  run.gi={meanIncrease:delta/a.length,changedPixels:changed}
  assert(delta>0 && changed>a.length*.01,'G has no measurable positive effect')
  await save('bounced_light.png',await sheet(before,after,'FIXED WALL CAMERA',['BOUNCED LIGHT   /   OFF','BOUNCED LIGHT   /   ON']))
  await page.keyboard.press('F1')
  assert(await page.locator('aside').isVisible())
  await page.keyboard.press('F1')
  assert(!(await page.locator('aside').isVisible()))
  run.combat=await playEncounter(page,async(name,state)=>{
    const image=await page.screenshot({type:'png'})
    const a=await audit()
    assert.equal(a.battle.step,state.step)
    assert.equal(a.active,state.active)
    assert(!seen.has(digest(image)),'Duplicate '+name);seen.add(digest(image))
    const stats=await sharp(image).stats()
    assert(stats.channels[0].stdev>5&&stats.channels[2].stdev>5,'Blank '+name)
    await save(name+'.png',image)
    console.log('Captured',name,'at tick',state.step,'wave',state.wave,'HP',state.hp)
  })
  await audit()
  assert.equal(Object.keys(run.comparisons).length,5)
  const disk=(await readdir(root+'diffs')).filter(f=>f.endsWith('.png')).sort()
  assert.deepEqual(disk,Object.keys(targets).map(k=>k+'.png').sort(),'Unexpected stale comparisons')
  await writeFile(root+'current.json',JSON.stringify(run,null,2))
  await writeFile(root+'review.json',JSON.stringify({id:run.id,inspected:[],comparisons:run.comparisons},null,2))
  console.log('Capture audit',run.audit,'G evidence',run.gi)
}finally{await browser?.close();await server.close()}
