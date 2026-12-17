import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { join } from 'node:path'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { spawn, execFileSync } from 'node:child_process'
import { strict as assert } from 'node:assert'
import sharp from 'sharp'
import { openSession } from './hub-session.mjs'
import { hubManifest } from './hub-manifest.mjs'
import { addMusic } from './sanctuary-score.mjs'
import { checkTiming } from './hub-timing.mjs'

const width = 1920, height = 1080, fps = 24, count = 20 * fps
const stills = new Map([[90, 'Crossing.jpg'], [264, 'Lanterns.jpg'], [467, 'Twilight.jpg']])
const qa = process.env.SANCTUARY_QA_DIR || 'qa'
const out = 'media/sanctuary-hub'
const film = 'Sanctuary-Intro-20s.mp4'
const hash = bytes => createHash('sha256').update(bytes).digest('hex')

export function priorChecks(digest) {
  const load = name => {
    const result = JSON.parse(readFileSync(join(qa, 'hub-' + name + '.json'), 'utf8'))
    assert.equal(result.build, digest, 'Stale ' + name + ' check; rerun gate:hub')
    assert.deepEqual(result.errors, [])
    return result
  }
  const audit = load('audit'), route = load('route'), flow = load('flow')
  assert.equal(load('lighting').status,'passed')
  assert.equal(load('craft').status,'passed')
  assert.equal(Object.keys(audit.captures).length, 16)
  assert.deepEqual(checkTiming(audit.metrics), [])
  assert.equal(Object.keys(route.samples).length, 14)
  for (const [key, sample] of Object.entries(route.samples)) {
    const window = key === 'opening' ? 20000 : ['walking', 'plaza'].includes(key) ? 6000 : 2200
    assert.deepEqual(checkTiming(sample, window), [])
  }
  assert.equal(flow.status, 'passed')
  assert.equal(flow.samples?.reward?.clears, 1)
  assert.deepEqual(flow.samples.defeated.at(-1).at(-1), '2204')
}

function encoder(file) {
  const proc = spawn('ffmpeg', [
    '-nostdin', '-v', 'error', '-xerror', '-y', '-f', 'image2pipe', '-framerate', String(fps),
    '-vcodec', 'mjpeg', '-threads', '2', '-i', 'pipe:0', '-an', '-c:v', 'libx264', '-threads', '3',
    '-preset', 'fast', '-crf', '17', '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709',
    '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
    '-movflags', '+faststart', file,
  ], { stdio: ['pipe', 'ignore', 'inherit'] })
  const done = once(proc, 'close').then(([status]) => status).catch(() => -1)
  let failed
  proc.stdin.on('error', error => { failed = error })
  return {
    write: async buf => {
      if (failed || !proc.stdin.writable) throw failed ?? Error('Video encoder stopped')
      if (!proc.stdin.write(buf)) await Promise.race([
        once(proc.stdin, 'drain'),
        done.then(() => { throw Error('Video encoder stopped during write') }),
      ])
    },
    close: async () => {
      proc.stdin.end()
      if (await done !== 0 || failed) throw failed ?? Error('Video encoding failed')
    },
  }
}

export function decode(file, frames) {
  const result = JSON.parse(execFileSync('ffprobe', [
    '-v', 'error', '-show_entries',
    'stream=codec_type,codec_name,width,height,nb_frames,r_frame_rate,pix_fmt,duration,channels,sample_rate',
    '-of', 'json', file,
  ], { encoding: 'utf8' }))
  const [video, audio] = result.streams
  assert.equal(video.codec_name, 'h264')
  assert.equal(video.pix_fmt, 'yuv420p')
  if (frames) {
    assert.deepEqual([video.width, video.height, Number(video.nb_frames), video.r_frame_rate],
      [width, height, frames, fps + '/1'])
    assert.equal(audio.codec_name, 'aac')
    assert.equal(audio.channels, 2)
    assert.equal(audio.sample_rate, '48000')
    for (const track of [video, audio]) assert(Math.abs(Number(track.duration) - frames / fps) < .02)
  }
  execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-xerror', '-threads', '2', '-i', file,
    '-map', '0:v:0', '-map', '0:a?', '-f', 'null', '-'])
  assert(statSync(file).size < 90 * 1024 * 1024, 'Too large for a repository clip')
  const bytes = readFileSync(file)
  assert(bytes.indexOf('moov') > 0 && bytes.indexOf('moov') < bytes.indexOf('mdat'), 'MP4 fast-start not enabled')
  return { streams: result.streams, bytes: bytes.length, sha256: hash(bytes) }
}

