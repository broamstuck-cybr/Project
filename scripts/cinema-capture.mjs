// Captures a built WebGL2 world first. Reference pixels are read only after
// both the browser and preview server are closed, then composed offline.
import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { lstat, mkdir, readFile, readdir, realpath, rename, writeFile } from 'node:fs/promises'
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { checkHero } from './hero-check.mjs'
import { modelImages, embeddedGate } from './embedded-images.mjs'

export const SHOTS = Object.freeze([
  ['01_establishing_moonpass.png', 'cine_establish'],
  ['02_prop_closeup_stone_brazier.png', 'cine_prop'],
  ['03_hero_gus_cinematic.png', 'cine_gus'],
  ['04_hero_athy_cinematic.png', 'cine_athy'],
  ['05_combat_vfx_keyframe.png', 'cine_vfx'],
].map(Object.freeze))
const width = 1280, height = 720
const root = fileURLToPath(new URL('../', import.meta.url))
const videoExtension = /\.(?:mp4|m4v|mov|webm|ogv|mkv|avi|mpeg|mpg|m3u8|mpd|flv|wmv|3gp|gif)(?:$|[/?#])/i
const protectedDirectory = /(?:^|\/)(?:refs|references?|media|cinema_diffs|raw_apk|private|\.cache)(?:\/|$)/i
const protectedName = /(?:^|\/)(?:0[1-5]_(?:establishing_moonpass|prop_closeup_stone_brazier|hero_gus_cinematic|hero_athy_cinematic|combat_vfx_keyframe)|0[1-4]_(?:world_north|world_south|ground_material|hero_360))(?=$|[.\-_/])/i
const blockedMime = /^(?:video\/|application\/(?:dash\+xml|(?:vnd\.apple\.|x-)mpegurl|ogg)(?:$|;)|image\/gif(?:$|;))/i
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const validProbe = /^[a-z][a-z0-9_]{0,59}$/
const inDir = (path, dir) => {
  const r = relative(dir, path)
  return !isAbsolute(r) && r !== '..' && !r.startsWith('..' + sep)
}

export function canonicalPath(value) {
  let previous, decoded = value
  for (let i = 0; i < 5 && previous !== decoded; i++) {
    previous = decoded
    decoded = decodeURIComponent(decoded)
  }
  assert(!/%[a-f0-9]{2}/i.test(decoded), 'Ambiguous path encoding')
  assert(!/[\\\u0000-\u001f\u007f?#]/.test(decoded), 'Unexpected path character')
  assert(!/(?:^|\/)\.{1,2}(?:\/|$)/.test(decoded) && !decoded.includes('//'), 'Noncanonical path')
  return decoded.normalize('NFC')
}

export function blockedPath(path) {
  return protectedDirectory.test(path) || protectedName.test(path) || videoExtension.test(path)
}

// All actual browser loads must come from the exact pre-inspected dist tree.
export function inspectRequest(url, type, origin, files) {
  const u = new URL(url)
  assert.equal(u.origin, origin, 'Browser requested another origin')
  assert(!u.username && !u.password && !u.hash, 'Noncanonical request URL')
  const rawPath = url.match(/^[a-z]+:\/\/[^/?#]+([^?#]*)/i)?.[1] || '/'
  const path = canonicalPath(rawPath)
  assert.equal(path, canonicalPath(u.pathname), 'Noncanonical request path')
  assert(!blockedPath(path), 'Forbidden reference, media or video path: ' + path)
  assert.notEqual(type, 'media', 'Browser requested a media resource')
  assert(path === '/' ? u.search === '?review' : !u.search && files.has(path), 'Unregistered production path: ' + path)
  return path
}

export function inspectResponse({ status, contentType, redirect, path, type }) {
  assert(!redirect && status >= 200 && status < 300, 'Unexpected response status or redirect: ' + path)
  const mime = (contentType ?? '').trim().toLowerCase()
  assert(mime && !blockedMime.test(mime), 'Unexpected/forbidden response MIME: ' + path)
  if (type === 'image') assert(/^image\/(?:png|webp|jpeg|svg\+xml|x-icon|vnd\.microsoft\.icon)(?:$|;)/.test(mime), 'Unexpected image MIME: ' + path)
  if (/\.(?:glb|vrm)$/i.test(path)) assert(/^(?:application\/octet-stream|model\/gltf-binary)(?:$|;)/.test(mime), 'Unexpected rig MIME: ' + path)
  if (/\.hdr$/i.test(path)) assert(/^(?:application\/octet-stream|image\/(?:vnd\.radiance|hdr|x-hdr))(?:$|;)/.test(mime), 'Unexpected HDR MIME: ' + path)
  if (/\.(?:png|webp|jpe?g)$/i.test(path)) assert(/^image\/(?:png|webp|jpeg)(?:$|;)/.test(mime), 'Unexpected raster MIME: ' + path)
  return mime
}

function vector(value, keys) {
  return Array.isArray(value) ? value.length === keys.length && value.every(Number.isFinite) :
    value && keys.every(k => Number.isFinite(value[k]))
}
export function validateAudit(audit, probe, lastFrame = -1) {
  assert(audit && typeof audit === 'object', 'Missing genuine runtime audit')
  for (const flag of ['nativeResolution', 'shadowsEnabled', 'postProcessingEnabled', 'noRefsLoadedAsTextures', 'noVideoTextures'])
    assert.equal(audit[flag], true, flag)
  for (const count of ['unusedManifestAssets', 'webglErrors', 'consoleErrors'])
    assert.equal(audit[count], 0, count)
  assert.deepEqual(audit.forbidden, [], 'Live audit found a forbidden source')
  assert.equal(audit.bounced, 1, 'Indirect light is off')
  assert.equal(audit.probeName, probe, 'Runtime did not select the exact probe')
  assert(Number.isInteger(audit.frame) && audit.frame > lastFrame, 'No new real render frame')
  assert(Number.isFinite(audit.exposureEV), 'Missing live exposure value')
  for (const count of ['drawCalls', 'triangles']) assert(Number.isInteger(audit[count]) && audit[count] > 0, count)
  const c = audit.camera
  assert(c && vector(c.position, ['x', 'y', 'z']) && vector(c.target, ['x', 'y', 'z']) &&
    vector(c.quaternion, ['x', 'y', 'z', 'w']) && Number.isFinite(c.fov) && c.fov > 0 && c.fov < 180, 'Missing real camera metadata')
  const a = audit.textureAudit
  assert(a && ['textures', 'materials', 'shaderUniforms', 'generated', 'verified'].every(key => Number.isInteger(a[key]) && a[key] > 0), 'Missing live texture audit coverage')
  assert.equal(a.unapproved, 0, 'Unapproved runtime textures')
  const d = audit.detail
  assert(d && Number.isInteger(d.authored) && d.authored > 0 && Number.isInteger(d.active) && d.active > 0 && d.active <= d.authored, 'Missing live detail counts')
  return audit
}

async function distFiles(build) {
  const files = new Map(), entries = await readdir(build, { recursive: true, withFileTypes: true })
  for (const f of entries) {
    assert(!f.isSymbolicLink(), 'Symlink in production build: ' + f.name)
    const actual = join(f.parentPath, f.name)
    const path = canonicalPath('/' + relative(build, actual).split(sep).join('/'))
    assert(!blockedPath(path), 'Forbidden reference, media or video in build: ' + path)
    if (f.isFile()) files.set(path, { actual, sha256: sha(await readFile(actual)) })
    else assert(f.isDirectory(), 'Unexpected build entry')
  }
  assert(files.has('/index.html'), 'Build production assets before capturing')
  return files
}

async function pngInfo(bytes, id, isCapture) {
  const options = { failOn: 'warning', limitInputPixels: 70_000_000 }
  const image = sharp(bytes, options)
  const { format, width: w, height: h, pages } = await image.metadata()
  assert(format === 'png' && (!pages || pages === 1), 'Not a single-frame PNG: ' + id)
  if (isCapture) assert(w === width && h === height, 'Unexpected canvas dimensions: ' + id)
  else assert(w >= 256 && h >= 256, 'Reference too small: ' + id)
  const { channels } = await image.stats()
  assert(channels.slice(0, 3).some(c => c.stdev > 5) && channels[3]?.max !== 0, 'Blank image: ' + id)
  // Decoded RGBA hash catches identical pictures re-encoded with different PNG compression/metadata.
  const pix = await image.toColourspace('srgb').ensureAlpha().raw().toBuffer()
  return { sha256: sha(bytes), pixelSha256: sha(Buffer.concat([Buffer.from(w + 'x' + h + ':'), pix])), width: w, height: h }
}

async function collectRefs(dir) {
  const files = []
  for (const [name] of SHOTS) {
    const candidate = join(dir, name)
    const st = await lstat(candidate).catch(() => null)
    assert(st?.isFile() && !st.isSymbolicLink() && st.size <= 64 * 2 ** 20, 'Missing or invalid required offline plate: ' + name)
    assert.equal(dirname(await realpath(candidate)), dir, 'Reference resolves outside its input directory')
    files.push(candidate)
  }
  return files
}

export function assertIndependentPairs(rows) {
  const all = new Set()
  for (const row of rows) for (const image of [row.reference, row.render]) {
    for (const key of ['sha256', 'pixelSha256']) {
      assert.match(image[key], /^[a-f0-9]{64}$/)
      const signature = key + ':' + image[key]
      assert(!all.has(signature), 'Duplicate or reused reference/render pixels: ' + row.probe)
      all.add(signature)
    }
  }
  assert.equal(rows.length, SHOTS.length, 'Incomplete five-shot manifest')
}

async function rejectReferenceCopies(files, refs) {
  const hashes = new Set(refs.map(r => r.info.sha256))
  const embedded = refs.map(r => r.bytes.toString('base64'))
  for (const [path, { actual, sha256 }] of files) {
    const bytes = await readFile(actual)
    assert.equal(sha(bytes), sha256, 'Build changed during capture: ' + path)
    assert(!hashes.has(sha(bytes)), 'Reference copied into build: ' + path)
    if (/\.(?:glb|vrm)$/i.test(path))
      assert(!refs.some(r => bytes.includes(r.bytes)), 'Reference embedded in hero model: ' + path)
    if (/\.(?:js|html|css|map)$/i.test(path))
      assert(!embedded.some(b => bytes.includes(b, 0, 'ascii')), 'Reference inlined into build: ' + path)
  }
}

async function compose(name, left, right) {
  const leftFit = await sharp(left).resize(width, height, { fit: 'contain', background: '#0e1826' }).png().toBuffer()
  const total = width * 2 + 8, label = 66
  const heading = basename(name, '.png').replaceAll('_', ' ').toUpperCase()
  const header = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${total}" height="${label}">
    <g fill="#c7dcf2" font-family="DejaVu Sans" font-size="22">
      <text x="24" y="40">OFFLINE TARGET · ${heading}</text>
      <text x="${width + 32}" y="40">PRODUCTION WEBGL 2 · CANVAS READBACK</text>
    </g>
  </svg>`)
  return sharp({ create: { width: total, height: height + label, channels: 3, background: '#0a1220' } })
    .composite([{ input: header, left: 0, top: 0 }, { input: leftFit, left: 0, top: label },
      { input: right, left: width + 8, top: label }]).png().toBuffer()
}

async function captureBuild(build, expected, probes, native) {
  process.env.PLAYWRIGHT_BROWSERS_PATH ??= resolve(root, '.cache/ms-playwright')
  const { chromium } = await import('playwright')
  const { preview } = await import('vite')
  const app = await preview({ root, build: { outDir: build }, preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' })
  let browser
  try {
    browser = await chromium.launch({ args: native ?
      ['--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan', '--disable-vulkan-surface'] :
      ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, serviceWorkers: 'block' })
    const page = await context.newPage(), origin = 'http://127.0.0.1:' + app.httpServer.address().port
    const trace = { requests: [], responses: [] }, errors = [], loaded = new Set()
    const manifest=JSON.parse(await readFile(join(root,'assets/manifest.json'),'utf8'))
    const embedded=await modelImages(build,manifest),gate=embeddedGate(origin,embedded)
    page.setDefaultTimeout(120000)
    // Route aborts disallowed initial loads. The request/response listeners
    // independently cover actual redirected requests and final response MIME.
    await page.route('**/*', async route => {
      const r = route.request()
      try { if(!gate.check(r.url(),r.resourceType()))inspectRequest(r.url(), r.resourceType(), origin, expected) }
      catch (e) { errors.push(e.message); await route.abort(); return }
      await route.continue()
    })
    page.on('request', r => {
      try {
        if(gate.request(r))return
        const path = inspectRequest(r.url(), r.resourceType(), origin, expected)
        assert(!r.redirectedFrom(), 'Redirected production request: ' + path)
        trace.requests.push({ path, type: r.resourceType(), method: r.method() })
      } catch (e) { errors.push(e.message) }
    })
    page.on('response', r => {
      try {
        if(gate.response(r))return
        const request = r.request(), type = request.resourceType()
        const path = inspectRequest(r.url(), type, origin, expected)
        const header = r.headers()
        const mime = inspectResponse({ status: r.status(), contentType: header['content-type'], redirect: header.location, path, type })
        trace.responses.push({ path, type, status: r.status(), mime }); loaded.add(path)
      } catch (e) { errors.push(e.message) }
    })
    page.on('websocket', () => errors.push('Live stream connection in render route'))
    page.on('requestfailed', r => errors.push('Request failed: ' + r.resourceType()))
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
    page.on('pageerror', e => errors.push(e.message))
    await page.goto(origin + '/?review')
    await page.waitForFunction(() => window.__SCENE_READY__ === true || document.querySelector('output')?.textContent?.includes('Error'))
    assert.deepEqual(errors, [])
    const gpu = await page.evaluate(() => {
      const c = document.querySelector('canvas'), gl = c?.getContext('webgl2')
      if (!gl || gl.isContextLost()) throw Error('Production WebGL2 missing')
      const info = gl.getExtension('WEBGL_debug_renderer_info')
      return { renderer: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unavailable',
        version: gl.getParameter(gl.VERSION) }
    })
    if (native) assert(gpu.renderer !== 'unavailable' && !/swiftshader|llvmpipe|software/i.test(gpu.renderer), 'Native route fell back to software')
    const {heroModels}=manifest
    const frames = []
    let lastFrame = -1
    for (const [index, name] of probes.entries()) {
      if (index === probes.length - 1) {
        // The VFX plate is an ordinary attack in a real encounter. The review
        // bridge may advance the clock only; it cannot set HP, hit count or pose.
        await page.keyboard.press('Enter')
        const approach = await page.evaluate(() => window.__ADVANCE_BATTLE__?.(62, false))
        assert(approach?.result === 'fight' && approach.wave === 1 && approach.active === 0, 'Live combat route did not start as Gus')
        await page.keyboard.press('q')
        await page.evaluate(() => window.__ADVANCE_BATTLE__?.(11, false))
      }
      const snapshot = await page.evaluate(async probe => {
        if (window.__SCENE_READY__ !== true || await window.__SET_CAMERA_PROBE__?.(probe) !== true)
          throw Error('Missing or rejected cinema camera: ' + probe)
        const canvas = document.querySelector('canvas')
        const audit = window.__GAME_AUDIT__?.()
        if (document.querySelector('video, embed, object, iframe')) throw Error('Unexpected media element in production game')
        if (!canvas?.getContext('webgl2') || canvas.width !== 1280 || canvas.height !== 720 ||
            canvas.clientWidth !== 1280 || canvas.clientHeight !== 720 ||
            document.querySelectorAll('canvas').length !== 1 || devicePixelRatio !== 1)
          throw Error('Native WebGL2 canvas readback unavailable')
        return { audit, data: canvas.toDataURL('image/png') }
      }, name)
      const audit = validateAudit(snapshot.audit, name, lastFrame)
      if (name==='cine_gus'||name==='cine_athy')checkHero(audit,heroModels,name.slice(5))
      lastFrame = audit.frame
      if (index === probes.length - 1) {
        const b = audit.battle
        assert(b?.result === 'fight' && b.active === 0 && b.cast === 'crescents' &&
          b.hits >= 2 && b.effects?.includes('arc'), 'The VFX frame must show a real attack and registered hits')
      } else assert.equal(audit.battle, null, 'Non-combat cinema view entered battle')
      assert(snapshot.data.startsWith('data:image/png;base64,'), 'No production readback: ' + name)
      frames.push({ probe: name, audit, bytes: Buffer.from(snapshot.data.slice(22), 'base64') })
      assert.deepEqual(errors, [])
    }
    assert(loaded.has('/') && trace.responses.some(r => r.type === 'script') && trace.responses.some(r => r.type === 'image'), 'Missing real production load evidence')
    assert(trace.requests.length === trace.responses.length, 'Unaccounted production request')
    assert.deepEqual(errors, [])
    trace.embedded=await gate.finish()
    return { frames, gpu, browser: browser.version(), trace, embedded }
  } finally {
    await browser?.close()
    await app.close()
  }
}

function options(argv) {
  const opt = { refs: 'refs/cinema', out: 'captures/cinema_diffs', probes: SHOTS.map(row => row[1]), native: false }
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i]
    if (flag === '--native') opt.native = true
    else if (['--refs', '--out', '--probes'].includes(flag)) {
      const value = argv[++i]
      assert(value && !value.startsWith('--'), 'Missing value: ' + flag)
      if (flag === '--probes') opt.probes = value.split(',')
      else opt[flag.slice(2)] = value
    } else throw Error('Unknown option: ' + flag)
  }
  assert(opt.probes.length === SHOTS.length && new Set(opt.probes).size === SHOTS.length && opt.probes.every(n => validProbe.test(n)), 'Expected five distinct ordered cinema probe names')
  return opt
}

async function main(argv) {
  const opt = options(argv), build = await realpath(resolve(root, 'dist'))
  const refs = await realpath(resolve(root, opt.refs)).catch(() => { throw Error('Missing five offline reference plates in ' + opt.refs) })
  const out = resolve(root, opt.out), captures = resolve(root, 'captures')
  assert(build === resolve(root, 'dist'), 'Symlinked production build not supported')
  assert(!inDir(refs, build) && !inDir(build, refs) && !inDir(refs, resolve(root, 'public')) &&
    !inDir(refs, resolve(root, 'assets')), 'Reference directory must stay outside served build inputs')
  assert(inDir(out, captures) && out !== captures && !inDir(out, refs) && !inDir(refs, out), 'Output must be an isolated directory under captures')
  const refFiles = await collectRefs(refs) // paths/stat only; no reference pixels are read here.
  const files = await distFiles(build)
  const indexHash = files.get('/index.html').sha256
  const proof = await captureBuild(build, files, opt.probes, opt.native)
  // Compare only once the browser and preview server have closed.
  const originals = []
  for (const path of refFiles) {
    const bytes = await readFile(path)
    originals.push({ bytes, info: await pngInfo(bytes, basename(path), false) })
  }
  await rejectReferenceCopies(files, originals)
  for(const item of proof.embedded)assert(!originals.some(r=>r.info.pixelSha256===item.pixelSha256),
    'Offline plate found in a model image')
  const after = await distFiles(build)
  const buildFiles = m => Object.fromEntries([...m].sort(([a], [b]) => a.localeCompare(b)).map(([path, x]) => [path, x.sha256]))
  assert.deepEqual(buildFiles(after), buildFiles(files), 'Production tree changed during capture')
  const id = randomUUID()
  const manifest = { id, createdAt: new Date().toISOString(), viewport: { width, height, dpr: 1 },
    renderMethod: 'WebGL2 production canvas PNG readback in /?review; deterministic camera probes, not an FPS benchmark.',
    referencePolicy: 'Offline composition after closing the browser and preview web server; no reference pixels served.',
    captureMode: opt.native ? 'native-gpu' : 'software-reference-capture', buildIndexSha256: indexHash, buildFiles: buildFiles(files),
    engine: proof.gpu, browser: proof.browser, trace: proof.trace, pairs: [] }
  for (const [i, shot] of proof.frames.entries()) {
    const name = SHOTS[i][0], reference = originals[i]
    const comparison = await compose(name, reference.bytes, shot.bytes)
    shot.comparison = comparison
    manifest.pairs.push({ probe: shot.probe, audit: shot.audit,
      reference: { file: name, ...reference.info }, render: { file: 'renders/' + name, ...await pngInfo(shot.bytes, name, true) },
      comparison: { file: name, sha256: sha(comparison), left: 'reference', right: 'render' } })
  }
  assertIndependentPairs(manifest.pairs)
  await mkdir(out, { recursive: true })
  assert.equal(await realpath(out), out, 'Symlinked capture destination not supported')
  const dir = join(out, id)
  await mkdir(join(dir, 'renders'), { recursive: true })
  for (const [i, shot] of proof.frames.entries()) {
    const row = manifest.pairs[i]
    await writeFile(join(dir, row.render.file), shot.bytes, { flag: 'wx' })
    await writeFile(join(dir, row.comparison.file), shot.comparison, { flag: 'wx' })
  }
  const manifestBytes = JSON.stringify(manifest, null, 2) + '\n'
  await writeFile(join(dir, 'manifest.json'), manifestBytes, { flag: 'wx' })
  const review = { id, manifestSha256: sha(manifestBytes), inspected: [], comparisons: Object.fromEntries(
    manifest.pairs.map(({ comparison: c }) => [c.file, { sha256: c.sha256, scores: [null, null, null, null, null], evidence: '', regressions: null }])
  ) }
  await writeFile(join(dir, 'review.json'), JSON.stringify(review, null, 2) + '\n', { flag: 'wx' })
  const latest = join(out, '.' + id + '.json')
  await writeFile(latest, JSON.stringify({ id, manifest: id + '/manifest.json', sha256: sha(manifestBytes) }) + '\n', { flag: 'wx' })
  await rename(latest, join(out, 'latest.json'))
  console.log('Captured five paired production plates:', join(dir, 'manifest.json'))
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch(error => {
    console.error('Cinema gate blocked:', error.message)
    process.exitCode = 1
  })
}
