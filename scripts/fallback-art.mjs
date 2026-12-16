// Original SVGs are rasterized only when a validated production image is unavailable.
import sharp from 'sharp'
import { optimize } from './ui-pack.mjs'
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const mirror=s=>s+'<g transform="translate(512 0) scale(-1 1)">'+s+'</g>'
const path=(d,fill='none',stroke='none',w=1)=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`
const gradient=(id,...colors)=>`<linearGradient id="${id}" x1="0" y1="0" x2=".85" y2=".65">${colors.map((color,i)=>`<stop offset="${i/(colors.length-1)}" stop-color="${color}"/>`).join('')}</linearGradient>`
const metal='url(#metal)',trim='url(#trim)',silk='url(#silk)',ink='#070a19',flame='url(#flame)'
const shine=(s,opacity=1)=>`<g opacity="${opacity}"><g filter="url(#glow)">${s}</g>${s}</g>`
function portrait(archer){
  const light=archer?'#cb99ff':'#57e4ff'
  const half=mirror(
    path('M256 311L184 292L98 335L22 360L14 481L94 481L135 512H256Z',metal,'#677991',2)+
    path('M55 350L9 326L25 392L7 425L48 415L16 476L168 416L199 333L112 308Z',metal,trim,3)+
    path('M16 342L66 381L180 341L77 396L30 395Z','#1a243d',trim,2)+
    path('M36 413L102 399L63 425L14 458L49 422Z',trim)+
    path('M256 499L195 433L125 399L107 365L145 389L256 431Z',metal,trim,4)+
    path('M118 449L189 465L247 509L178 479Z',trim)+
    path('M150 376L98 293L131 295L107 235L219 323Z',metal,light,2))
  const mask=mirror(
    path('M256 68L143 136L151 261L192 339L256 378Z',ink)+
    path('M256 66L177 91L148 176L156 210L239 242L256 219Z',metal,trim,2)+
    path('M256 87L208 127L186 166L244 217L256 192Z','#16213a')+
    path('M160 157L213 208L243 234L187 213L154 183Z','#343e5a',trim,2)+
    path('M256 241L221 267L181 255L199 329L256 367Z',metal,trim,2)+
    path('M256 247L237 281L256 340Z','#071425')+
    path('M177 234L173 267L157 244L190 309L228 327L210 285Z','#303b54',trim,2)+
    repeat(3,i=>path('M'+(204+11*i)+' '+(282+4*i)+'l6 4 4 22 -6 -6Z',ink))+
    shine(path('M170 211Q189 239 239 247L220 251L184 238Z',light,light,2)+path('M180 219L233 246L206 240Z','#fff')))
  const head=archer?mirror(
    path('M256 22Q137 45 112 132L79 277L102 328L169 352L157 287L145 189Q174 130 256 114Z',silk,'#93cdff',3)+
    path('M252 43L162 96L116 205L84 293L106 164L138 90Z','#44366b')+
    path('M256 109Q175 115 136 194L147 321L161 347L173 336L151 192Q193 132 256 127Z',trim)+
    path('M252 94Q174 116 129 175L112 265L134 204L155 161Z','#ac8cef')+
    shine(path('M165 119L197 93L191 112L173 122L160 147M138 159L126 187L124 171ZM120 216L117 250L108 239Z','none',light,2))+
    path('M135 255L119 299L136 337L148 299Z',metal,trim,3)+path('M135 280L129 298L135 310L140 298Z','#89faff'))
    :mirror(path('M256 43L210 59L184 83L140 53L143 162L181 168L214 109L256 86Z',metal,trim,2)+
      path('M209 175L166 110L116 17L131 157L177 205L158 151Z',metal,'#90e0ff',2)+
      path('M120 28L146 139L185 175L136 149Z',trim)+
      path('M256 61L208 96L214 163L256 222Z',metal,trim,2)+
      path('M256 63L238 136L256 187Z',trim)+
      path('M147 189L92 141L124 231L169 262Z',metal,trim,2)+
      path('M107 163L127 209L151 220Z','#95e7ff'))
  const scarf=path('M138 278L197 321L262 337L348 304L371 280L361 333L394 360L339 389L261 414L142 383L110 349L148 334Z',silk,archer?'#927fda':'#f87071',2)+
    path('M131 335Q231 372 358 309Q311 366 180 369L239 381L373 347L254 406L154 373Z',archer?'#191537':'#600d29')+
    path('M145 309Q227 371 342 323Q231 384 145 309M149 365Q257 404 368 342Q284 412 149 365',archer?'#8d72cb':'#ff5961')
  const jewel=path('M256 388L211 437L256 498L301 437Z',metal,trim,5)+shine(path('M256 403L229 437L256 479L283 437Z',flame,'#bafbff',3))+path('M256 410L251 436L256 465L265 436Z','#edffff')
  return half+mask+head+scarf+jewel+shine(path('M256 113L245 141L256 167L267 141Z',light),.89)
}
function icon(index){
  const blade=path('M0 -190L22 -77L14 64L61 85L71 109L13 92L10 153L0 176L-10 153L-13 92L-71 109L-61 85L-14 64L-22 -77Z',metal,'#b8f7ff',5)+path('M0 -180L9 71L0 90L-7 71Z',flame)
  const arrow=path('M0 -197L61 -87L39 -66L14 -86L11 81L39 125L30 173L0 141L-30 173L-39 125L-11 81L-14 -86L-39 -66L-61 -87Z',flame,'#e8faff',4)+path('M0 -187L11 -109L1 120L-10 -109Z','#171039')
  const group=(tx,s)=>`<g transform="${tx}">${s}</g>`
  const burst=repeat(14,i=>group('rotate('+i*360/14+')',path('M0 -158L5 -175L0 -'+(181+i%4*8)+'L-4 -175Z',i%2?trim:flame)))
  const arc=path('M-174 37C-144 -71 16 -176 186 -146C58 -135 -63 -75 -174 37Z',flame,'#aaf7ff',4)
  const s=[
    repeat(3,i=>group('translate('+(-27+i*24)+' '+(-35+i*84)+') scale(.91)',arc)),
    group('rotate(48)',blade)+repeat(4,i=>group('translate(0 '+i*27+')',path('M-190 76L-78 -12L48 -40L-36 -10Z',i%2?trim:flame)))+path('M-49 -51L-21 -116L46 -145L31 -90L-3 -60Z',metal,'#bcf9ff',4),
    repeat(3,i=>group('rotate('+120*i+')',path('M-16 -22Q-165 -80 -44 -211Q-79 -114 84 -111L159 -70Q-11 -119 -16 -22Z',flame,'#e0ffff',4)))+group('rotate(34) scale(.63)',blade),
    group('translate(0 -32) rotate(180) scale(1.08)',blade)+mirrorLocal(path('M0 169L-136 105L-196 5L-115 76L-130 17L-52 114Z',flame,'#b7f7ff',4)+path('M-164 148L-56 164L-105 183Z',trim)),
    path('M149 54A159 159 0 1 1 -57 -150A143 143 0 1 0 149 54Z',flame)+group('rotate(44) scale(1.09)',arrow),
    path('M-175 13Q-182 -207 50 -171Q-154 -145 -144 29L-111 -3L-153 76L-192 -1Z',flame,'#ffdfff',4)+repeat(3,i=>group('translate('+(-33+i*68)+' '+(61-i*30)+') rotate('+(179-i*38)+') scale(.64)',arrow)),
    repeat(5,i=>group('translate('+(-143+72*i)+' '+(-47+91*(i%2))+') rotate(201) scale('+(i===2?.91:.62)+')',arrow)),
    repeat(2,i=>`<ellipse cx="${-41+i*113}" cy="0" rx="34" ry="${143-i*35}" stroke="url(#flame)" stroke-width="13" fill="none"/>`)+group('rotate(90) scale(.67 1.11)',arrow)+path('M-206 -56L111 -22L-109 -28ZM-215 24L41 20L-133 49Z',trim)
  ]
  return `<g transform="translate(256 256)">${shine(burst+s[index])}</g>`
}
const mirrorLocal=s=>s+'<g transform="scale(-1 1)">'+s+'</g>'
function warning(){
  const rings=[90,102,145,150,191,198,219,225].map((r,i)=>`<circle r="${r}" fill="none" stroke="${i%3?'#ff4725':'#ffc470'}" stroke-width="${i%2?1.2:3}"/>`).join('')
  const radial=repeat(16,i=>`<g transform="rotate(${i*22.5})">${path('M0 -236L8 -215L0 -204L-8 -215Z','#ff9f31')}${path('M0 -186L-13 -171L0 -154L14 -172L-4 -164L-6 -175Z','none','#ff8735',3)}${path('M-21 -145L0 -103L21 -145L0 -127Z','#b30e20','#ffe087',1)}${i%2?'':path('M0 -138L9 -100L0 -55L-9 -100Z','#8f081e','#ff6643',2)}</g>`)
  return `<g transform="translate(256 256)">${shine(rings+radial)}</g>`
}
function rock(){
  let seed=291
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  const n=2048,b=Buffer.alloc(n*n*3)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const row=Math.floor(y/512),u=(x+row*256)%1024,v=y%512
    const d=Math.min(u,1024-u,v,512-v)
    const jitter=1.2*Math.sin(x*.04+y*.1)+1.6*Math.sin(x*.091-y*.049)+rand()*2
    const ring=Math.hypot(u-512,v-256)
    const carving=Math.abs(d-32)<2.5||Math.abs(d-44)<1.9||Math.abs(ring-111)<3||Math.abs(Math.abs(u-512)+Math.abs(v-256)-172)<3
    const moss=d<14+jitter && Math.sin(x*.047+y*.071)+Math.sin(x*.026-y*.039)+rand()>.67
    const k=(y*n+x)*3,speckle=(rand()-.5)*11+3*Math.sin(.04*x+.016*y)*Math.sin(.041*y)
    const value=(d<6+jitter?45:carving?62:79)+speckle
    b[k]=value-(moss?12:4);b[k+1]=value+(moss?9:0);b[k+2]=value+(moss?-19:6)
  }
  return sharp(b,{raw:{width:n,height:n,channels:3}}).png().toBuffer()
}
export async function fallback(target){
  if(!target.alpha)return optimize(await rock(),target)
  const archer=target.path.includes('athy')
  const i=Number(target.path.at(-5))-1+(archer?4:0)
  const content=target.role==='portrait'?portrait(archer):target.role==='skill'?icon(i):warning()
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 512 512"><defs>
  ${gradient('metal','#739cbd','#273351','#0a0c23','#354261','#0d1224')}
  ${gradient('silk',...(archer?['#7870bf','#3c3167','#140f34','#514686']:['#e14558','#970924','#490919','#dc213c']))}
  ${gradient('trim',...(archer?['#98d8ff','#dcd1ff','#596ca4','#e6e2ff']:['#7b4c35','#ffeab2','#bb7740','#ffda85']))}
  ${gradient('flame',...(archer?['#8f4cff','#9a8dff','#cffaff','#26fbff']:['#ff324e','#ce70a2','#a8fdff','#00d0fe']))}
  <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter></defs>${content}</svg>`
  return optimize(await sharp(Buffer.from(svg)).png().toBuffer(),target)
}
