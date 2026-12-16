// Record original WebGL frames from the verified production build, in timeline order.
// Offline sampling is decoupled from GPU speed. No reference images or APK art enter this path.
import { mkdir, writeFile, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { preview } from 'vite'
import assert from 'node:assert/strict'

const work='.cache/film',fps=12,frames=24
await mkdir(work,{recursive:true})
await mkdir('captures',{recursive:true})
process.env.PLAYWRIGHT_BROWSERS_PATH??=resolve('.cache/ms-playwright')
process.env.TMPDIR=resolve('.cache/tmp')
await mkdir(process.env.TMPDIR,{recursive:true})
const {chromium}=await import('playwright')
const path=i=>work+'/'+String(i).padStart(3,'0')+'.jpg'
async function shoot(){
  const app=await preview({preview:{host:'127.0.0.1',port:0},logLevel:'error'})
  let browser
  try{
    browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
    const page=await browser.newPage({viewport:{width:960,height:540}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    page.on('request',r=>{if(r.url().includes('/refs/'))errors.push(r.url())})
    await page.goto('http://127.0.0.1:'+app.httpServer.address().port+'/?review')
    await page.waitForFunction(()=>window.__SCENE_READY__,null,{timeout:150000})
    for(let shot=0;shot<4;shot++)for(let i=0;i<frames;i++){
      const url=await page.evaluate(args=>window.__FILM_FRAME__(...args),[shot,i,frames])
      const audit=await page.evaluate(()=>window.__GAME_AUDIT__())
      assert.deepEqual(errors,[])
      assert(audit.noRefsLoadedAsTextures && !audit.webglErrors && !audit.unusedManifestAssets)
      const bytes=Buffer.from(url.split(',')[1],'base64')
      assert(bytes.length>20000)
      await writeFile(path(shot*frames+i),bytes)
      if(i%6===0 || i===frames-1)console.log('Sequence',shot+1,'frame',i+1,'of',frames)
    }
  }finally{await browser?.close();await app.close()}
}

// A short original score with sustained bowed harmonics, struck bells and a soft pulse.
const duration=12,rate=48000
async function score(){
  const pcm=Buffer.alloc(duration*rate*2)
  const chord=[[38,45,53,64],[34,41,50,60],[36,43,52,62],[33,40,48,59],[38,45,53,64],[38,45,53,64]]
  const tone=(midi,t)=>Math.PI*2*440*2**((midi-69)/12)*t
  for(let i=0;i<rate*duration;i++){
    const t=i/rate
    let sample=0
    for(let j=0;j<chord.length;j++){
      const u=t-j*2
      if(u<0||u>4)continue
      const env=Math.min(1,u*2.8)*Math.exp(-1.6*Math.max(0,u-1.7))
      for(const [k,note] of chord[j].entries()){
        const p=tone(note,u)
        sample+=env*(Math.sin(p)+.54*Math.sin(p*1.003)+.21*Math.sin(p*2.001))/(k+1)
        const v=u-k*.23
        if(v>0){
          const q=tone(note+12,v)
          sample+=.31*(Math.sin(q)+.33*Math.sin(q*2.007)+.1*Math.sin(q*4.99))*Math.exp(-v*2.4)*Math.min(1,v*91)
        }
      }
      sample+=1.4*Math.sin(256*u+11*(1-Math.exp(-42*u)))*Math.exp(-u*6)
    }
    const envelope=Math.min(1,t*4,(duration-t)/2)
    pcm.writeInt16LE(Math.round(24200*Math.tanh(sample*.41)*envelope),i*2)
  }
  await writeFile(work+'/score.raw',pcm)
}

function ffmpeg(args){
  const child=spawnSync('ffmpeg',['-y','-loglevel','error',...args],{stdio:'inherit'})
  if(child.status!==0)throw child.error??Error('Encoding failed')
}
if(!process.argv.includes('--encode-only'))await shoot()
await score()
const title="drawtext=font='DejaVu Serif':text='P R O J E C T':fontsize=60:fontcolor=0xffeed0:x=(w-tw)/2:y=207"
const sub="drawtext=font='DejaVu Sans':text='T H E    M O O N L I T    P A S S':fontsize=15:fontcolor=0xffcf8e:x=(w-tw)/2:y=302"
const plate='drawbox=x=0:y=0:w=iw:h=ih:color=0x030916@0.49:t=fill,'+title+','+sub
const framing='drawbox=x=0:y=0:w=iw:h=27:color=black:t=fill,drawbox=x=0:y=ih-27:w=iw:h=27:color=black:t=fill'
const filter=[
  '[0:v]fps=24,setsar=1,format=yuv420p,fade=t=in:d=.65,fade=t=out:st=1.55:d=.45[open]',
  '[1:v]fps=24,setsar=1,format=yuv420p,fade=t=in:d=.3,fade=t=out:st=7.58:d=.42[motion]',
  '[2:v]fps=24,setsar=1,format=yuv420p,'+plate+',fade=t=in:d=.32,fade=t=out:st=1.65:d=.35[close]',
  '[open][motion][close]concat=n=3:v=1:a=0,'+framing+'[v]'
].join(';').replaceAll('d=.','d=0.')
const still=name=>['-loop','1','-framerate','24','-t','2','-i',name]
const opening='captures/ground_puddle_closeup.png'
await readFile(opening)
ffmpeg([...still(opening),'-framerate',String(fps),'-i',work+'/%03d.jpg',...still(path(0)),
  '-f','s16le','-ar',String(rate),'-ac','1','-i',work+'/score.raw',
  '-filter_complex',filter.replace('[0:v]','[0:v]scale=960:540,'),
  '-map','[v]','-map','3:a','-t',String(duration),'-c:v','libx264','-crf','16','-preset','fast','-pix_fmt','yuv420p',
  '-c:a','aac','-b:a','128k','-movflags','+faststart','captures/Project-Trailer.mp4'])
ffmpeg(['-i',path(0),'-vf',plate+','+framing,'-frames:v','1','-q:v','2','captures/Project-Key-Art.jpg'])
