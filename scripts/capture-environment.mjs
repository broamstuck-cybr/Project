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
assert.equal(metadata.version,2)
assert.equal(metadata.lobes,6)
const lenses={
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
  const data=await page.evaluate(({pose,options,time})=>{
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
    window.frame(time)
    return document.querySelector('canvas').toDataURL('image/png').split(',')[1]
  },{pose:lenses[lens],options,time})
  const s=await inspect()
  assert.equal(s.preset,'High')
  assert.equal(s.width,1280)
  assert.equal(s.height,720)
  const frame=Buffer.from(data,'base64')
  writeFileSync(join(root,id+'.png'),frame)
  frames[id]=await sharp(frame).resize(640,360).removeAlpha().raw().toBuffer()
  const {channels}=await sharp(frame).stats()
  assert(channels[0].stdev>10,'Flat frame '+id)
  report.shots[id]={lens,time,options,climate:s.climate,mirror:s.mirror,gl:s.gl,drawCalls:s.drawCalls,
    noRefsLoadedAsTextures:s.noRefsLoadedAsTextures,noVideoTextures:s.noVideoTextures}
  console.log(id,s.drawCalls,s.gl)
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
  assert.equal(hubManifest().digest,manifest.digest)
  assert.deepEqual(errors,[])
  report.status='passed'
}finally{
  await close()
  writeFileSync(reportPath,JSON.stringify(report,null,2)+'\n')
}
