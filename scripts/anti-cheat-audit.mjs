import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { spawnSync } from 'node:child_process'
const sha = (b) => createHash('sha256').update(b).digest('hex')
function files(path) {
  return existsSync(path)
    ? readdirSync(path).flatMap((n) => {
        const f = path + '/' + n
        return statSync(f).isDirectory() ? files(f) : [f]
      })
    : []
}
export const referenceRoot = process.env.SANCTUARY_REFERENCE_ROOT || 'refs'
function internalImages(buffer) {
  if (buffer.length < 20 || buffer.readUInt32LE(0) !== 0x46546c67) return []
  const jsonSize = buffer.readUInt32LE(12)
  const start = 20 + jsonSize + 8
  if (start > buffer.length) throw Error('Invalid packaged model')
  const j = JSON.parse(buffer.subarray(20,20+jsonSize).toString('utf8'))
  return (j.images ?? []).flatMap(img => {
    const view = j.bufferViews?.[img.bufferView]
    if (!view || view.buffer !== 0) return []
    const a=start+(view.byteOffset ?? 0), b=a+view.byteLength
    if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || a < start || b > buffer.length || b < a)
      throw Error('Invalid packaged image range')
    return [buffer.subarray(a,b)]
  })
}
export function sourceAudit() {
  const findings = []
  const targets = files(referenceRoot).filter((f) => /\.(png|jpe?g|webp|mp4|webm)$/i.test(f))
  if (!targets.length) findings.push('Missing reference set')
  const hashes = new Set(targets.map((f) => sha(readFileSync(f))))
  for (const file of ['src', 'public', 'dist', '.cache/hub-build'].flatMap(files).concat('hub.html')) {
    const buffer = readFileSync(file)
    if (hashes.has(sha(buffer))) findings.push('Duplicate of private source in ' + file)
    if (/\.(glb|vrm)$/i.test(file)) {
      try {
        if (internalImages(buffer).some(pixels=>hashes.has(sha(pixels))))
          findings.push('Embedded private source in ' + file)
      } catch { findings.push('Could not audit model ' + file) }
    }
    if (!/\.(ts|css|html|js|json)$/.test(file)) continue
    const s = buffer.toString()
    for (const term of [/refs[\\/]/i, /\bVideoTexture\b/, /\bBROAMSTUCK\b/, /\bRen\b/]) {
      if (term.test(s)) findings.push(file + ' contains ' + term)
    }
    if (file === 'src/character/hero.ts') {
      if (/(?:color|albedo)[^\n]*multiplyScalar\(\s*(?:[2-9]|1\.[3-9]|[^)]*\?5:4)/.test(s))
        findings.push('Albedo multiplier')
      if (/(?:edge|cloth|plate|armor|leather)\.emissive/.test(s)) findings.push('Decorative emission')
    }
  }
  console.log('Reference hashes checked:', hashes.size)
  return findings
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const r = spawnSync('npm', ['run', 'gate:hub'], { stdio: 'inherit' })
  process.exitCode = r.status ?? 1
}
