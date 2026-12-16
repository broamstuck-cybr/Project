import sharp from 'sharp'
import { createHash } from 'node:crypto'

const alpha = 'One isolated subject, clean true transparent alpha background. No backdrop, floor, drop shadow, text, letters, border, panel, numbers or watermark. Never draw a checkerboard. If the format cannot encode alpha, use perfectly uniform pure chroma green #00ff00 behind the subject, with no green on the subject.'
const bust = 'Dark Shadow Warrior, subtle neon arcane energy. Premium stylized 3D fantasy anime action RPG bust. Tight three-quarter view, frame both shoulders. Precisely layered armor, striking angular silhouette, moonlight rim, intricate brushed metal, luminous eyes in a dark visor.'
const icon = 'Sleek luminous accents on matte obsidian. One original premium anime action RPG ability glyph with a distinct graphic silhouette readable at 48px. Fine metallic facets, graceful tapered motion strokes, luminous highlights, restrained particles. Centered with 10 percent breathing room.'
const skills = {
  gus: ['Three sweeping nested crescent slashes', 'A neon shadow swordsman dashing along a diagonal blade streak with repeated afterimages', 'A spiral whirlwind formed by three orbiting blades', 'A giant vertical moonlit greatsword sending a radial shockwave through stone'],
  athy: ['One long piercing neon shadow arrow crossing a small eclipsed moon', 'An archer flipping backward over a fan of arrows', 'A dense descending volley of phantom arrows from a crescent cloud', 'An intensely focused horizontal moonlit rail shot piercing two light rings'],
}
export const targets = [
  {path:'assets/ui/portrait_gus.png',role:'portrait',size:512,prompt:bust+' Gus 1001, original Shadow Warrior swordsman in matte black gothic armor with subtle gold trim, tattered crimson scarf and glowing cyan-blue eyes.'},
  {path:'assets/ui/portrait_athy.png',role:'portrait',size:512,prompt:bust+' Athy 1005, original Shadow Warrior archer, hooded obsidian-indigo cloak with silver runes, glowing violet-cyan eyes.'},
  ...Object.entries(skills).flatMap(([name,items])=>items.map((what,i)=>({
    path:'assets/ui/skills/'+name+'_s'+(i+1)+'.png',role:'skill',size:256,
    prompt:icon+' '+what+'. '+(name==='gus'?'Blackened steel, pale gold, cyan and a crimson accent.':'Deep indigo with silver, cyan and violet energy.'),
  }))),
  {path:'assets/textures/boss_telegraph.png',role:'telegraph',size:1024,prompt:'Boss 2204. Perfectly circular cursed gothic neon rune circle. Crimson orange and dark gold concentric rings, evenly spaced intricate abstract radial sigils. Empty open center, orthographic overhead, no perspective, no tilt, no cropping, generous padding.'},
  {path:'assets/textures/plaza_carved_albedo.png',role:'albedo',size:2048,prompt:'A seamless tileable flat diffuse albedo texture. Orthographic top down view, edge to edge weathered ancient carved dark slate plaza slabs with sparse delicate moss in narrow cracks. Subtle geometric incisions. Uniform flat midtone pigment only. No baked lighting, shadow, ambient occlusion, shine, highlight, reflections, perspective, text, frame or scene props. Perfectly matching opposite edges.'},
].map(t=>({...t,alpha:t.role!=='albedo',prompt:t.prompt+(t.role==='albedo'?'':' '+alpha)}))
const input = bytes=>sharp(bytes,{failOn:'warning',limitInputPixels:4096**2})
const clamp = x=>Math.min(255,Math.max(0,Math.round(x)))
const pixelInfo = n=>({width:n,height:n,channels:3})

