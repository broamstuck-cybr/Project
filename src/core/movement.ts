import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import type { Solid } from '../world/pass'
import type { hero,Action } from '../character/hero'

export async function movement(camera:T.PerspectiveCamera,canvas:HTMLCanvasElement,solids:Solid[],heroes:ReturnType<typeof hero>[]) {
  await R.init()
  const world=new R.World({x:0,y:-19,z:0})
  for(const [x,y,z,w,h,d] of solids)world.createCollider(R.ColliderDesc.cuboid(w/2,h/2,d/2).setTranslation(x,y,z))
  const body=world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(0,.97,0))
  const collider=world.createCollider(R.ColliderDesc.capsule(.635,.305),body)
  const control=world.createCharacterController(.012)
  control.enableAutostep(.227,.14,false)
  control.enableSnapToGround(.21)
  const ball=new R.Ball(.155)
  const keys=new Set<string>()
  world.timestep=1/60;world.step()
  let active=0,yaw=0,pitch=.174,radius=4.62,az=0,el=pitch,distance=radius
  // Closed form, critically damped springs keep the same response at uneven frame times.
  function spring(omega:number) {
    let velocity=0
    return (p:number,goal:number,dt:number)=>{
      const offset=p-goal,impulse=velocity+omega*offset,decay=Math.exp(-omega*dt)
      velocity=(velocity-omega*impulse*dt)*decay
      return goal+(offset+impulse*dt)*decay
    }
  }
  const yawStep=spring(32),pitchStep=spring(32),zoomStep=spring(22),extend=spring(21)
  let arm=radius
  let vy=0,speed=0,grounded=true,dash=0,cool=0,time=0,bank=0
  let action:Action='Idle',drag=false
  const velocity=new T.Vector3(),anchor=new T.Vector3(),dir=new T.Vector3()
  function select(index:number) {
    if(index!==active){
      const prev=heroes[active]!.root,next=heroes[index]!.root
      next.position.copy(prev.position);next.rotation.copy(prev.rotation)
      heroes[index]!.pose(1/60,time,action,speed,true)
    }
    active=index
    heroes.forEach((h,i)=>h.root.visible=i===index)
  }
  select(0)
  function key(e:KeyboardEvent) {
    if(e.target instanceof HTMLInputElement && e.code==='Space')return
    if(['Tab','Digit1','Digit2','Space'].includes(e.code))e.preventDefault()
    keys.add(e.code)
    if(e.repeat)return
    if(e.code==='Tab'||e.code==='Digit1'||e.code==='Digit2')select(e.code==='Tab'?1-active:Number(e.code.at(-1))-1)
    if(e.code==='Space'&&grounded){vy=7.5;grounded=false}
    if(e.code.startsWith('Shift')&&cool<=0){dash=.19;cool=.73}
  }
  addEventListener('keydown',key)
  addEventListener('keyup',e=>keys.delete(e.code))
  addEventListener('blur',()=>{keys.clear();drag=false})
  canvas.addEventListener('pointerdown',e=>{drag=true;canvas.setPointerCapture(e.pointerId)})
  canvas.addEventListener('pointercancel',()=>drag=false)
  canvas.addEventListener('pointerup',()=>drag=false)
  canvas.addEventListener('dblclick',()=>{canvas.requestPointerLock()?.catch(()=>{})})
  canvas.addEventListener('pointermove',e=>{
    if(!drag&&document.pointerLockElement!==canvas)return
    yaw-=e.movementX*.005;pitch=T.MathUtils.clamp(pitch+e.movementY*.004,-.36,1.16)
  })
  canvas.addEventListener('wheel',e=>{e.preventDefault();radius=T.MathUtils.clamp(radius*Math.exp(e.deltaY*.0014),.71,7.5)},{passive:false})
  function update(dt:number){
    bank+=Math.min(dt,.12);time+=dt
    const next=heroes[active]!.root
    az=yawStep(az,yaw,dt)
    el=pitchStep(el,pitch,dt)
    distance=zoomStep(distance,radius,dt)
    const x=Number(keys.has('KeyD'))-Number(keys.has('KeyA')), z=Number(keys.has('KeyS'))-Number(keys.has('KeyW'))
    const sprint=keys.has('ShiftLeft')||keys.has('ShiftRight')
    const target=new T.Vector3(x,0,z)
    if(!target.lengthSq()&&dash>0)target.z=-1
    target.normalize().applyAxisAngle(new T.Vector3(0,1,0),az).multiplyScalar(dash>0?10:sprint?6.6:3.48)
    for(;bank>=1/60;bank-=1/60){
      velocity.lerp(target,dash>0?.65:.286);speed=velocity.length()
      vy=Math.max(-18,vy-20/60);dash-=1/60;cool-=1/60
      control.computeColliderMovement(collider,{x:velocity.x/60,y:vy/60,z:velocity.z/60},undefined,undefined,c=>c.handle!==collider.handle)
      const delta=control.computedMovement(),p=body.translation()
      body.setNextKinematicTranslation({x:p.x+delta.x,y:p.y+delta.y,z:p.z+delta.z})
      grounded=control.computedGrounded()
      if(grounded&&vy<0)vy=0
      world.step()
    }
    const p=body.translation()
    next.position.set(p.x,p.y-.952,p.z)
    if(speed>.12){
      const a=Math.atan2(velocity.x,velocity.z)-next.rotation.y
      next.rotation.y+=Math.atan2(Math.sin(a),Math.cos(a))*(1-Math.exp(-16*dt))
    }
    heroes[1-active]!.root.rotation.y=next.rotation.y
    action=!grounded?(vy>0?'Jump':'Fall'):dash>0?'Dash':speed<.12?'Idle':sprint?'Sprint':'Run'
    heroes[active]!.pose(dt,time,action,speed)
    anchor.copy(next.position);anchor.y+=1.11+.61*(1-T.MathUtils.smoothstep(distance,.71,2.9))
    dir.set(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el))
    const hit=world.castShape(anchor,{x:0,y:0,z:0,w:1},dir,ball,.02,distance,true,undefined,undefined,collider)
    const safe=hit?Math.max(.08,hit.time_of_impact-.045):distance
    // Retract immediately on impact. Smoothly recover the boom as obstacles clear.
    arm=Math.min(safe,Math.max(.08,extend(arm,safe,dt)))
    camera.position.copy(anchor).addScaledVector(dir,arm)
    camera.lookAt(anchor)
  }
  return {update,select,stats:()=>({action,active,grounded,speed,position:body.translation(),az,el,distance,arm})}
}
