import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'

const src = process.argv[2]
if (!src) throw Error('Usage: node tools/hub/packCoast.mjs <verified-four-k-source-dir>')
const out = 'assets/textures/pbr/sanctuary_coast'
const sha = data => createHash('sha256').update(data).digest('hex')
const maker = 'https://polyhaven.com/a/mossy_rock'
const sourceBase = 'https://dl.polyhaven.org/file/ph-assets/Textures/png/4k/mossy_rock/mossy_rock_'
const originals = {
  Diffuse: ['diff','bbd0401e580fc23c7e9defde18123a41cbce8a133646dbbf76ed887cda4c6814'],
  nor_gl: ['nor_gl','d9b98748bf2c3bc9ed8a3d896c51454c869ca56fb34fa3924789c68149b15eb3'],
  Rough: ['rough','d00662894ee668fd1f51e52a2e3b4b48d55371aa7ba2c3134630a1294f76c0e1'],
}
const input = Object.fromEntries(Object.keys(originals).map(key => {
  const bytes = readFileSync(join(src,key + '.png'))
  assert.equal(sha(bytes),originals[key][1])
  return [key,bytes]
}))
const manifest = {
  title:'Mossy Rock', author:'Rob Tuytel', source:maker, license:'CC0-1.0', licenseURL:'https://polyhaven.com/license',
  colorSpace:'sRGB for base color; roughness alpha and OpenGL normals are linear',
  originals:Object.fromEntries(Object.entries(originals).map(([key,[map,sha256]]) =>
    [key,{ url:sourceBase + map + '_4k.png', sha256 }])),
  files:{},
}
mkdirSync(out,{recursive:true})
sharp.concurrency(2)
for (const [tag,n] of [['2k',2048],['4k',4096]]) {
  const resized = key => sharp(input[key]).resize(n,n,{kernel:'lanczos3'})
  const color = await resized('Diffuse').removeAlpha().raw().toBuffer()
  const r = await resized('Rough').greyscale().raw().toBuffer()
  assert.equal(r.length,n*n)
  assert.equal(color.length,3*n*n)
  const rgba = Buffer.alloc(4*n*n)
  for(let i=0;i<r.length;i++){
    rgba[4*i]=color[3*i]
    rgba[4*i+1]=color[3*i+1]
    rgba[4*i+2]=color[3*i+2]
    // alpha==0 triggers a transparent-color encoder shortcut; do not lose rock color.
    rgba[4*i+3]=Math.max(1,r[i])
  }
  const colorPack = await sharp(rgba,{raw:{width:n,height:n,channels:4}})
    .webp({quality:90,alphaQuality:100,effort:4}).toBuffer()
  const normalPack = await resized('nor_gl').removeAlpha()
    .webp({quality:95,nearLossless:true,effort:4}).toBuffer()
  for (const [kind,buf] of [['pbr',colorPack],['normal',normalPack]]) {
    const file='coast_' + tag + '_' + kind + '.webp'
    writeFileSync(join(out,file),buf)
    manifest.files[file]={resolution:[n,n],sha256:sha(buf),bytes:buf.length}
    console.log(file,buf.length)
  }
}
writeFileSync(join(out,'PROVENANCE.json'),JSON.stringify(manifest,null,2)+'\n')
