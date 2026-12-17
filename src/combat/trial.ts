import * as T from 'three'
import type { SelectiveBloomEffect } from 'postprocessing'
import type { Lighting } from '../world/lighting'
import { isFormInput,type movement } from '../core/movement'
import type { Hero } from '../character/hero'
import type { phaseThreeArt } from '../phase3-art'
import { Encounter, HZ, bindings, rules } from './encounter'
import { effects } from './effects'
import { warden } from './warden'
import { hud } from './hud'

type Controls=Awaited<ReturnType<typeof movement>>
type Art=Awaited<ReturnType<typeof phaseThreeArt>>

function stageResources(maps:T.MeshStandardMaterial[],gi:Lighting,bloom:SelectiveBloomEffect,art:Art){
  const root=new T.Group()
  const models=Array.from({length:Math.max(...rules.waveSizes)},(_,i)=>{
    const model=warden(i===rules.waveSizes.at(-1)!-1,maps[3]!,maps[4]!,gi,bloom)
    root.add(model.root);return model
  })
  const fx=effects(root,bloom.selection,art.texture)
  return {root,models,fx}
}

export function trial(scene:T.Scene,camera:T.PerspectiveCamera,controls:Controls,heroes:Hero[],
  maps:T.MeshStandardMaterial[],gi:Lighting,bloom:SelectiveBloomEffect,art:Art,panel:HTMLElement,
  review:boolean,releaseProbe:()=>void){
  let stage:ReturnType<typeof stageResources>|undefined
  let battle:Encounter|undefined
  let paused=false
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const ui=hud(art.icons,command)
  const keys=new Set([...bindings,'Digit1','Digit2','Tab','ShiftLeft','ShiftRight'])
  function synchronize(){
    controls.mode(!panel.hidden||paused||battle&&battle.result!=='fight'?'blocked':battle?'combat':'free')
    ui.invite.hidden=!!battle||review||art.stats().shown||!panel.hidden
  }
  function enter(){
    releaseProbe()
    stage??=stageResources(maps,gi,bloom,art)
    if(stage.root.parent!==scene)scene.add(stage.root)
    const active=battle?0:controls.stats().active
    paused=false;art.display(false);ui.clear();stage.fx.clear()
    battle=new Encounter(active)
    controls.reset(active);controls.update(0)
    synchronize()
  }
  function leave(){
    if(stage){stage.fx.clear();stage.root.removeFromParent()}
    ui.clear();battle=undefined;paused=false
    camera.fov=52;camera.updateProjectionMatrix()
    controls.mode('blocked')
    synchronize()
  }
  function pause(value:boolean){
    if(!battle||battle.result!=='fight')return
    paused=value;battle.clearInput()
    if(value&&document.pointerLockElement)document.exitPointerLock()
    synchronize()
  }
  function command(code:string){
    if(!panel.hidden)return
    if(code==='Enter'){
      if(paused)pause(false)
      else if(!battle||battle.result!=='fight')enter()
    }else if(code==='KeyH'&&!battle){art.display(!art.stats().shown);synchronize()}
    else if(code==='KeyB'&&battle&&(paused||battle.result!=='fight'))leave()
    else if(code==='KeyP'&&battle)pause(!paused)
    else if(battle&&!paused&&keys.has(code))battle.input(code)
  }
  addEventListener('keydown',e=>{
    if(e.code==='F1'){
      if(!panel.hidden)pause(true)
      synchronize()
      return
    }
    if(isFormInput(e))return
    if(e.code==='Tab'&&battle&&panel.hidden&&!paused&&battle.result==='fight')e.preventDefault()
    if(e.repeat)return
    command(e.code)
  })
  addEventListener('blur',()=>pause(true))
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause(true)})
  const position=()=>{
    const root=heroes[controls.stats().active]!.root
    return {x:root.position.x,y:root.position.y,z:root.position.z,yaw:root.rotation.y}
  }
  function step(b:Encounter){
    b.tick(position(),motion=>{
      if(controls.stats().active!==b.active)controls.select(b.active)
      controls.update(1/HZ,motion)
      return position()
    })
    if(controls.stats().active!==b.active)controls.select(b.active)
    if(!reduced.matches&&b.shake>0){
      const strength=b.shake*b.shake
      camera.rotateX(.005*Math.sin(b.step*3)*strength)
      camera.rotateY(.007*Math.cos(b.step*2.73)*strength)
    }
    stage!.fx.step(b,heroes[b.active]!.root)
    ui.watch(b);b.cues.length=0
    if(b.result!=='fight'){
      synchronize()
      if(document.pointerLockElement)document.exitPointerLock()
    }
  }
  function update(dt:number){
    if(!battle){controls.update(dt);return}
    const active=battle
    if(!paused)active.advance(dt,()=>step(active))
  }
  function paint(){
    if(!battle||!stage){synchronize();return}
    const b=battle
    stage.models.forEach((m,i)=>{
      const foe=b.foes[i]
      if(!foe)m.root.visible=false
      else m.pose(foe,b.step/HZ)
    })
    stage.fx.pose(b)
    // Keep a readable margin around the lock ring in landscape and widen
    // horizontal coverage on portrait screens. Scroll still controls zoom.
    const fov=58+31*(1-T.MathUtils.smoothstep(camera.aspect,.52,1.12))
    if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
    camera.updateMatrixWorld()
    ui.paint(b,camera,paused)
  }
  function stats(){
    if(!battle||!stage)return null
    const b=battle
    return {step:b.step,wave:b.wave+1,wait:b.wait,active:b.active,paused,result:b.result,
      hp:b.hp,cooldowns:b.timers,cast:b.cast?.move.style,contact:b.cast?.move.impact,age:b.cast?.age,
      chain:b.chain,hits:b.hits,dodges:b.dodges,slow:b.slow,stop:b.stop,defeated:b.defeated,dash:b.dash,
      foes:b.foes.map(f=>({boss:f.boss,hp:f.hp,mode:f.mode,left:f.left,mark:f.mark,radius:f.move.radius,x:f.x,z:f.z})),
      ...stage.fx.stats()}
  }
  synchronize()
  if(!review&&new URLSearchParams(location.search).has('battle'))enter()
  return {update,paint,stats,running:()=>!!battle}
}
