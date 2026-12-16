import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { parseEnv } from 'node:util'

const read=async path=>readFile(path,'utf8').catch(()=>'')
const matches=name=>/^(?:gemini[-_. ]?)?nano[-_. ]?banana[-_. ]?3(?:[-_. ]?preview)?$/i.test(name.split('/').at(-1))
export function chooseModel(models,providers) {
  const ids=models.map(m=>typeof m==='string'?m:m.id).filter(id=>typeof id==='string'&&matches(id))
  const alias=ids.find(id=>!id.includes('/'))
  if(alias)return alias
  const allowed=ids.filter(id=>providers.has(id.split('/')[0]))
  return allowed.length===1?allowed[0]:undefined
}
export async function configuration() {
  const env=parseEnv(await read('.env.local'))
  const get=k=>(process.env[k]??env[k]??'').trim()
  const root=get('NINE_ROUTER_HOME')||join(homedir(),'.9router')
  const service=get('NINE_ROUTER_HOME')?'':await read(join(homedir(),'.config/systemd/user/9router.service'))
  const local=parseEnv(await read(join(root,'.env')))
  const param=k=>get('NINE_ROUTER_'+k)||get('NINEROUTER_'+k)||local['NINE_ROUTER_'+k]||local['NINEROUTER_'+k]
  const port=service.match(/(?:^|\s)(?:-p|--port)[= ]+(\d+)/m)?.[1]||local.PORT||'20128'
  const url=param('URL')||'http://127.0.0.1:'+port
  let api
  try{api=new URL(url)}catch{throw Error('Invalid NINE_ROUTER_URL')}
  if(!['http:','https:'].includes(api.protocol)||api.username||api.password||api.search||api.hash)throw Error('Use a plain 9router base URL without credentials.')
  const loopback=['localhost','127.0.0.1','[::1]'].includes(api.hostname)
  if(!loopback)throw Error('Expected a loopback 9router URL. Refusing to send a local credential off this machine.')
  api.pathname=api.pathname.replace(/\/+$/,'').replace(/\/v1$/,'')+'/v1/'
  let key=param('KEY'),model=param('MODEL')
  const providers=new Set()
  const configuredPort=String(api.port||80)===String(port)
  if(configuredPort&&(!model||!key)){
    // Only the local API key and active provider names. Never read the provider token column.
    let db
    try{
      const {DatabaseSync}=await import('node:sqlite')
      db=new DatabaseSync(join(root,'db/data.sqlite'),{readOnly:true})
      db.exec('PRAGMA query_only=ON; PRAGMA trusted_schema=OFF')
      if(!key){
        const keys=db.prepare('SELECT key FROM apiKeys WHERE isActive=1 LIMIT 2').all()
        if(keys.length===1)key=keys[0].key
      }
      for(const {provider} of db.prepare('SELECT DISTINCT provider FROM providerConnections WHERE isActive=1').all())providers.add(provider)
      if(providers.has('antigravity'))providers.add('ag')
    }catch{/* A file-only or unauthenticated router can still advertise its models. */}
    finally{db?.close()}
  }
  if(!model){
    const r=await fetch(new URL('models/image',api),{headers:key?{Authorization:'Bearer '+key}:{},redirect:'error',signal:AbortSignal.timeout(8000)})
    if(!r.ok)throw Error('9router image catalog unavailable. Check NINE_ROUTER_MODEL and NINE_ROUTER_KEY.')
    const rows=(await r.json()).data??[]
    model=chooseModel(rows,providers)
    if(!model)throw Error('No unambiguous Nano Banana 3 image route for an active provider. Set NINE_ROUTER_MODEL to your configured ID.')
  }
  return {api:new URL('images/generations',api),model,key}
}
