// Prepare a public Pages preview from an explicit file list. Publishing is a separate git action.
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
const built = '.cache/hub-build'
const out = '.cache/site'
const hashes = {}
function stage(source, key) {
  const target = join(out, key)
  mkdirSync(join(target, '..'), { recursive: true })
  copyFileSync(source, target)
  hashes[key] = createHash('sha256').update(readFileSync(target)).digest('hex')
}
stage(join(built, 'hub.html'), 'play/index.html')
for (const file of readdirSync(join(built, 'assets'))) {
  if (!/^(hub|Roxie|Gus|coastal)-[A-Za-z0-9_-]+\.(js|css|glb)$/.test(file))
    throw Error('Review unexpected output ' + file)
  stage(join(built, 'assets', file), 'play/assets/' + file)
}
for (const name of ['indirect', 'direct', 'probes']) {
  const id = 'lighting/hub/' + name + '.bin'
  stage(join(built, id), 'play/' + id)
}
if (!process.argv.includes('--game-only')) {
  const film = 'media/sanctuary-hub/Sanctuary-Intro-20s.mp4'
  stage(film, 'Sanctuary-Intro-20s.mp4')
  stage('media/sanctuary-hub/player.html', 'index.html')
  stage('media/sanctuary-hub/Twilight.jpg', 'Twilight.jpg')
}
writeFileSync(out + '/files.json', JSON.stringify(hashes, null, 2) + '\n')
console.log('Staged', Object.keys(hashes).length, 'files for Pages')
