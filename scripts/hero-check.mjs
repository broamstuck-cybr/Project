// The independent swatch page covers only flat maps. A registered rig must
// actually draw in the matching production camera or the route is incomplete.
import assert from 'node:assert/strict'
export function checkHero(audit,models,id) {
  const actor=audit.actors.find(a=>a.name.toLowerCase()===id)
  assert(actor?.visible, id+' is not visible in its inspection camera')
  const declaration=models?.[id]
  if(!declaration) {
    assert.equal(actor.source,'procedural')
    assert.equal(actor.rig,null)
  }else{
    assert.equal(actor.source,'embedded',id+' fell back with an active declaration')
    assert.equal(actor.rig.path,declaration.path)
    assert.equal(actor.rig.sha256,declaration.sha256)
    assert(actor.rig.draws>0 && actor.rig.bones>0, id+' did not draw a skin')
    if(declaration.clipMap?.Idle)assert.equal(actor.rig.clip,declaration.clipMap.Idle)
  }
  assert(actor.materials.length)
  for(const surface of actor.materials) {
    if(!['glow','eyes','chest','weaponEnergy'].includes(surface.role))
      assert.equal(surface.emission,0,id+' emissive '+surface.role)
  }
}
