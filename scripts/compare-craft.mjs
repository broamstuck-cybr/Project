// Private visual measures only. No full ref plate or composite is a deliverable.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { referenceRoot } from './anti-cheat-audit.mjs'
const dir = process.env.SANCTUARY_QA_DIR || 'qa'
const source = JSON.parse(readFileSync(join(dir,'hub-craft.json')))
if (source.status!=='passed') throw Error('Use only a completed in-engine capture set')
const out = '.cache/qa-private/craft-' + source.build.slice(0,12)
mkdirSync(out,{recursive:true})
const comparisons = [
  ['realistic_roxie_full','characters/athy_turnaround.png'],
  ['realistic_roxie_closeup','characters/athy_turnaround.png'],
  ['realistic_gus_full','characters/gus_turnaround.png'],
  ['realistic_hub_gold_angle','hub/00_GOLD_STANDARD_TARGET.png'],
  ['realistic_street_puddles','hub/concepts/06_street_liyue_dusk.png'],
  ['platform_cliffs_and_water','hub/blueprints/04_cafe_pergola_garden.png'],
]
const result = {build:source.build, compared:[], missing:[]}
for (const [name,plate] of comparisons) {
  const ref=join(referenceRoot,plate), render=join(dir,name+'.png')
  if (!existsSync(ref)) { result.missing.push(name); continue }
  const [left,right] = await Promise.all([ref,render].map(path =>
    sharp(path).resize(1280,720,{fit:'contain',background:'#111827'}).png().toBuffer()))
  await sharp({create:{width:2560,height:720,channels:3,background:'#111827'}})
    .composite([{input:left,left:0,top:0},{input:right,left:1280,top:0}])
    .png().toFile(join(out,name+'_compare.png'))
  result.compared.push(name)
}
writeFileSync(join(out,'review.json'),JSON.stringify(result,null,2)+'\n')
console.log(result.compared.length,'private comparisons; missing references:',result.missing.join(', ') || 'none')
