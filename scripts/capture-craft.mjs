import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { openSession } from './hub-session.mjs'
import { hubManifest } from './hub-manifest.mjs'

const qa = process.env.SANCTUARY_QA_DIR || 'qa'
mkdirSync(qa,{recursive:true})
const {page:p,inspect,initial,manifest,errors,close} = await openSession({manual:true})
const report={build:manifest.digest,backend:initial.backend,width:1280,height:720,
  captures:{},errors,status:'failed'}
const cut = (name) => p.evaluate(name => window.__SET_CAMERA_PROBE__(name),name)
const frame = (t) => p.evaluate(t=>window.frame(t),t)
const audit = () => p.evaluate(()=>window.__GAME_AUDIT__())
const capture = async (id, hud=false) => {
  const state=await inspect()
  const details=await p.evaluate(()=>({
    time:game.clock, hero:game.actors[game.active].root.name,hour:game.hour,
    lens:[...camera.position.toArray(),...camera.quaternion.toArray(),camera.fov],
    cast:game.actors.filter(c => c.root.visible).map(c=>{
      const origin=c.root.getWorldPosition(game.player.clone())
      let sole=Infinity
      c.root.updateMatrixWorld(true)
      c.root.traverse(mesh=>{
        if(!mesh.isSkinnedMesh)return
        mesh.skeleton.update()
        const point=game.player.clone()
        const n=mesh.geometry.getAttribute('position').count
        for(let i=0;i<n;i++){
          mesh.getVertexPosition(i,point)
          point.applyMatrix4(mesh.matrixWorld)
          sole=Math.min(sole,point.y-origin.y)
        }
      })
      return {name:c.root.name,soleMM: Math.round(sole*1000)}
    }),
  }))
  assert.equal(state.width,1280)
  assert.equal(state.height,720)
  assert.equal(state.preset,'High')
  for (const cast of details.cast) {
    assert(Number.isFinite(cast.soleMM))
    assert(Math.abs(cast.soleMM)<40,'Boots away from their ground plane: ' + cast.name)
  }
  report.captures[id]={...details,drawCalls:state.drawCalls,triangles:state.triangles,
    noRefsLoadedAsTextures:state.noRefsLoadedAsTextures,noVideoTextures:state.noVideoTextures}
  if(hud) await p.screenshot({path:join(qa,id+'.png'),animations:'disabled'})
  else {
    const canvas=await p.evaluate(()=>document.querySelector('canvas').toDataURL('image/png').split(',')[1])
    writeFileSync(join(qa,id+'.png'),Buffer.from(canvas,'base64'))
  }
  console.log(id,state.drawCalls)
}
try{
  await cut('intro')
  for(let i=0;i<=467;i++){
    // No skipped pose frames when capturing the close hero and same cinema keys.
    await frame(i/24)
    const id={90:'platform_cliffs_and_water',264:'realistic_street_puddles',467:'realistic_hub_gold_angle'}[i]
    if(id)await capture(id)
  }
  await capture('platform_hub_twilight')
  await p.evaluate(()=>{game.go('title');game.go('heroes');game.swap(1)})
  await frame(21)
  await capture('platform_hero_viewer',true)
  await capture('realistic_roxie_full')
  await p.evaluate(()=>{game.zoom=.728})
  await frame(21.25)
  await capture('realistic_roxie_closeup')
  await p.evaluate(()=>{game.swap(0);game.zoom=3.43})
  await frame(21.5)
  await capture('realistic_gus_full')
  // Optional 4K maps are opt-in. The default view/FPS gates stay on 2K.
  const terrain=(await audit()).terrain
  if(terrain) {
    assert.equal(terrain.albedo,2048)
    assert.equal(terrain.normal,2048)
    await p.evaluate(()=>{game.go('play');game.go('settings')})
    await p.locator('[data-key="Terrain detail"]').selectOption('4K')
    await p.waitForFunction(()=>window.__GAME_AUDIT__().terrain.albedo===4096)
    assert.equal((await audit()).terrain.normal,4096)
    await frame(21.65)
    await inspect()
    await p.locator('[data-key="Terrain detail"]').selectOption('2K')
    await p.waitForFunction(()=>window.__GAME_AUDIT__().terrain.albedo===2048)
    await frame(21.75)
    await inspect()
    report.fourK='True 4096×4096 base-color/normal and successful return to 2048×2048'
  }
  assert.deepEqual(errors,[])
  assert.equal(hubManifest().digest,manifest.digest)
  report.status='passed'
}catch(e){
  errors.push(String(e).slice(0,180)); console.error(e); process.exitCode=1
}finally{
  await close()
  writeFileSync(join(qa,'hub-craft.json'),JSON.stringify(report,null,2)+'\n')
}
