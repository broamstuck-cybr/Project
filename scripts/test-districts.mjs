import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {artisan} from '../src/hub/artisan.ts'
import {streamDistricts} from '../src/hub/stream.ts'
import {reduceDepth,behind} from '../src/hub/visibility.ts'
import {T,scene,plan} from '../src/hub/kit.ts'
import {sites} from '../src/hub/landmarkLayout.ts'

const rect=new T.Box3(new T.Vector3(.14,.12,.66),new T.Vector3(.57,.63,.71))
const image=new Float32Array(63*31).fill(.47)
assert(behind(reduceDepth(image,63,31),rect))
image[16*63+18]=1
assert(!behind(reduceDepth(image,63,31),rect))
assert(!behind(reduceDepth(image,63,31),rect.clone().translate(new T.Vector3(-.32,0,0))))
const recipe=id=>JSON.parse(readFileSync('public/districts/'+id+'.json'))
let faces=0
for(const id of [...sites,'plaza']){
  const data=recipe(id)
  assert.equal(data.site,id)
  const assemble=()=>{
    const root=artisan(data,new T.Scene()),sum=createHash('sha256')
    for(const mesh of root.children){
      assert(!mesh.castShadow)
      const attr=mesh.geometry.getAttribute('position').array
      assert(attr.length && attr.every(Number.isFinite))
      assert(mesh.geometry.getAttribute('uv1').array.every(x=>x===-1),'Streamed prop consumes a bake chart')
      sum.update(attr)
      faces+=mesh.geometry.index.count/6
      mesh.geometry.dispose()
    }
    return sum.digest('hex')
  }
  assert.equal(assemble(),assemble())
}
const input=url=>recipe(url.split('/').pop().split('.')[0])
const load=async url=>({ok:true,json:async()=>input(url)})
const visibility={reads:0,hidden:()=>false}
let refresh=0
const stream=streamDistricts(visibility,()=>refresh++,load)
const distant=new T.Vector3(100,100,100)
await stream.prepare(distant)
assert.deepEqual(stream.report().sites,['plaza'])
const near=new T.Vector3(plan.rift.x,0,plan.rift.z)
await stream.prepare(near)
assert(stream.report().sites.includes('rift'))
await stream.prepare(near.clone().add(new T.Vector3(0,0,-33)))
assert(stream.report().sites.includes('rift'))
await stream.prepare(distant)
assert(!stream.report().sites.includes('rift'))
assert(stream.report().released>0&&refresh>1)
stream.dispose()
const deferred=streamDistricts(visibility,()=>{},load)
await Promise.all([deferred.prepare(near),deferred.prepare(distant)])
assert.deepEqual(deferred.report().sites,['plaza'])
deferred.dispose()
const fail=streamDistricts(visibility,()=>{},async()=>{throw Error('No route')})
await fail.prepare(near)
assert(fail.report().errors>0)
fail.dispose()
assert(!scene.children.some(c=>c.name.startsWith('Artisan')))
console.log('Eight independent recipes, '+faces+' triangles, eviction, stale loads, failure fallback and depth pyramid passed')
