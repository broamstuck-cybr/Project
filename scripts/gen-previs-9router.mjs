// Stage A only. Never uses refs as generation inputs or edits the runtime manifest.
import sharp from 'sharp'
import { createHash, randomUUID } from 'node:crypto'
import { request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { execFile } from 'node:child_process'
import { lstat, mkdir, open, readdir, readFile, realpath, rename, unlink } from 'node:fs/promises'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { promisify } from 'node:util'
import { setTimeout as sleep } from 'node:timers/promises'

const project = fileURLToPath(new URL('../', import.meta.url))
const cooldown = 2500
const limit = 48 * 1024 * 1024
const pngSignature = Buffer.from('89504e470d0a1a0a', 'hex')
const offlineArt = 'Original production concept for The Moonlit Pass, Unreal-quality photoreal materials and deliberately cinematic lighting. Only original character and environment designs. No titles, letters, branding or watermark. '
const cutout = 'Orthographic game texture, physically plausible color and micro-detail, entirely on a true transparent PNG alpha background with a generous transparent margin, no baked drop shadow, no surrounding floor, no checkerboard graphic, no text, watermark or border. '
const tower = 'Original rain-soaked ruined Gothic pass, chiseled stone arches and wet carved slate, warm forged-iron fire braziers against cool moonlight. '
export const targets = [
  { name: '01_establishing_moonpass', prompt: tower + 'Low angle establishing shot. Moonlight rakes chipped arches above the plaza. Embers rise in foreground; puddles sharply mirror fire and stone. Mist separates detailed fortress towers into receding layers.' },
  { name: '02_prop_closeup_stone_brazier', prompt: tower + 'Ground-level macro photograph beside one brazier. Cracked slate, damp moss in mortar, distinct loose gravel and rubble chips. Soot darkens the iron; coals glow under layered flames.' },
  { name: '03_hero_gus_cinematic', prompt: 'Gus 1001, Shadow Swordsman in combat-ready breathing stance, balanced weight and natural hands. Layered micro-scratched black forged steel, restrained gold edges, tattered crimson scarf pulled sideways by wind, luminous cyan eyes and a runic sword. Hero silhouette is readable from helm to boots.' },
  { name: '04_hero_athy_cinematic', prompt: 'Athy 1005, agile Shadow Archer. A distinctly drawn slim athletic silhouette, asymmetrical dark hooded cloak with torn hem, leather bracers with silver trim, violet-cyan arrow quiver and ornate recurve bow. Alert archer stance with one foot leading. No plate armor copied from Gus.' },
  { name: '05_combat_vfx_keyframe', prompt: tower + 'Low third-person action-RPG keyframe of one clear cyan crescent sword arc with crimson residual sparks. The streak has directional taper and illuminates the puddles and slab edges; keep the attacker’s dark armor silhouette rim-lit and readable against haze.' },
  { name: 'banner_tattered', prompt: 'One weathered deep crimson hanging medieval banner, torn, frayed cloth edges and worn dark-gold geometric embroidery. Flat diffuse weave, straight-on view without perspective or poles.' },
  { name: 'brazier_flame_sheet', prompt: 'Equally spaced 2×2 sheet of four distinct realistic orange flame-and-ember stages from the same iron brazier. Four occupied cells, each surrounded on every side by a transparent gutter; no outlines, grill, smoke backdrop or iron vessel.' },
  { name: 'ivy_clump', prompt: 'One hanging clump of irregular layered dark-green ivy and slender stalks, designed for stone ruin walls, readable leaf silhouettes and delicate matte leaf veins. Flat diffuse, no brick behind it.' },
].map(({ name, prompt }, i) => {
  const prop = i >= 5
  return { name, path: (prop ? 'assets/textures/props/' : 'refs/cinema/') + name + '.png', prop,
    size: prop ? '1024x1024' : '1536x1024', prompt: (prop ? cutout : offlineArt) + prompt }
})
const allowedModel = /^(?:[a-z0-9][a-z0-9_.-]*\/)*(?:gemini-)?nano-banana-3$/
export function chooseNanoBanana3(rows, explicit = '') {
  const ids = new Set(rows.map(row => typeof row === 'string' ? row : row?.id)
    .filter(id => typeof id === 'string' && id.trim() === id && allowedModel.test(id)))
  if (explicit) {
    if (!ids.has(explicit)) throw Error('Configured model is not an exact Nano Banana 3 route advertised in the image catalog.')
    return explicit
  }
  if (!ids.size) throw Error('9router image catalog advertises no exact Nano Banana 3 route. No generation attempted.')
  if (ids.size > 1) throw Error('Multiple Nano Banana 3 routes advertised. Select the exact catalog ID with NINE_ROUTER_MODEL.')
  return ids.values().next().value
}
export function loopbackAPI(value = 'http://127.0.0.1:20128') {
  let url
  try { url = new URL(value) } catch { throw Error('Invalid NINE_ROUTER_URL.') }
  if (!['http:', 'https:'].includes(url.protocol) ||
      !['127.0.0.1', '[::1]', 'localhost'].includes(url.hostname) ||
      url.username || url.password || url.search || url.hash ||
      !/^\/(?:v1\/?)?$/.test(url.pathname)) throw Error('Use a loopback-only 9router base URL without credentials, query or nested path.')
  // Never resolve localhost via system DNS or proxy configuration.
  if (url.hostname === 'localhost') url.hostname = '127.0.0.1'
  url.pathname = '/v1/'
  return url
}
async function request(url, { key = '', body, timeout, maxBytes }) {
  const send = url.protocol === 'https:' ? httpsRequest : httpRequest
  const headers = { Accept: 'image/png,application/json' }
  if (key) headers.Authorization = 'Bearer ' + key
  if (body) Object.assign(headers, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) })
  // One-use direct agent; no environment proxy, redirects or URL payload fetches.
  return new Promise((resolve, reject) => {
    const fail = () => reject(Error('9router loopback request failed or timed out.'))
    const req = send(url, { method: body ? 'POST' : 'GET', headers, agent: false,
      signal: AbortSignal.timeout(timeout) }, async res => {
      try {
        const status = res.statusCode, headers = res.headers
        if (status !== 200) {
          res.destroy()
          resolve({ status, headers })
          return
        }
        const chunks = []
        let size = 0
        for await (const chunk of res) {
          size += chunk.length
          if (size > maxBytes) throw Error('Oversized 9router response.')
          chunks.push(chunk)
        }
        resolve({ status, headers, bytes: Buffer.concat(chunks) })
      } catch {
        res.destroy()
        fail()
      }
    })
    req.on('error', fail)
    req.end(body)
  })
}
async function discover(env) {
  const api = loopbackAPI(env.NINE_ROUTER_URL?.trim() || undefined)
  const key = env.NINE_ROUTER_KEY?.trim()
  if (key && /[^\x21-\x7e]/.test(key)) throw Error('Invalid local 9router key format.')
  const catalog = await request(new URL('models/image', api), { key, timeout: 8000, maxBytes: 2 * 1024 * 1024 })
  if (catalog.status !== 200) throw Error('9router image catalog returned HTTP ' + catalog.status + '. No generation attempted.')
  let rows
  try { rows = JSON.parse(catalog.bytes).data } catch { /* Invalid catalogs never permit writes. */ }
  if (!Array.isArray(rows)) throw Error('Invalid 9router image catalog. No generation attempted.')
  return { key, model: chooseNanoBanana3(rows, env.NINE_ROUTER_MODEL?.trim()), url: new URL('images/generations', api) }
}
function imageBytes(response) {
  if (response.bytes.subarray(0, 8).equals(pngSignature)) return response.bytes
  let record
  try {
    const data = JSON.parse(response.bytes).data
    if (Array.isArray(data) && data.length === 1) record = data[0]
  } catch { /* Not an inline image response. */ }
  const prefix = 'data:image/png;base64,'
  const payload = record?.b64_json ?? (typeof record?.url === 'string' && record.url.startsWith(prefix) ? record.url.slice(prefix.length) : undefined)
  if (typeof payload !== 'string' || !payload.length || payload.length % 4 ||
      /[^A-Za-z0-9+/=]/.test(payload) || !/^={0,2}$/.test(payload.slice(payload.indexOf('=') < 0 ? payload.length : payload.indexOf('=')))) {
    throw Error('9router did not return one inline PNG. Remote URLs are not downloaded.')
  }
  return Buffer.from(payload, 'base64')
}

