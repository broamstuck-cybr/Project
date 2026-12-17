import { hubManifest } from './hub-manifest.mjs'
// Prepare a public Pages preview from an explicit file list. Publishing is a separate git action.
import { copyFileSync, rmSync, mkdirSync, readFileSync, writeFileSync, existsSync, mkdtempSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
const built = '.cache/hub-build'
const finalPath = '.cache/site'
const hashes = {}
const manifest = hubManifest()
const optional = Object.keys(manifest.files).filter(path => path.startsWith('models/') && path !== 'models/catalog.json')
if (optional.length && process.env.SANCTUARY_PUBLIC_MODELS !== '1')
  throw Error('Private model slots present. Rebuild without them or approve reviewed public models.')
mkdirSync('.cache', {recursive:true})
const out = mkdtempSync('.cache/site-next-')
function stage(source, key) {
  const target = join(out, key)
  mkdirSync(join(target, '..'), { recursive: true })
  copyFileSync(source, target)
  hashes[key] = createHash('sha256').update(readFileSync(target)).digest('hex')
}
stage(join(built, 'hub.html'), 'play/index.html')
for (const key of Object.keys(manifest.files).filter(path => path !== 'hub.html'))
  stage(join(built, key), 'play/' + key)
const licenses = ['three/LICENSE', 'postprocessing/LICENSE.md', '@dimforge/rapier3d-compat/LICENSE', '@pixiv/three-vrm/LICENSE']
  .map(
    (id) =>
      id +
      '\n\n' +
      readFileSync(
        new URL(
          '../' + id.slice(id.lastIndexOf('/') + 1),
          import.meta.resolve(id.slice(0, id.lastIndexOf('/'))),
        ),
        'utf8',
      ).trimEnd(),
  )
  .concat('Monastery Stone Floor · https://polyhaven.com/a/monastery_stone_floor\nWeathered Planks · https://polyhaven.com/a/weathered_planks\nMossy Rock · Rob Tuytel (Poly Haven) · CC0-1.0\nhttps://polyhaven.com/a/mossy_rock\nhttps://polyhaven.com/license')
  .join('\n\n')
writeFileSync(out + '/play/NOTICE.txt', licenses + '\n')
hashes['play/NOTICE.txt'] = createHash('sha256')
  .update(licenses + '\n')
  .digest('hex')
if (!process.argv.includes('--game-only')) {
  const film = 'media/sanctuary-hub/Sanctuary-Intro-20s.mp4'
  stage(film, 'Sanctuary-Intro-20s.mp4')
  stage('media/sanctuary-hub/player.html', 'index.html')
  stage('media/sanctuary-hub/Twilight.jpg', 'Twilight.jpg')
}
writeFileSync(out + '/files.json', JSON.stringify(hashes, null, 2) + '\n')
// Expose only the complete checked package. An earlier movie or optional mesh
// cannot survive in the new staging directory by accident.
const prior = out + '-previous'
const had = existsSync(finalPath)
if (had) renameSync(finalPath,prior)
try { renameSync(out,finalPath) }
catch (error) {
  if (had) renameSync(prior,finalPath)
  throw error
}
if (had) rmSync(prior,{recursive:true,force:true})
console.log('Staged', Object.keys(hashes).length, 'files for Pages')
