// Disposable inputs and an ephemeral loopback mock only. Never phones a configured router.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { mkdtemp, mkdir, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { execFileSync } from 'node:child_process'
import sharp from 'sharp'
import { chooseNanoBanana3, generatePrevis, inspectPNG, loopbackAPI, targets } from './gen-previs-9router.mjs'

assert.equal(loopbackAPI('http://localhost:34567/v1/').href, 'http://127.0.0.1:34567/v1/')
assert.equal(loopbackAPI('http://[::1]:1234').href, 'http://[::1]:1234/v1/')
for (const url of ['https://example.invalid', 'http://127.0.0.1:1234/other', 'http://secret@127.0.0.1/', 'file:///tmp/a'])
  assert.throws(() => loopbackAPI(url), /loopback-only/)
const model = 'studio/gemini-nano-banana-3'
const other = 'ag/gemini-3.1-flash-image'
for (const wrong of [other, 'gemini-3-pro-image', 'nano-banana-3-preview', 'nano-banana-3\n', 'nano-banana-3-evil'])
  assert.throws(() => chooseNanoBanana3([{ id: wrong }]), /no exact/)
assert.throws(() => chooseNanoBanana3([model, 'nano-banana-3']), /Multiple/)
assert.equal(chooseNanoBanana3([model, 'nano-banana-3'], model), model)
assert.throws(() => chooseNanoBanana3([model, other], other), /not an exact/)

const work = await mkdtemp(join(tmpdir(), 'previs-router-test-'))
const file = (...parts) => join(work, ...parts)
const pngFor = (i, target = targets[i]) => {
  const n = target.prop ? 1024 : 960, h = target.prop ? 1024 : 640
  const color = '#' + (0x445522 + i * 0x100205).toString(16)
  const plate = (x, y, w, h, fill) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + fill + '"/>'
  const shapes = target.prop ? target.name === 'brazier_flame_sheet'
    ? [0,512].flatMap(x => [0,512].flatMap(y => [plate(x+64,y+64,384,384,color),plate(x+182,y+128,128,128,'orange')])).join('')
    : plate(120,180,620,680,color) + plate(180,200,80,200,'blue')
    : plate(0,0,n,h,color) + plate(430,30,220,200,'white')
  return sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="' + n + '" height="' + h + '">' + shapes + '</svg>')).png().toBuffer()
}
const save = async (part, bytes) => { await mkdir(dirname(file(part)), { recursive: true }); await writeFile(file(part), bytes) }
const prop = targets[5]
const opaque = await sharp({ create: { width: 1024, height: 1024, channels: 3, background: '#fe6622' } }).png().toBuffer()
const invisible = await sharp({ create: { width: 1024, height: 1024, channels: 4, background: '#0000' } }).png().toBuffer()
await assert.rejects(inspectPNG(opaque, prop), /no alpha/)
await assert.rejects(inspectPNG(invisible, prop), /invisible/)
const edge = await sharp(await pngFor(5)).composite([{ input: { create: { width: 10, height: 20, channels: 4, background: '#ff0000' } }, left: 490, top: 0 }]).png().toBuffer()
await assert.rejects(inspectPNG(edge, prop), /corner, edge/)
await assert.rejects(inspectPNG(await pngFor(5), targets[6]), /gutter/)
await assert.rejects(inspectPNG(Buffer.from('not a png'), prop), /Expected a bounded PNG/)

let catalog = [other], catalogs = 0, active = 0, max = 0
const calls = [], log = []
const assets = await Promise.all(targets.map((t, i) => pngFor(i)))
const secret = 'fake-test-key-never-production'
let release
const firstWrite = new Promise(resolve => { release = resolve })
let serverError
const server = createServer(async (req, res) => {
  try {
    assert.equal(req.headers.authorization, 'Bearer ' + secret)
    if (req.method === 'GET' && req.url === '/v1/models/image') {
      catalogs++
      return res.end(JSON.stringify({ data: catalog.map(id => ({ id })) }))
    }
    assert.equal(req.method + ' ' + req.url, 'POST /v1/images/generations')
    const call = { start: Date.now() }
    calls.push(call)
    max = Math.max(max, ++active)
    res.on('finish', () => { call.end = Date.now(); active-- })
    const pieces = []
    for await (const item of req) pieces.push(item)
    const input = JSON.parse(Buffer.concat(pieces))
    assert.equal(input.model, model)
    assert.equal(input.n, 1)
    assert(!JSON.stringify(input).includes(secret))
    const index = targets.findIndex(t => t.prompt === input.prompt)
    assert.equal(index, calls.length < 4 ? 0 : 5)
    if (calls.length === 1) {
      release()
      res.writeHead(429, { 'Retry-After': '1' })
      return res.end()
    }
    if (calls.length === 2) return res.end(JSON.stringify({ data: [{ url: 'https://not-used.invalid/image.png' }] }))
    assert.equal(input.background, index === 5 ? 'transparent' : 'opaque')
    if (index === 5) {
      res.setHeader('Content-Type', 'image/png')
      return res.end(assets[index])
    }
    return res.end(JSON.stringify({ data: [{ url: 'data:image/png;base64,' + assets[index].toString('base64') }] }))
  } catch (e) {
    serverError = e
    res.writeHead(500)
    res.end()
  }
})

