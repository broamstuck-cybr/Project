// Dry run by default. No dependency install, network request, or git reset.
// Remove only generated files from this checkout, even when launched from elsewhere.
import { createHash } from 'node:crypto'
import { execFileSync,spawnSync } from 'node:child_process'
import { existsSync,lstatSync,readFileSync,readdirSync,realpathSync,rmdirSync,statfsSync,unlinkSync } from 'node:fs'
import { dirname,join,relative,resolve,sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root=realpathSync(resolve(dirname(fileURLToPath(import.meta.url)),'..'))
const apply=process.argv.includes('--apply')
if(process.argv.slice(2).some(x=>x!=='--apply'))throw Error('Use --apply to remove generated files')
process.chdir(root)
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trimEnd()
if(realpathSync(git('rev-parse','--show-toplevel'))!==root||
  JSON.parse(readFileSync('package.json')).name!=='broamstuck-project')throw Error('Expected Project checkout')
const tracked=new Set(git('ls-files','--cached','--others','--exclude-standard','-z').split('\0'))
const disk=lstatSync(root).dev
const gb=n=>(n/1e9).toFixed(2)+' GB'
const usage=()=>{
  const {blocks,bfree,bsize}=statfsSync(root)
  return gb((blocks-bfree)*bsize)+' / '+gb(blocks*bsize)
}
console.log(root,'\nDisk',usage(),apply?'\nRemoving build products':'\nPreview only')
const digest=p=>createHash('sha256').update(readFileSync(p)).digest('hex')
const regular=p=>{
  if(!existsSync(p)||realpathSync(p)!==resolve(p))return false
  return lstatSync(p).isFile()
}
const source=p=>'public/'+p
const site='.cache/site'
const index=site+'/files.json'
let hashes={}
if(regular(index))try{hashes=JSON.parse(readFileSync(index,'utf8'))??{}}catch{/* keep unrecognized output */}
const duplicate=(p,key)=>regular(source(key))&&digest(p)===digest(source(key))
const known=(path,key)=>{
  if(path.startsWith(site+'/')){
    if(key==='files.json')return false
    return Object.hasOwn(hashes,key)&&hashes[key]===digest(path)
  }
  if(path.startsWith('.cache/hub-bake/')){
    if(key==='.cache/pass.bin'||key==='bake')return true
    return /^public\/lighting\/(meta\.json|(rooms|probes|direct|indirect)\.bin)$/.test(key)&&
      duplicate(path,key.replace('public/lighting/','lighting/hub/'))
  }
  if(path.startsWith('node_modules/.vite/'))return /^deps(?:_temp_[a-z0-9]+)?\/(?:[\w.@-]+\.(?:js|js.map)|package.json|_metadata.json)$/i.test(key)
  return /^assets\/[\w.-]+-[\w-]{8}\.(js|css|wasm|glb|webp|hdr|png|vrm)$/.test(key)||
    (/^(hub|index|materials|pass)\.html$/.test(key)&&readFileSync(path,'utf8').includes('type="module"'))||
    duplicate(path,key)
}
let total=0
function visit(folder,dir=folder){
  if(!existsSync(dir)||realpathSync(dir)!==resolve(dir)||!lstatSync(dir).isDirectory()||lstatSync(dir).dev!==disk)return
  for(const entry of readdirSync(dir,{withFileTypes:true})){
    const path=join(dir,entry.name).split(sep).join('/')
    if(entry.isDirectory()){visit(folder,path);continue}
    if(!entry.isFile()||tracked.has(path)||!regular(path))continue
    const key=relative(folder,path).split(sep).join('/')
    if(!known(path,key))continue
    const stat=lstatSync(path)
    if(stat.dev!==disk)continue
    if(stat.nlink===1)total+=stat.blocks*512
    if(apply)unlinkSync(path)
  }
  if(apply&&dir===site&&regular(index)&&!tracked.has(index)&&readdirSync(site).length===1&&Object.keys(hashes).length)unlinkSync(index)
  if(apply&&readdirSync(dir).length===0)rmdirSync(dir)
}
for(const folder of ['dist','.cache/hub-build','.cache/hub-bake',site,'node_modules/.vite']){
  if(spawnSync('git',['check-ignore','--no-index','-q','--',folder+'/']).status!==0)continue
  const before=total
  visit(folder)
  if(total>before)console.log(folder,gb(total-before))
}
console.log(apply?'Removed':'Reclaimable',gb(total),'· Disk',usage())
