// Deterministic environment check. Always draw the shipping WebGL scene.
// The lens and clock are held constant for each toggle pair.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { openSession } from './hub-session.mjs'
import { hubManifest } from './hub-manifest.mjs'
import { sourceAudit } from './anti-cheat-audit.mjs'

const root=process.env.SANCTUARY_QA_DIR||'.cache/environment'
const reportPath=join(root,'environment.json')
mkdirSync(root,{recursive:true})
assert.deepEqual(sourceAudit(),[])
const metadata=JSON.parse(readFileSync('public/lighting/hub/meta.json'))
assert.equal(metadata.version,3)
assert.equal(metadata.lobes,6)
const lenses={
  water:[16.5,[1.1,1.03,5.55],[0,-.1,3.57],61],
  strand:[17.3,[26,3,-11],[49,-6,-34],65],
  dawn:[6.3,[-4,1.42,9.4],[-8,3,-14],63],
  tea:[18.5,[17.69,1.43,-2.426],[18.56,1.12,-3.61],57],
  stall:[18.5,[-10.82,1.8,12.72],[-12.77,1.38,11.11],60],
  basin:[18.5,[.8,1.52,13.56],[-.4,3.7,-14],60],
  cascade:[17.7,[-4.65,1.72,-15.12],[-7.25,2.44,-20.45],63],
  market:[18.5,[-10.24,1.58,7.86],[-10.53,2.15,-11.98],64],
  sun:[16.5,[-5,1.8,8.4],[5.2,3,-12],57],
  night:[22,[-10.24,1.58,7.86],[-10.53,2.15,-11.98],64],
  sea:[16.5,[27,3.7,20],[10,3,10],53],
  floor:[18.5,[.62,.83,12.95],[-3.65,.22,6.6],63],
  gate:[18.5,[1,2,-9],[0,8,-23],57],
  coast:[16.5,[-35,1.8,22],[-20,-2,1],59],
}
const {page,inspect,errors,manifest,initial,close}=await openSession({manual:true})
const report={build:manifest.digest,backend:initial.backend,width:initial.width,height:initial.height,
  status:'failed',metadata,lenses,shots:{},changes:{},errors}