try {
  await save('assets/manifest.json', '{"sentinel":"unchanged"}')
  for (const [i, target] of targets.entries()) {
    if (i !== 0 && i !== 5) await save(target.path, assets[i])
  }
  await save(targets[5].path, opaque) // Must not be removed before a verified replacement exists.
  await mkdir(file('refs/motion'), { recursive: true })
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error',
    ...['red','green','blue','yellow'].flatMap(color => ['-f','lavfi','-i','color=' + color + ':size=160x90:rate=10:d=0.5']),
    '-filter_complex_threads', '1', '-filter_complex', '[0:v][1:v][2:v][3:v]concat=n=4:v=1:a=0', '-threads', '1',
    '-c:v','libx264','-pix_fmt','yuv420p', file('refs/motion/clock.mp4')])
  const motion = await generatePrevis({ root: work, env: {}, motionOnly: true, report: s => log.push(s) })
  assert.equal(motion.frames, 4)
  const frames = await readdir(file('refs/motion/frames'))
  assert.deepEqual(frames.sort(), [1,2,3,4].map(i => 'clock_' + i + '.png'))
  const colors = await Promise.all(frames.map(async name => {
    const bytes = await sharp(file('refs/motion/frames',name)).removeAlpha().resize(1,1).raw().toBuffer()
    return [...bytes].map(c => c > 90)
  }))
  assert.deepEqual(colors, [[true,false,false],[false,true,false],[false,false,true],[true,true,false]])

  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const env = { NINE_ROUTER_URL: 'http://127.0.0.1:' + server.address().port, NINE_ROUTER_KEY: secret }
  const run = () => generatePrevis({ root: work, env, report: s => log.push(s) })
  await assert.rejects(run(), /no exact Nano Banana 3/)
  assert.equal(calls.length, 0)
  assert.deepEqual(await readFile(file(targets[5].path)), opaque)
  // A linked input or output cannot open paths outside the project.
  const target = file(targets[0].path)
  await symlink(file('assets/manifest.json'), target)
  await assert.rejects(run(), /symbolic link/)
  await rm(target)

  catalog = [model, other]
  const generating = run()
  // Catch failures before the barrier so a broken endpoint cannot hang the tests.
  await Promise.race([firstWrite, generating])
  await assert.rejects(run(), /shared .cache\/9router.lock/)
  const pack = await generating
  assert(!serverError)
  assert.equal(calls.length, 4)
  assert.equal(max, 1)
  const intervals = calls.slice(1).map((call, i) => call.start - calls[i].end)
  assert(intervals.every(ms => ms >= 2450))
  assert.equal(pack.concepts.length, 5)
  assert.equal(pack.props.length, 3)
  assert.equal(pack.props.filter(p => p.origin === '9router').length, 1)
  assert.equal(await readFile(file('assets/manifest.json'), 'utf8'), '{"sentinel":"unchanged"}')
  const offline = await generatePrevis({ root: work, env: { NINE_ROUTER_URL: 'this is not a URL' }, report: s => log.push(s) })
  assert(offline.props.every(p => p.origin === 'existing'))
  assert.equal(catalogs, 2)
  assert.equal(calls.length, 4)
  assert(!log.join('\n').includes(secret))
  console.log('Pre-vis local mock passed:', intervals, 'ms between POSTs, one in flight, four color-verified interior frames, all valid PNGs skipped offline.')
} finally {
  server.close()
  await rm(work, { recursive: true, force: true })
}