const decoder = bytes => sharp(bytes, { failOn: 'warning', limitInputPixels: 4096 ** 2 })
export async function inspectPNG(bytes, target, { clean = false } = {}) {
  if (bytes.length > limit || !bytes.subarray(0, 8).equals(pngSignature)) throw Error('Expected a bounded PNG.')
  const input = decoder(bytes)
  const { width, height, format, hasAlpha, pages, exif, iptc, xmp, comments } = await input.metadata()
  // Existing approved ImageGen cutouts retain native aspect ratios. The
  // 9router generation route still has to deliver exactly 1024-square.
  const native = !clean && target.prop && (
    (target.name === 'banner_tattered' && width === 1024 && height === 1536) ||
    (target.name === 'ivy_clump' && width === 1199 && height === 1312) ||
    (target.name === 'brazier_flame_sheet' && width === 1254 && height === 1254))
  if (format !== 'png' || pages > 1 || (target.prop ? !native && (width !== 1024 || height !== 1024) :
      width < 960 || height < 540 || width > 4096 || height > 4096)) throw Error('Unexpected PNG dimensions or frame count.')
  if (!clean && (exif || iptc || xmp || comments?.length)) throw Error('Image contains unreviewed metadata.')
  const { data, info } = await input.toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  if (info.channels !== 4) throw Error('PNG did not decode to RGBA.')
  if (target.prop && !hasAlpha) throw Error('Prop has no alpha channel.')
  const sheet = target.name === 'brazier_flame_sheet'
  const cells = sheet ? 2 : 1
  const cellW = width / cells, cellH = height / cells
  let clear = 0, partial = 0
  const visible = Array(cells ** 2).fill(0)
  const low = Array(cells ** 2).fill(255), high = Array(cells ** 2).fill(0)
  for (let y = 0, p = 0; y < height; y++) for (let x = 0; x < width; x++, p += 4) {
    const alpha = data[p + 3]
    const cell = Math.floor(y / cellH) * cells + Math.floor(x / cellW)
    if (alpha <= 8) clear++
    if (alpha !== 255) partial++
    if (alpha > 40) {
      visible[cell]++
      const level = (data[p] * 3 + data[p + 1] * 6 + data[p + 2]) / 10
      low[cell] = Math.min(low[cell], level)
      high[cell] = Math.max(high[cell], level)
    }
    if (target.prop && alpha > 8) {
      const cx = x % cellW, cy = y % cellH
      const h = Math.min(cx, cellW - 1 - cx), v = Math.min(cy, cellH - 1 - cy)
      if (h < 3 || v < 3 || (h < 24 && v < 24)) throw Error('Prop alpha crosses a corner, edge or sprite gutter.')
    }
  }
  if (target.prop ? clear < width * height * .10 : partial !== 0) throw Error('Unusable image transparency.')
  if (visible.some((count, i) => count < cellW * cellH * (target.prop ? .004 : .95) || high[i] - low[i] < 12)) {
    throw Error('Blank, invisible or flat image content.')
  }
  if (clean) return sharp(data, { raw: { width, height, channels: 4 } }).png({ compressionLevel: 9 }).toBuffer()
  return { path: target.path, role: target.prop ? 'prop' : 'concept', width, height,
    transparent: target.prop, colorSpace: 'sRGB', size: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex') }
}

async function existing(path) {
  const info = await lstat(path).catch(e => { if (e.code !== 'ENOENT') throw e })
  if (info?.isSymbolicLink()) throw Error('Refusing a symbolic link in the pre-vis layout.')
  return info
}
async function inside(root, part, type, create = false) {
  const dirs = part.split('/')
  if (dirs.some(p => !p || p === '..' || p === '.' || p.includes('\\'))) throw Error('Invalid pre-vis path.')
  let dest = root
  for (const [i, field] of dirs.entries()) {
    dest = join(dest, field)
    const last = i === dirs.length - 1
    const info = await existing(dest)
    if (!last || type === 'dir') {
      if (!info && create) await mkdir(dest)
      else if (!info) return
      else if (!info.isDirectory()) throw Error('Expected a pre-vis directory.')
    } else if (info && !info.isFile()) throw Error('Expected a regular pre-vis file.')
  }
  if (relative(root, dest).startsWith('..' + sep)) throw Error('Path escapes the pre-vis root.')
  return dest
}
async function atomic(path, bytes) {
  const temp = join(dirname(path), '.previs-' + randomUUID() + '.tmp')
  const file = await open(temp, 'wx', 0o644)
  try {
    try { await file.writeFile(bytes); await file.sync() } finally { await file.close() }
    await rename(temp, path)
  } finally { await unlink(temp).catch(e => { if (e.code !== 'ENOENT') throw e }) }
}
const execute = promisify(execFile)
async function media(command, args) {
  try {
    return (await execute(command, args, { encoding: 'buffer', maxBuffer: 12 * 1024 * 1024, timeout: 30000 })).stdout
  } catch { throw Error(command + ' could not decode a local motion reference. Check the clip and tool installation.') }
}
const mov = ['-protocol_whitelist', 'file,pipe', '-enable_drefs', '0', '-f', 'mov']
export async function motionFrames(root) {
  const dir = await inside(root, 'refs/motion', 'dir')
  if (!dir) return 0
  const files = (await readdir(dir)).filter(name => /\.mp4$/i.test(name)).sort()
  const labels = new Set()
  for (const name of files) {
    const stem = name.slice(0, -4)
    if (!/^[a-zA-Z0-9][a-zA-Z0-9_. -]{0,79}$/.test(stem) || labels.has(stem.toLowerCase())) throw Error('Unsafe or ambiguous motion reference filename.')
    labels.add(stem.toLowerCase())
    const path = await inside(root, 'refs/motion/' + name, 'file')
    const info = await existing(path)
    if (info.size > 100 * 1024 * 1024) throw Error('Motion reference must be a short MP4 under 100 MiB.')
    const timing = await media('ffprobe', ['-v', 'error', ...mov, '-select_streams', 'v:0',
      '-show_entries', 'stream=duration,start_time:format=duration', '-of', 'json', path])
    const { streams, format } = JSON.parse(timing.toString())
    const duration = Number(streams[0]?.duration || format?.duration)
    if (!streams.length || !Number.isFinite(duration) || duration < .5 || duration > 30) throw Error('Motion reference must have video lasting 0.5–30 seconds.')
    const frames = []
    for (let i = 1; i <= 4; i++) {
      const frame = await media('ffmpeg', ['-hide_banner', '-nostdin', '-v', 'error', '-xerror', '-threads', '1',
        '-filter_threads', '1', ...mov, '-i', path, '-ss', (duration * i / 5).toFixed(6), '-map', '0:v:0',
        '-frames:v', '1', '-vf', 'scale=1280:720:force_original_aspect_ratio=decrease', '-threads', '1',
        '-c:v', 'png', '-f', 'image2pipe', 'pipe:1'])
      if (!frame.subarray(0, 8).equals(pngSignature)) throw Error('Missing interior frame in motion reference.')
      // Fully decode and strip metadata from the final offline-only frame.
      frames.push(await decoder(frame).toColourspace('srgb').png().toBuffer())
    }
    for (const [i, bytes] of frames.entries()) {
      const dest = await inside(root, 'refs/motion/frames/' + stem + '_' + (i + 1) + '.png', 'file', true)
      if (!(await existing(dest)) || !bytes.equals(await readFile(dest))) await atomic(dest, bytes)
    }
  }
  return files.length * 4
}
function retryAfter(header) {
  const delay = /^\d+$/.test(header ?? '') ? Number(header) * 1000 : Date.parse(header ?? '') - Date.now()
  return Math.min(86400000, Math.max(cooldown, Number.isFinite(delay) ? delay : 0))
}
async function generateTarget(config, target, next) {
  const body = JSON.stringify({ model: config.model, prompt: target.prompt, n: 1, size: target.size,
    response_format: 'b64_json', output_format: 'png', background: target.prop ? 'transparent' : 'opaque' })
  let rateRetries = 0, imageRetries = 0
  for (;;) {
    if (await existing(next)) {
      const due = Number((await readFile(next, 'utf8')).trim())
      if (!Number.isSafeInteger(due) || due < 0) throw Error('Invalid shared 9router cooldown marker.')
      if (due - Date.now() > 60_000) throw Error('9router cooldown exceeds one minute. Resume after the rate limit.')
      while (due > Date.now()) await sleep(due - Date.now())
    }
    let wait = cooldown, response
    try {
      response = await request(config.url, { key: config.key, body, timeout: 480000, maxBytes: limit })
      if (response.status === 429) wait = retryAfter(response.headers['retry-after'])
    } finally {
      await atomic(next, String(Date.now() + wait))
    }
    if (response.status === 429 && rateRetries++ === 0) continue
    if (response.status !== 200) throw Error('9router image endpoint returned HTTP ' + response.status + '. Stopped without alternate generation.')
    try {
      const png = await inspectPNG(imageBytes(response), target, { clean: true })
      return { png, record: await inspectPNG(png, target) }
    } catch {
      if (imageRetries++ > 0) throw Error(target.name + ': two unusable inline PNG responses; stopped without placeholders.')
    }
  }
}

export async function generatePrevis({ root = project, env = process.env, motionOnly = false, report = console.log } = {}) {
  root = await realpath(root)
  const lockPath = await inside(root, '.cache/9router.lock', 'file', true)
  let lock
  try { lock = await open(lockPath, 'wx', 0o600) }
  catch (e) { if (e.code === 'EEXIST') throw Error('Another job holds the shared .cache/9router.lock.'); throw e }
  try {
    const frames = await motionFrames(root)
    report(frames + ' local offline motion frames.')
    if (motionOnly) return { frames, concepts: [], props: [] }
    const records = [], missing = [], seen = new Set()
    for (const target of targets) {
      const path = await inside(root, target.path, 'file')
      let record
      if (path) {
        const info = await existing(path)
        if (info && info.size <= limit) {
          const bytes = await readFile(path)
          try { record = await inspectPNG(bytes, target) } catch { /* Preserve old bytes until a validated replacement is ready. */ }
        }
      }
      if (!record || seen.has(record.sha256)) { missing.push(target); continue }
      seen.add(record.sha256)
      records.push({ ...record, origin: 'existing' })
      report('Verified and skipped ' + target.path)
    }
    if (missing.length) {
      const config = await discover(env)
      const next = await inside(root, '.cache/9router.next', 'file', true)
      for (const target of missing) {
        const path = await inside(root, target.path, 'file', true)
        const { png, record } = await generateTarget(config, target, next)
        if (seen.has(record.sha256)) throw Error(target.name + ': duplicate output; stopped without writing it.')
        await atomic(path, png)
        seen.add(record.sha256)
        records.push({ ...record, origin: '9router' })
        report('Generated and verified ' + target.path)
      }
    }
    return { frames, concepts: records.filter(r => r.role === 'concept'), props: records.filter(r => r.role === 'prop') }
  } finally {
    try { await lock.close() } finally { await unlink(lockPath) }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2)
  if (args.some(a => a !== '--motion-only')) {
    console.error('Usage: node scripts/gen-previs-9router.mjs [--motion-only]')
    process.exitCode = 1
  } else generatePrevis({ motionOnly: args.includes('--motion-only') }).then(({ concepts, props }) => {
    if (!args.includes('--motion-only')) console.log(concepts.length + ' concepts and ' + props.length + ' props validated. Manifest unchanged; integrate the verified props separately.')
  }).catch(e => {
    // Do not log fetch responses, request headers, env values or source paths.
    console.error(e.code ? 'Pre-vis could not read or write a required project file (' + e.code + ').' :
      e instanceof TypeError || e instanceof SyntaxError ? 'Pre-vis stopped: invalid router response or tool configuration.' : e.message)
    process.exitCode = 1
  })
}
