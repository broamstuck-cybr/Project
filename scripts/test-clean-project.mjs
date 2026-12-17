import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {copyFileSync,existsSync,mkdirSync,mkdtempSync,rmSync,symlinkSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'
mkdirSync('.cache',{recursive:true})
const dir=mkdtempSync('.cache/clean-test-')
const path=name=>resolve(dir,name)
const git=(...args)=>execFileSync('git',args,{cwd:dir})
const run=(...args)=>execFileSync(process.execPath,[path('scripts/clean-project.mjs'),...args])
try{
  for(const f of ['scripts','dist/assets','public','.cache/site/play','.cache/hub-bake/public/lighting','private'])mkdirSync(path(f),{recursive:true})
  git('init','-q')
  copyFileSync('scripts/clean-project.mjs',path('scripts/clean-project.mjs'))
  copyFileSync('package.json',path('package.json'))
  writeFileSync(path('.gitignore'),'/dist/\n/.cache/\n')
  const keep=['private/world-12345678.js','dist/assets/source.blend','dist/assets/kept-a1b2c3d4.js',
    '.cache/site/play/changed.bin','.cache/hub-bake/public/lighting/direct.bin','public/logo.png']
  const generated=['dist/assets/world-12345678.js','dist/logo.png','.cache/site/play/exact.bin']
  for(const f of [...keep,...generated])writeFileSync(path(f),'sample')
  const hash=createHash('sha256').update('sample').digest('hex')
  writeFileSync(path('.cache/site/files.json'),JSON.stringify({'play/exact.bin':hash,'play/changed.bin':'other'}))
  git('add','-f','dist/assets/kept-a1b2c3d4.js')
  symlinkSync(path('private'),path('.cache/hub-build'),'dir')
  symlinkSync(path('private/world-12345678.js'),path('dist/assets/link-12345678.js'))
  run()
  for(const f of generated)assert(existsSync(path(f)))
  run('--apply')
  run('--apply')
  for(const f of keep)assert(existsSync(path(f)),f)
  assert(existsSync(path('dist/assets/link-12345678.js')))
  for(const f of generated)assert(!existsSync(path(f)),f)
  console.log('Cleanup preview, repeat run, tracked file, changed file, source and links passed')
}finally{rmSync(dir,{recursive:true,force:true})}
