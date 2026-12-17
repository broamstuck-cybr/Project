// GLTFLoader creates same-origin blob: requests for embedded material maps.
// Never whitelist a scheme or blob name: pin the parent file and every
// returned byte range, then verify the live response against those ranges.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile,readdir} from 'node:fs/promises'
import {join} from 'node:path'
import sharp from 'sharp'

const sum=b=>createHash('sha256').update(b).digest('hex')
const kinds=new Set(['image/png','image/jpeg','image/webp'])
export async function imagesInModel(bytes,digest){
  assert.equal(sum(bytes),digest,'Unexpected model digest')
  assert.equal(bytes.readUInt32LE(),0x46546c67)
  assert.equal(bytes.readUInt32LE(4),2)
  assert.equal(bytes.readUInt32LE(8),bytes.length)
  const offset=20+bytes.readUInt32LE(12)
  assert.equal(bytes.readUInt32LE(16),0x4e4f534a)
  assert.equal(bytes.readUInt32LE(offset+4),0x004e4942)
  const bin=bytes.subarray(offset+8)
  assert.equal(bytes.readUInt32LE(offset),bin.length)
  const json=JSON.parse(bytes.subarray(20,offset).toString('utf8'))
  assert.equal(json.buffers.length,1)
  assert(!json.buffers[0].uri)
  const images=[]
  for(const image of json.images??[]){
    assert(!('uri' in image)&&Number.isInteger(image.bufferView)&&kinds.has(image.mimeType),'Unexpected external image')
    const view=json.bufferViews[image.bufferView],start=view.byteOffset??0,end=start+view.byteLength
    assert.equal(view.buffer,0)
    assert(Number.isSafeInteger(start)&&start>=0&&Number.isSafeInteger(end)&&end>start&&end<=json.buffers[0].byteLength&&end<=bin.length)
    const source=bin.subarray(start,end)
    const texture=sharp(source,{failOn:'warning',limitInputPixels:16_777_216})
    const {format,width,height,pages}=await texture.metadata()
    assert('image/'+format===image.mimeType&&(!pages||pages===1),'Malformed or moving model image')
    const pixels=await texture.toColourspace('srgb').ensureAlpha().raw().toBuffer()
    const pixelSha256=sum(Buffer.concat([Buffer.from(width+'x'+height+':'),pixels]))
    images.push({mime:image.mimeType,sha256:sum(source),pixelSha256,parent:digest})
  }
  return images
}
export async function modelImages(dist,manifest){
  const pins=new Set(Object.values(manifest.heroModels??{}).map(model=>model.sha256))
  const list=[]
  for(const file of await readdir(dist,{recursive:true})){
    if(!/\.(glb|vrm)$/i.test(file))continue
    const bytes=await readFile(join(dist,file)),digest=sum(bytes)
    assert(pins.has(digest),'Unregistered model in build: '+file)
    list.push(...await imagesInModel(bytes,digest))
    pins.delete(digest)
  }
  assert.equal(pins.size,0,'Missing declared model in build')
  return list
}
export function embeddedGate(origin,images){
  const observed=new Set(),pending=[],used=[],errors=[]
  const check=(url,type)=>{
    if(!url.startsWith('blob:'))return false
    const prefix='blob:'+origin+'/'
    assert(images.length&&url.startsWith(prefix)&&new URL(url).origin===origin&&
      /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(url.slice(prefix.length)),'Unexpected blob source')
    assert(type==='fetch'||type==='image','Unexpected embedded resource type')
    return true
  }
  function request(r){
    if(!check(r.url(),r.resourceType()))return false
    assert(!r.redirectedFrom()&&r.method()==='GET'&&!observed.has(r.url()),'Unexpected embedded request')
    observed.add(r.url())
    return true
  }
  function response(r){
    if(!check(r.url(),r.request().resourceType()))return false
    assert(observed.delete(r.url()),'Unpaired blob response')
    const mime=r.headers()['content-type']?.split(';')[0]
    assert.equal(r.status(),200)
    assert(!r.headers().location&&kinds.has(mime),'Unexpected embedded content type')
    pending.push(r.body().then(bytes=>{
      const sha256=sum(bytes)
      const image=images.find(i=>i.sha256===sha256&&i.mime===mime)
      assert(image,'Unregistered image bytes')
      used.push({sha256,mime})
    }).catch(e=>errors.push(e.message)))
    return true
  }
  async function finish(){
    await Promise.all(pending)
    assert.deepEqual(errors,[])
    assert.equal(observed.size,0,'Missing embedded response')
    return used
  }
  return {check,request,response,finish}
}
