import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { validateModelBytes } from '../src/hub/modelPolicy.ts'

const root = 'https://raw.githubusercontent.com/madjin/vrm-samples/e16eb187100149a315ad92c3c9968f1d5baa6c7d/vroid/beta/'
const cast = [
  ['Traveler','Sakurada_Fumiriya','99839f8daf465bab05ac0ca7959373468bb9ce35'],
  ['Mira','Sendagaya_Shino','91f7c9e9ec990efb9de305e4c1d0e32a46498830'],
  ['Yuna','HairSample_Female','0e5235f9a7972fbcbceb74960479b208c27a8707'],
  ['Orla','Vivi','bed294ca40452e8703b530f93db4c5fc015e307d'],
]
function pad(b, fill=0) {
  return Buffer.concat([b,Buffer.alloc((4-b.length%4)%4,fill)])
}
for (const [name,file,expected] of cast) {
  const path = '.cache/cast/'+file+'.vrm'
  const bytes = existsSync(path) ? readFileSync(path) : Buffer.from(await (await fetch(root+file+'.vrm')).arrayBuffer())
  assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'), expected)
  const n = bytes.readUInt32LE(12)
  const doc = JSON.parse(bytes.toString('utf8',20,20+n))
  const vrm = doc.extensions.VRM
  assert.equal(vrm.meta.licenseName,'CC0')
  assert.equal(vrm.meta.allowedUserName,'Everyone')
  assert.equal(vrm.meta.commercialUssageName,'Allow')
  assert.equal(vrm.meta.violentUssageName,'Allow')
  assert(!doc.animations?.length)
  const parts=[], views=[], accessors=[], cache=new Map()
  let length=0
  const sourceView = i => {
    const view=doc.bufferViews[i]
    const offset=n+28+view.byteOffset
    return bytes.subarray(offset,offset+view.byteLength)
  }
  function put(data, original={}) {
    const id=views.push({...original,buffer:0,byteOffset:length,byteLength:data.length})-1
    const block=pad(data)
    parts.push(block)
    length+=block.length
    return id
  }
  function attribute(i) {
    if(cache.has(i))return cache.get(i)
    const a=doc.accessors[i]
    assert(!a.sparse)
    const id=accessors.push({...a,bufferView:put(sourceView(a.bufferView),doc.bufferViews[a.bufferView])})-1
    cache.set(i,id)
    return id
  }
  const map = obj => Object.fromEntries(Object.entries(obj).map(([k,i])=>[k,attribute(i)]))
  for(const image of doc.images){
    const limit=/thumbnail/i.test(image.name)?96:/tops|onepiece|bottoms|body|coat|dress|face_00$/i.test(image.name)?1024:512
    const encoded=await sharp(sourceView(image.bufferView))
      .resize(limit,limit,{fit:'inside',withoutEnlargement:true})
      .png({palette:true,colours:256,effort:4,dither:.48}).toBuffer()
    image.mimeType='image/png'
    image.bufferView=put(encoded)
  }
  const master=vrm.blendShapeMaster
  master.blendShapeGroups=master.blendShapeGroups.filter(g=>['blink','joy','fun','angry','a'].includes(g.presetName))
  const targets=[...new Set(master.blendShapeGroups.flatMap(group=>group.binds.map(b=>b.index)))]
  for (const group of master.blendShapeGroups) for(const b of group.binds) {
    assert.equal(b.mesh,0)
    b.index=targets.indexOf(b.index)
  }
  for(const skin of doc.skins)skin.inverseBindMatrices=attribute(skin.inverseBindMatrices)
  for(const mesh of doc.meshes) {
    const groups=Map.groupBy(mesh.primitives, p=>p.material)
    mesh.primitives=Array.from(groups.values(),list=>{
      const first=list[0]
      const chunks=list.map(p=>{
        assert.deepEqual(p.attributes,first.attributes)
        assert.deepEqual(p.targets,first.targets)
        const a=doc.accessors[p.indices]
        assert.equal(a.componentType,5125)
        return sourceView(a.bufferView).subarray(a.byteOffset,a.byteOffset+4*a.count)
      })
      const data=Buffer.concat(chunks)
      const indices=accessors.push({bufferView:put(data,{target:34963}),count:data.length/4,type:'SCALAR',componentType:5125})-1
      const result={...first,indices,attributes:map(first.attributes)}
      if(first.targets){
        result.targets=targets.map(i=>map(first.targets[i]))
        result.extras={targetNames:targets.map(i=>first.extras.targetNames[i])}
      }
      return result
    })
  }
  for (const mat of doc.materials) {
    delete mat.extensions
    if(mat.alphaMode==='BLEND'){mat.alphaMode='MASK';mat.alphaCutoff=.25}
    mat.pbrMetallicRoughness.roughnessFactor=.82
  }
  doc.extensionsUsed=doc.extensionsUsed.filter(s=>s!=='KHR_materials_unlit')
  doc.bufferViews=views
  doc.accessors=accessors
  doc.buffers=[{byteLength:length}]
  const json=pad(Buffer.from(JSON.stringify(doc)),32)
  const header=Buffer.from(bytes.subarray(0,20)),bin=Buffer.alloc(8)
  header.writeUInt32LE(28+json.length+length,8)
  header.writeUInt32LE(json.length,12)
  bin.writeUInt32LE(length,0)
  bin.writeUInt32LE(0x004e4942,4)
  const result=Buffer.concat([header,json,bin,...parts])
  validateModelBytes(Uint8Array.from(result).buffer)
  writeFileSync('src/hub/kit/'+name+'.vrm',result)
  console.log(name,result.length,doc.meshes.map(m=>m.primitives.length),targets)
}
