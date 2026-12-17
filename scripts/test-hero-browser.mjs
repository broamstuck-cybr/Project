// Run two isolated production builds of the real entry. Only one contains
// diagnostic rigs; neither build writes to the game's assets, src or dist.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build, preview } from 'vite'
import { glb } from './fixture-hero.mjs'
import { modelImages, embeddedGate } from './embedded-images.mjs'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
process.env.PLAYWRIGHT_BROWSERS_PATH ??= resolve('.cache/ms-playwright')
process.env.TMPDIR=resolve('.cache/tmp')
await mkdir(process.env.TMPDIR,{recursive:true})
const { chromium }=await import('playwright')
const native=process.argv.includes('--native')
const root=await mkdtemp(join(process.env.TMPDIR,'rig-gate-'))
const source=JSON.parse(await readFile('assets/manifest.json','utf8'))
const manifest={...source,heroModels:{}}
const config={root,configFile:resolve('vite.config.ts'),logLevel:'error',envDir:false,
  build:{rolldownOptions:{input:{index:join(root,'index.html'),proof:join(root,'materials.html')}}}}
const hash=b=>createHash('sha256').update(b).digest('hex')
async function prepare(){
  for(const name of ['index.html','materials.html','public/lighting','src']){
    await cp(name,join(root,name),{recursive:true,filter:p=>!/(?:^|[\\/])(?:apkAudit|verticalSlice)\.json$/.test(p)})
  }
  for (const item of [...manifest.art,...manifest.hdri,...manifest.pbr.flatMap(p=>Object.values(p.maps)),...manifest.props??[]]){
    assert(/^assets\/[A-Za-z0-9_./-]+$/.test(item.path)&&!item.path.includes('..'))
    const dest=join(root,item.path)
    await mkdir(dirname(dest),{recursive:true})
    const bytes=await readFile(item.path)
    assert.equal(hash(bytes),item.sha256)
    await writeFile(dest,bytes,{flag:'wx'})
  }
}
async function addTestRigs(){
  await mkdir(join(root,'assets/hero'))
  for(const [id,format] of [['gus','vrm'],['athy','glb']]){
    const bytes=Buffer.from(await glb({vrm:format==='vrm',motions:true}))
    const path='assets/hero/'+id+'.'+format
    await writeFile(join(root,path),bytes,{flag:'wx'})
    manifest.heroModels[id]={path,sha256:hash(bytes),height:1.86,
      clipMap:{Idle:'Mixamo_Baked_Idle',Run:'Bound_Run',Q:'Bound_Q'},materialRoles:{Armor:'steel',Eyes:'eyes'}}
  }
}
async function check(browser,withRigs){
  await writeFile(join(root,'assets/manifest.json'),JSON.stringify(manifest))
  await build(config)
  const dist=join(root,'dist')
  const emitted=(await readdir(dist,{recursive:true})).filter(n=>/\.(glb|vrm)$/.test(n))
  assert.equal(emitted.length,withRigs?2:0)
  const server=await preview({...config,preview:{host:'127.0.0.1',port:0}})
  const origin='http://127.0.0.1:'+server.httpServer.address().port
  const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1,serviceWorkers:'block'})
  const errors=[],models=[],route=[]
  const gate=embeddedGate(origin,await modelImages(dist,manifest))
  page.on('request',r=>{try{gate.request(r)}catch(e){errors.push(e.message)}})
  page.on('response',r=>{try{gate.response(r)}catch(e){errors.push(e.message)}})
  page.setDefaultTimeout(90000)
  page.on('console',m=>{if(m.type()==='error'||/PropertyBinding|not bound|couldn.t bind/i.test(m.text()))errors.push(m.text())})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('requestfailed',r=>errors.push(r.url()))
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
  page.on('request',r=>{
    const u=new URL(r.url())
    if(u.origin!==origin||/\/refs\//.test(u.pathname)||r.resourceType()==='media')errors.push(u.pathname)
    if(/\.(glb|vrm)$/.test(u.pathname))models.push(u.pathname.slice(1))
  })
  try{
    await page.goto(origin+'/?review')
    await page.waitForFunction(()=>window.__SCENE_READY__||/Error/.test(document.querySelector('output')?.textContent??''))
    assert.deepEqual(errors,[])
    const gpu=await page.evaluate(()=>{
      const gl=document.querySelector('canvas').getContext('webgl2')
      const info=gl.getExtension('WEBGL_debug_renderer_info')
      return info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):'unknown'
    })
    if(native)assert(!/unknown|swiftshader|llvmpipe|software/i.test(gpu),gpu)
    assert.deepEqual(models.sort(),emitted.sort())
    for (const [index,probe] of ['hero_front','athy_front'].entries()){
      const a=await page.evaluate(p=>{window.__SET_CAMERA_PROBE__(p);return window.__GAME_AUDIT__()},probe)
      assert(a.nativeResolution&&a.noRefsLoadedAsTextures&&a.noVideoTextures&&!a.unusedManifestAssets&&!a.webglErrors,JSON.stringify(a.forbidden))
      const actor=a.actors[index]
      assert(actor.visible)
      assert.equal(actor.source,withRigs?'embedded':'procedural')
      if(withRigs){
        const declaration=manifest.heroModels[index?'athy':'gus']
        assert.equal(actor.rig.path,declaration.path)
        assert.equal(actor.rig.sha256,declaration.sha256)
        assert.equal(actor.rig.clip,'Mixamo_Baked_Idle')
        assert(actor.rig.draws>0&&actor.rig.embeddedTextures===1)
        const steel=actor.materials.find(m=>m.role==='steel'),eyes=actor.materials.find(m=>m.role==='eyes')
        assert(steel.color==='262c38'&&steel.metalness===.88&&steel.normalScale[0]>=.75&&!steel.emission&&eyes.emission>0)
      }
    }
    await page.keyboard.press('Enter')
    async function step(ticks,expected){
      const a=await page.evaluate(n=>{window.__ADVANCE_BATTLE__(n);return window.__GAME_AUDIT__()},ticks)
      const actor=a.actors[a.active]
      assert(a.nativeResolution&&a.noRefsLoadedAsTextures&&a.noVideoTextures&&!a.webglErrors&&!a.consoleErrors,JSON.stringify(a.forbidden))
      assert.equal(a.actors.filter(h=>h.visible).length,1)
      const {x,y,z}=a.position
      assert.deepEqual(actor.position,[x,y-.952,z])
      if(withRigs&&expected)assert.equal(actor.rig.clip,expected)
      route.push({step:a.battle.step,active:a.active,hp:a.battle.hp,actor:actor.position,yaw:actor.yaw,collider:[x,y,z],action:a.action})
      return actor.rig
    }
    const idle=await step(2,'Mixamo_Baked_Idle'),breath=await step(6,'Mixamo_Baked_Idle')
    if(withRigs)assert.notDeepEqual(idle.joints[0].q,breath.joints[0].q)
    await page.keyboard.down('d')
    const run=await step(20,'Bound_Run')
    if(withRigs)assert(Math.abs(run.joints[0].p[2])<1e-5 && run.joints[0].p[1]>.02)
    await page.keyboard.up('d')
    await step(16,'Mixamo_Baked_Idle')
    await page.keyboard.press('q');await step(6,'Bound_Q')
    await step(26)
    await page.keyboard.press('Tab');await step(2)
    await page.keyboard.press('q');await step(5,'Bound_Q')
    await step(19)
    await page.keyboard.press('Shift');await step(4)
    assert.deepEqual(errors,[])
    assert.equal(route.at(-1).active,1)
    const embedded=await gate.finish()
    assert.equal(embedded.length,withRigs?2:0,'Each test actor must fetch its own embedded map')
    console.log(JSON.stringify({gpu,models,routeSamples:route.length,withRigs,
      routeSha256:hash(JSON.stringify(route)),last:route.at(-1),errors}))
    return route
  }finally{await page.close();await server.close()}
}
let browser
try{
  await prepare()
  browser=await chromium.launch({args:native?
    ['--enable-gpu','--use-angle=vulkan','--enable-features=Vulkan','--disable-vulkan-surface']:
    ['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
  const baseline=await check(browser,false)
  await addTestRigs()
  const withRigs=await check(browser,true)
  assert.deepEqual(withRigs,baseline,'The visual model must not change combat or Rapier travel')
  console.log('Production entry: fallback and diagnostic VRM/GLB rigs, skinned draw, clips, actor/collider parity and texture audit passed. Not hero art.')
}finally{
  await browser?.close()
  await rm(root,{recursive:true,force:true})
}
