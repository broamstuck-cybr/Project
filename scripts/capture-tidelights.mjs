import {openSession} from '../scripts/hub-session.mjs'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import {mkdirSync,writeFileSync} from 'node:fs'
const folder=process.env.SANCTUARY_QA_DIR || '.cache/tidelights'
mkdirSync(folder,{recursive:true})
const width=+(process.env.WIDTH||960)
const lenses={
 cafe:[[10.6,1.21,4.25],[18.65,1.42,.05],59],
 right:[[11.5,1.21,5.8],[18.65,1.42,.05],59],
 low:[[12.24,.86,1.21],[18.65,1.26,1.1],62],
 avenue:[[15.82,1.28,6.3],[14.45,1.25,-4.9],62],
 cafe2:[[12.7,1.21,-2.49],[19.3,1.15,2.63],57],
 night:[[9.83,1.02,6.3],[16.75,1.13,-4.26],63,20.5],
 basin:[[.8,1.52,13.56],[-.4,3.7,-14],60],
}
const {page,initial,close,manifest,errors}=await openSession({manual:true,width,height:Math.round(width*9/16)})
console.log(initial.device,manifest.digest)
const data={build:manifest.digest,width,shots:{}}
try{
 for(const id of process.argv.length>2?process.argv.slice(2):Object.keys(lenses)){
  const [eye,target,fov,hour=18.5]=lenses[id]
  const state=await page.evaluate(async ([eye,target,fov,hour])=>{
   window.__SET_CAMERA_PROBE__('rift')
   game.hour=hour
   camera.position.fromArray(eye)
   camera.lookAt(...target)
   camera.fov=fov
   camera.updateProjectionMatrix()
   await __PREPARE_DISTRICTS__()
   frame(6.4)
   const jpeg=document.querySelector('canvas').toDataURL('image/jpeg',.97)
   const {climate,gl,drawCalls,noVideoTextures,noRefsLoadedAsTextures}=__GAME_AUDIT__()
   return {jpeg,climate,gl,drawCalls,noVideoTextures,noRefsLoadedAsTextures}
  },[eye,target,fov,hour])
  const {jpeg,...rest}=state
  assert.equal(rest.gl,0)
  assert(rest.drawCalls > 0 && rest.drawCalls < 400)
  assert(rest.noVideoTextures && rest.noRefsLoadedAsTextures)
  assert.deepEqual(errors,[])
  data.shots[id]={eye,target,fov,...rest}
  console.log(id, rest.gl,rest.drawCalls,errors)
  await sharp(Buffer.from(jpeg.split(',')[1],'base64')).jpeg({quality:95,chromaSubsampling:'4:4:4'}).toFile(folder+'/'+id+'.jpg')
 }
 writeFileSync(folder+'/frames.json',JSON.stringify(data,null,2))
} finally {await close()}
