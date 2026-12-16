import sharp from 'sharp'
import { readFile, mkdir } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { targets } from './ui-pack.mjs'

export async function sheet(art){
  const entries=[0,1,10,11,2,3,4,5,6,7,8,9].map(i=>art.find(a=>a.target===targets[i].path))
  const labels=['Gus  /  1001','Athy  /  1005','Warning  /  2204','Carved plaza','Triple crescent','Shadow dash','Blade whirlwind','Moonlit shockwave','Piercing arrow','Backflip volley','Phantom rain','Moonlit rail shot']
  const layers=[]
  const title=(x,y,text,size=19,fill='#eef2fa')=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+fill+'" font-family="DejaVu Sans">'+text+'</text>'
  let page='<svg width="1600" height="1370" xmlns="http://www.w3.org/2000/svg"><defs><pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse"><path fill="#172233" d="M0 0H32V32H0Z"/><path fill="#202d3f" d="M0 0H16V16H0ZM16 16H32V32H16Z"/></pattern></defs><rect width="100%" height="100%" fill="#0a111e"/>'
  page+=title(46,57,'THE MOONLIT PASS',32)+title(47,91,'PROJECT     /     ASSET REVIEW',17,'#b2c2d6')
  page+=title(1230,68,art.filter(x=>x.origin==='9router').length+' ROUTER    ·    '+art.filter(x=>x.origin==='procedural').length+' FALLBACK',20,'#e1c18c')
  for(const [i,a] of entries.entries()){
    if(!a)throw Error('Missing asset for the contact sheet')
    const col=i%4,row=Math.floor(i/4),x=48+col*379,y=[128,568,958][row],h=row?284:342
    page+='<rect x="'+x+'" y="'+y+'" width="364" height="'+h+'" rx="6" fill="url(#grid)"/>'
    page+=title(x,y+h+33,(row===1?'G'+(col+1)+'   ':row===2?'A'+(col+1)+'   ':'')+labels[i],22)
    page+=title(x,y+h+62,a.width+' × '+a.height+'    /    '+(a.origin==='procedural'?'SVG FALLBACK':a.origin.toUpperCase()).replace('SVG FALLBACK',a.role==='albedo'?'PROCEDURAL':'SVG FALLBACK'),16,a.origin==='procedural'?'#e6bc81':'#7de7d5')
    const size=row?256:342
    layers.push({input:await sharp(a.path).resize(size,size).png().toBuffer(),left:x+(364-size)/2,top:y+(h-size)/2})
  }
  await mkdir('captures',{recursive:true})
  await sharp(Buffer.from(page+'</svg>')).composite(layers).png().toFile('captures/asset_sheet.png')
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)await sheet(JSON.parse(await readFile('assets/manifest.json','utf8')).art)
