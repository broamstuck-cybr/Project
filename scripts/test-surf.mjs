import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { T, rock, scene, paths, readKit, regions } from '../src/hub/kit.ts'
import { buildWorld, islands } from '../src/hub/world.ts'
import { shoreDistance, coastBounds, waterline, littoralRocks } from '../src/hub/surf.ts'

const read = (field,x,z) => {
  const {width,data} = field.image
  const pixel = p => Math.floor((p/coastBounds+.5)*width)
  return T.DataUtils.fromHalfFloat(data[pixel(z)*width+pixel(x)])
}
// A vertical wall through the sea plane, translated and rotated by its parent.
const wall = new T.Group()
wall.name='headland'
wall.position.set(5,waterline,-3)
wall.rotation.y=Math.PI/2
const face=new T.Mesh(new T.PlaneGeometry(8,4))
face.userData.kind=rock
wall.add(face)
const slice=shoreDistance(wall)
assert(read(slice,5,-3)<.15)
assert(Math.abs(read(slice,8,-3)-3)<.2)
assert(read(slice,5,4)>2.8)
wall.position.y+=3
assert.equal(read(shoreDistance(wall),5,-3),18)
readKit(readFileSync('src/hub/kit/coastal.glb').buffer)
buildWorld()
const layout = [paths.length,regions.length]
const bare = shoreDistance(scene)
const layer = littoralRocks(islands)
assert.deepEqual([paths.length,regions.length],layout)
assert.equal(layer.children.length,1)
assert(!layer.children[0].castShadow)
const full = shoreDistance(scene)
let added=0, cliffs=0
for (const [i,value] of full.image.data.entries()) {
  assert(value<=bare.image.data[i] && value<=T.DataUtils.toHalfFloat(18))
  if(value<T.DataUtils.toHalfFloat(.2)) {
    if(bare.image.data[i]>T.DataUtils.toHalfFloat(.6))added++
    else cliffs++
  }
}
assert(added>500 && cliffs>500)
console.log({cliffs,added,layout})
