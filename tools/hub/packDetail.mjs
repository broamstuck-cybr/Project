// Linear detail packets derived from the project's existing CC0 sources.
// B carries physical roughness. A is a local contrast mask, never illumination.
import sharp from 'sharp'
import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
const target='assets/textures/pbr/sanctuary_detail'
const size=1024
const meta={license:'CC0-1.0',colorSpace:'linear RG normal XY, B roughness, A pigment variation',files:{}}
mkdirSync(target,{recursive:true})
for(const [kind,source] of [['stone','monastery_stone_floor'],['wood','weathered_planks'],['alloy','metal_plate_02'],['salt','mossy_rock']]){
  const map=name=>sharp('assets/textures/pbr/'+source+'/'+name).resize(size,size)
  const [n,r,c,blur,occlusion,metal]=await Promise.all([
    map('normal.webp'),map('roughness.png').greyscale(),
    map('albedo.webp').greyscale(),map('albedo.webp').greyscale().blur(11),
    map('ao.png').greyscale(),
    map(kind==='alloy'?'metalness.png':'ao.png').greyscale(),
  ].map(im=>im.raw().toBuffer()))
  const pixels=Buffer.alloc(size*size*4)
  for(let i=0;i<r.length;i++){
    const quant=x=>Math.round(Math.max(0,Math.min(248,x))/8)*8
    pixels[i*4]=quant(n[i*3])
    pixels[i*4+1]=quant(n[i*3+1])
    pixels[i*4+2]=quant(r[i])
    pixels[i*4+3]=Math.max(16,quant(128+2*(c[i]-blur[i])))
    if(kind==='salt'){
      pixels[i*4+2]=quant(occlusion[i])
      pixels[i*4+3]=quant(128+1.57*(c[i]-105))
    }else if(kind==='alloy'){
      pixels[i*4+3]=quant(metal[i]*occlusion[i]/255)
    }
  }
  const data=await sharp(pixels,{raw:{width:size,height:size,channels:4}})
    .webp({lossless:true,effort:5}).toBuffer()
  const file='detail_'+kind+'.webp'
  writeFileSync(target+'/'+file,data)
  meta.files[file]={source:'https://polyhaven.com/a/'+source,resolution:[size,size],
    ...(kind==='salt'?{channels:'RG normal XY, B occlusion, A mineral density'}:kind==='alloy'?{channels:'RG normal XY, B roughness, A metal coverage × occlusion'}:{}),
    bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')}
}
writeFileSync(target+'/PROVENANCE.json',JSON.stringify(meta,null,2)+'\n')