const frames={}
async function shot(id,lens=id,options={},time=22) {
  const data=await page.evaluate(async ({pose,options,time,intro})=>{
    if(Object.keys(options).length){
      game.go('settings')
      for(const [name,value] of Object.entries(options)){
        const el=document.querySelector('[data-key="'+name+'"]')
        if(!el)throw Error('Missing option '+name)
        if(el.type==='checkbox')el.checked=value
        else el.value=value
        el.dispatchEvent(new Event('input',{bubbles:true}))
      }
    }
    const [hour,eye,target,fov]=pose
    window.__SET_CAMERA_PROBE__('rift')
    game.hour=hour
    camera.position.fromArray(eye)
    camera.lookAt(...target)
    camera.fov=fov
    camera.updateProjectionMatrix()
    await window.__PREPARE_DISTRICTS__()
    if(intro)window.__SET_CAMERA_PROBE__('intro')
    window.frame(time)
    return document.querySelector('canvas').toDataURL('image/png').split(',')[1]
  },{pose:lenses[lens],options,time,intro:id.startsWith('intro')})
  const s=await inspect()
  assert.equal(s.preset,'High')
  assert.equal(s.width,1280)
  assert.equal(s.height,720)
  const frame=Buffer.from(data,'base64')
  writeFileSync(join(root,id+'.png'),frame)
  frames[id]=await sharp(frame).resize(640,360).removeAlpha().raw().toBuffer()
  const {channels}=await sharp(frame).stats()
  assert(channels[0].stdev>10,'Flat frame '+id)
  report.shots[id]={lens,time,options,climate:s.climate,districts:s.districts,port:s.port,tide:s.tide,mirror:s.mirror,gl:s.gl,drawCalls:s.drawCalls,
    noRefsLoadedAsTextures:s.noRefsLoadedAsTextures,noVideoTextures:s.noVideoTextures}
  assert.equal(s.districts.errors,0)
  assert(s.districts.sites.includes('plaza'))
  console.log(id,s.drawCalls,s.gl,s.districts.depthReads)
}
function compare(base,key){
  const a=frames[base],b=frames[key]
  let sum=0,n=0
  for(let i=0;i<a.length;i+=3){
    const delta=Math.max(...[0,1,2].map(c=>Math.abs(a[i+c]-b[i+c])))
    sum+=delta
    if(delta>3)n++
  }
  report.changes[key]={base,meanMaxDelta:+(sum*3/a.length).toFixed(3),percentOver3:+(300*n/a.length).toFixed(3)}
  assert(sum>0 && n>25,'No measurable effect '+key)
}
try{
  await shot('cascade')
  await shot('flow','cascade',{},22.25)
  compare('cascade','flow')
  for (const name of ['basin','sun','floor','market','night','gate','sea','coast'])await shot(name)
  await shot('water')
  await shot('noRefraction','water',{'Water refraction':false})
  await shot('noCaustics','water',{'Water refraction':true,'Water caustics':false})
  await shot('causticFlow','water',{'Water caustics':true},22.5)
  for(const key of ['noRefraction','noCaustics','causticFlow'])compare('water',key)
  await shot('floorLit','floor')
  await shot('noLocal','floor',{'Local reflections':false})
  compare('floorLit','noLocal')
  await shot('stall','stall',{'Local reflections':true})
  for(const key of ['tea','dawn','strand'])await shot(key)
  await shot('noBounce','market',{'Bounced light':false})
  await shot('noShafts','sun',{'Bounced light':true,'Light shafts':false})
  await shot('noContact','floor',{'Light shafts':true,'Contact shadows':false})
  await shot('clear','sun',{'Contact shadows':true,Weather:'Clear'})
  await shot('mist','sun',{Weather:'Sea mist'})
  await shot('noShadows','sun',{Weather:'After rain',Shadows:false})
  assert.equal(report.shots.clear.climate.wet,0)
  assert.equal(report.shots.noBounce.climate.bounce,0)
  assert.equal(report.shots.noContact.climate.contact,false)
  assert.equal(report.shots.noShafts.climate.shafts,false)
  for(const id of ['clear','mist','noShafts','noShadows'])compare('sun',id)
  compare('market','noBounce')
  compare('floor','noContact')
  compare('market','night')
  await shot('rain','sun',{Shadows:true,Weather:'Rain'})
  await shot('storm','sun',{Weather:'Storm'})
  await shot('lightning','sun',{},22.6)
  compare('sun','rain')
  compare('rain','storm')
  compare('storm','lightning')
  assert.equal(report.shots.storm.tide.storm,1)
  assert.equal(report.shots.storm.port.residentCount,0)
  assert(report.shots.sun.port.residentCount>0)
  assert(report.shots.storm.districts.depthReads>0)
  assert(report.shots.storm.districts.released>0)
  await shot('introSea','sea',{Weather:'After rain'},3)
  await shot('introMirror','water',{},9.6)
  await shot('introPlaza','basin',{},18)
  await page.evaluate(()=>{game.go('title')})
  await page.locator('[data-action="play"]').click({timeout:30000})
  await page.evaluate(async()=>{
    game.hour=18.5
    game.travel(6,false)
    await window.__PREPARE_DISTRICTS__()
    window.frame(23)
  })
  const evening=await inspect()
  assert.equal(evening.port.eventId,'lanterns')
  assert.equal(evening.port.audio.state,'running')
  assert(evening.port.audio.nearby>0)
  const stamps=await page.evaluate(()=>JSON.parse(localStorage.getItem('sanctuary.stamps')??'[]'))
  assert(stamps.includes('lanterns'))
  await page.evaluate(()=>{
    game.player.set(0,0,2)
    window.frame(23.3)
    game.player.z+=.8
    window.frame(23.6)
  })
  const after=await inspect()
  assert(after.tide.impulses>0)
  report.walk={audio:evening.port.audio,stamps,impulses:after.tide.impulses,drawCalls:after.drawCalls}
  assert.equal(hubManifest().digest,manifest.digest)
  assert.deepEqual(errors,[])
  report.status='passed'
}finally{
  await close()
  writeFileSync(reportPath,JSON.stringify(report,null,2)+'\n')
}
