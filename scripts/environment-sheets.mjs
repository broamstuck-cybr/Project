// node scripts/environment-sheets.mjs CURRENT_DIR OUTPUT_DIR [E8EAE38_DIR]
// Build proof sheets without re-lighting, painting over or cropping the WebGL frames.
import sharp from 'sharp'
import { join } from 'node:path'
import { mkdirSync, readFileSync, copyFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const [src='.cache/environment',out='.cache/environment/review',before]=process.argv.slice(2)
const report=JSON.parse(readFileSync(join(src,'environment.json')))
assert.equal(report.status,'passed')
assert.deepEqual(report.errors,[])
mkdirSync(out,{recursive:true})
const frame=(name,folder=src)=>join(folder,name+'.png')
const encode=(pipeline,name)=>pipeline.jpeg({quality:89,mozjpeg:true}).toFile(join(out,name+'.jpg'))
async function sheet(name,labels,rows,width=928) {
  const gap=4,bar=56,h=width*9/16,w=labels.length*(width+gap)-gap
  const parts=[]
  for (const [column,label] of labels.entries()) {
    const left=(width+gap)*column
    const labelSVG=`<svg width="${width}" height="${bar}" xmlns="http://www.w3.org/2000/svg">
      <path d="M22 28l6 -6 6 6 -6 6z" fill="#edc390"/>
      <text x="48" y="35" font-family="DejaVu Sans,sans-serif" letter-spacing="1.2" font-size="19" fill="#fff1da">${label}</text></svg>`
    parts.push({input:Buffer.from(labelSVG),top:0,left})
    for (const [row,files] of rows.entries()) {
      const source=sharp(files[column])
      const meta=await source.metadata()
      assert.equal(meta.width,report.width)
      assert.equal(meta.height,report.height)
      parts.push({input:await source.resize(width,h).png().toBuffer(),left,top:bar+(gap+h)*row})
    }
  }
  await encode(sharp({create:{width:w,height:bar+rows.length*(h+gap)-gap,channels:3,background:'#111b2b'}})
    .composite(parts),name)
}
for(const name of ['sun','basin','cascade','gate','sea','coast'])await encode(sharp(frame(name)),name)
if(before)await sheet('compare',['TRƯỚC    /    e8eae38','SAU    /    '+report.metadata.spp+' MẪU    ·    '+report.metadata.bounces+' LẦN DỘI'],
  ['sun','market','basin'].map(key=>[frame(key,before),frame(key)]))
await sheet('bounce',['TẮT ÁNH SÁNG DỘI','BẬT ÁNH SÁNG DỘI'],[[frame('noBounce'),frame('market')]])
await sheet('weather',['TRỜI QUANG','SAU MƯA','SƯƠNG BIỂN'],[[frame('clear'),frame('sun'),frame('mist')]],688)
copyFileSync(join(src,'environment.json'),join(out,'environment.json'))
console.log('Stored WebGL inspection sheets in',out)