// Remove smooth variations in illumination, retaining chroma and fine surface detail.
// The opposing margins converge to a shared edge with zero slope on the blend weight.
async function flatten(rgb,n){
  const low=await sharp(rgb,{raw:pixelInfo(n)}).blur(n/19).raw().toBuffer()
  const out=Buffer.alloc(rgb.length)
  for(let i=0;i<rgb.length;i+=3){
    const luma=.2126*low[i]+.7152*low[i+1]+.0722*low[i+2]
    for(let c=0;c<3;c++)out[i+c]=clamp(Math.max(18,Math.min(145,78+(rgb[i+c]-luma)*.64)))
  }
  const edge=Math.round(n*.037)
  for(const vertical of [false,true])for(let row=0;row<n;row++)for(let d=0;d<edge;d++){
    const t=d/edge,w=.5*(1-t*t*(3-2*t))
    const a=3*(vertical?d*n+row:row*n+d), b=3*(vertical?(n-1-d)*n+row:row*n+n-1-d)
    for(let k=0;k<3;k++){
      const x=out[a+k],y=out[b+k]
      out[a+k]=clamp(x+(y-x)*w);out[b+k]=clamp(y+(x-y)*w)
    }
  }
  return sharp(out,{raw:pixelInfo(n)})
}
function keyMatte(data,n){
  // Only key images whose actual outer border is the explicit fallback matte.
  let green=0,clear=0
  for(let i=0;i<n;i++)for(const p of [i,n*(n-1)+i,i*n,(i+1)*n-1]){
    const j=p*4
    if(data[j+3]<10)clear++
    if(data[j+1]-Math.max(data[j],data[j+2])>145)green++
  }
  if(clear>n*.15 || green<n*3.55)return
  for(let j=0;j<data.length;j+=4){
    const rb=Math.max(data[j],data[j+2]),excess=data[j+1]-rb
    if(excess<=14)continue
    const a=Math.max(0,1-(excess-14)/194)
    data[j+3]=clamp(data[j+3]*a)
    data[j+1]=Math.min(data[j+1],rb+12)
  }
}
export async function optimize(bytes,target){
  const n=target.size
  const meta=await input(bytes).metadata()
  if(!['png','jpeg','webp'].includes(meta.format)||Math.min(meta.width,meta.height)<n/2)throw Error('Invalid or undersized response for '+target.path)
  if(!target.alpha&&meta.hasAlpha&&(await input(bytes).ensureAlpha().stats()).channels.at(-1).min<255)throw Error('Plaza image must be opaque')
  const res=input(bytes).rotate().toColourspace('srgb').resize(n,n,{fit:target.alpha?'contain':'cover',background:'#00000000'})
  let image
  if(target.alpha){
    const rgba=await res.ensureAlpha().raw().toBuffer()
    keyMatte(rgba,n)
    image=sharp(rgba,{raw:{width:n,height:n,channels:4}})
  }else image=await flatten(await res.removeAlpha().raw().toBuffer(),n)
  return image.png({compressionLevel:9,adaptiveFiltering:true,palette:false}).toBuffer()
}
export async function describe(bytes,target){
  const m=await input(bytes).metadata(),n=target.size
  if(m.format!=='png'||m.width!==n||m.height!==n||m.pages>1)throw Error('Invalid PNG geometry for '+target.path)
  const rgba=await input(bytes).toColourspace('srgb').ensureAlpha().raw().toBuffer()
  let clear=0,solid=0,min=255,max=0,partial=0
  for(let i=0;i<rgba.length;i+=4){
    const a=rgba[i+3]
    if(a<=8)clear++
    if(a!==255)partial++
    if(a>180){
      solid++
      min=Math.min(min,rgba[i],rgba[i+1],rgba[i+2]);max=Math.max(max,rgba[i],rgba[i+1],rgba[i+2])
    }
  }
  if(target.alpha){
    const edge=Math.max(3,Math.floor(n*.026))
    for(let y=0;y<edge;y++)for(let x=0;x<edge;x++){
      for(const u of [x,n-1-x])for(const v of [y,n-1-y])
        if(rgba[4*(v*n+u)+3]>8)throw Error('Opaque corner in '+target.path)
    }
  }
  if(target.alpha&&(!m.hasAlpha||clear<n*n*.02||solid<n*n*.004))throw Error('Missing usable transparency or subject in '+target.path)
  if(!target.alpha&&(partial||max-min<4))throw Error('Transparent or blank albedo in '+target.path)
  return {path:target.path,role:target.role,width:n,height:n,transparent:target.alpha,colorSpace:'sRGB',size:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')}
}