export async function captureHub(video) {
  const build = hubManifest().digest
  priorChecks(build)
  mkdirSync('.cache/qa-private', { recursive: true })
  const temp = mkdtempSync('.cache/qa-private/cinema-')
  const master = join(temp, film)
  const { page, initial, inspect, close, errors, manifest } = await openSession({ width, height, manual: true })
  const proof = {
    build, backend: initial.backend, device: initial.device, width, height, fps,
    source: 'Fixed-step WebGL2 intro. The 24 Hz capture is not a real-time FPS measurement.',
    cuts: [0, 168, 336], stills: {}, highestDrawCalls: 0,
    noRefsLoadedAsTextures: true, noVideoTextures: true, gl: 0,
  }
  let pipe
  try {
    assert.equal(manifest.digest, build)
    assert.deepEqual([initial.width, initial.height, initial.preset, initial.scale], [width, height, 'High', 1])
    await page.evaluate(() => window.__SET_CAMERA_PROBE__('intro'))
    if (video) pipe = encoder(master)
    // Do not seek backwards: hair and ribbons depend on previous pose and velocity.
    for (let i = 0; i < count; i++) {
      const name = stills.get(i)
      const capture = await page.evaluate(({ i, fps, video, still }) => {
        const canvas = document.querySelector('canvas')
        const start = window.__HUB_FRAME__().frames
        window.frame(i / fps)
        const proof = window.__GAME_AUDIT__()
        if (window.__HUB_FRAME__().frames !== start + 1 || proof.mode !== 'probe' || proof.gl ||
            !proof.noVideoTextures || !proof.noRefsLoadedAsTextures || proof.drawCalls >= 400 || proof.drawCalls <= 0)
          throw Error('Invalid in-engine draw at frame ' + i)
        return {
          draws: proof.drawCalls,
          data: video ? canvas.toDataURL('image/jpeg', .99).split(',')[1] : null,
          thumbnail: still ? canvas.toDataURL('image/png').split(',')[1] : null,
        }
      }, { i, fps, video, still: !!name })
      proof.highestDrawCalls = Math.max(proof.highestDrawCalls, capture.draws)
      if (errors.length) throw Error(errors.join('; '))
      if (pipe) await pipe.write(Buffer.from(capture.data, 'base64'))
      if (name) {
        const frame = await sharp(Buffer.from(capture.thumbnail, 'base64'))
          .jpeg({ quality: 96, chromaSubsampling: '4:4:4' }).toBuffer()
        writeFileSync(join(temp, name), frame)
        proof.stills[name] = { frame: i, sha256: hash(frame) }
      }
      if (i % 48 === 0) console.log('WebGL2 frame', i, '/', count)
    }
    await inspect()
  } finally {
    try { await close() } finally { await pipe?.close() }
  }
  if (video) {
    addMusic(master)
    proof.video = decode(master, count)
    proof.score = 'Tideglass · original stereo score'
    console.log('Validated', count, 'frames', proof.video.bytes, 'bytes', proof.video.sha256)
  }
  assert.equal(build, hubManifest().digest, 'Package changed during capture')
  assert.deepEqual(errors, [])
  mkdirSync(out, { recursive: true })
  if (video) copyFileSync(master, join(out, film))
  for (const name of stills.values()) copyFileSync(join(temp, name), join(out, name))
  writeFileSync(join(qa, video ? 'hub-film.json' : 'hub-stills.json'), JSON.stringify(proof, null, 2) + '\n')
}
