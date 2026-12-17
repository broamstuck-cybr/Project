// "Tideglass" · 20-second original stereo cue, 48 kHz. All voices, room and surf are synthesized here.
import { spawnSync } from 'node:child_process'
import { mkdirSync, renameSync, rmSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
const rate = 48000
const length = rate * 20
const tau = Math.PI * 2,
  sin = Math.sin
const fade = (x) => Math.min(1, Math.max(x, 0))
export function score() {
  const left = new Float32Array(length),
    right = new Float32Array(length)
  const add = (i, v, pan) => {
    left[i] += v * (1 - pan)
    right[i] += v * (1 + pan)
  }
  let seed = 4341
  const noise = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2147483648 - 1
  // Body, stretched piano partials and a very short hammer transient.
  function note(start, pitch, duration, gain, pan, bow = false) {
    const hz = 440 * 2 ** ((pitch - 69) / 12)
    const offset = Math.round(start * rate)
    const end = Math.min(length - offset, Math.round(duration * rate))
    const w = (tau * hz) / rate
    for (let i = 0; i < end; i++) {
      const t = i / rate,
        phase = w * i
      const release = fade((duration - t) / (bow ? 0.91 : 0.34))
      let sample
      if (bow) {
        const v = phase + 0.075 * sin(30.4 * t + pitch) + 0.12 * sin(0.77 * t)
        const envelope = fade(t / 0.94) * release
        sample =
          (0.56 * sin(v) +
            0.33 * sin(0.9981 * v) +
            0.24 * sin(1.0021 * v) +
            0.21 * sin(2 * v) +
            0.09 * sin(3.006 * v) +
            0.04 * sin(5 * v)) *
          envelope
      } else {
        const a = Math.exp(-t * 1.4)
        const b =
          sin(phase) * 0.68 +
          0.32 * sin(phase * 1.0019) +
          0.39 * a * sin(phase * 2.0016) +
          0.16 * a * a * sin(phase * 3.008) +
          0.048 * sin(phase * 5.031) * a ** 3
        sample =
          (b + 0.043 * noise() * Math.exp(-98 * t)) *
          Math.exp(-t * (0.82 + hz * 0.00076)) *
          fade(t / 0.009) *
          release
      }
      add(offset + i, sample * gain, pan)
    }
  }
  // One bar of 6/8 spans 3.5 seconds. The dominant resolves as the last crane settles.
  const bars = [
    [35, 42, 50, 57, 62, 66],
    [31, 38, 47, 54, 57, 62],
    [38, 45, 52, 54, 57, 64],
    [33, 40, 47, 52, 57, 61],
    [31, 38, 47, 50, 57, 62],
    [38, 45, 50, 54, 57, 64],
  ]
  for (const [i, notes] of bars.entries()) {
    const start = i * 3.5
    for (let j = 0; j < 6; j++) {
      note(
        start + j * 0.016,
        notes[j],
        i === 5 ? 2.5 : 4.4,
        (j < 2 ? 0.081 : 0.035) * (i < 2 ? 0.63 : 1),
        j % 2 ? 0.26 : -0.26,
        true,
      )
    }
    const phrase = i === 5 ? [0, 1, 2, 3, 4, 5] : [0, 1, 2, 4, 3, 5, 4, 3, 1, 4, 2, 4]
    phrase.forEach((k, j) => {
      if (i < 2 && (j === 3 || j === 7 || j === 9)) return
      note(
        start + (j * 3.5) / 12 + (j % 2) * 0.014,
        notes[k] + (k > 1 ? 12 : 0),
        3.3,
        (j % 3 === 0 ? 0.113 : 0.082) * (i < 2 ? 0.74 : 1),
        0.22 * sin(k * 2 + 0.4),
      )
    })
  }
  for (const [beat, midi, velocity] of [
    [0.33, 74, 1],
    [1.48, 81, 0.83],
    [2.09, 78, 0.65],
    [3.54, 76, 1],
    [4.7, 74, 0.84],
    [5.87, 71, 0.68],
    [7.02, 78, 1],
    [7.91, 81, 0.7],
    [8.22, 83, 0.7],
    [9.36, 86, 1],
    [10.53, 85, 0.84],
    [11.41, 81, 0.71],
    [12.27, 76, 0.85],
    [13.42, 73, 0.61],
    [14.03, 74, 1.04],
    [15.19, 78, 0.72],
    [15.78, 81, 0.74],
    [16.37, 83, 0.84],
    [17.54, 86, 0.99],
    [18.42, 81, 0.48],
  ]) {
    note(beat, midi, 3.4, 0.164 * velocity, 0.13)
    note(beat + 0.026, midi + 12, 2, 0.036 * velocity, -0.29)
  }
  // Foam, receding wind, then a soft bass impact at both edits.
  let low = 0,
    spray = 0
  for (let i = 0; i < length; i++) {
    const t = i / rate
    low += 0.043 * (noise() - low)
    spray += 0.31 * (noise() - spray)
    let air = 0.013 + 0.011 * sin(t * 2.2)
    for (const mark of [7, 14, 17.5]) {
      const d = t - mark
      air += 0.13 * Math.exp(-Math.abs(d + 0.15) * 4.1)
      if (d >= 0) add(i, 0.21 * sin(tau * (46 * d + 0.82 * (1 - Math.exp(-31 * d)))) * Math.exp(-d * 3.4), 0)
    }
    add(i, air * (low + 0.076 * spray), 0.36 * sin(t * 0.8))
  }
  // Cross-fed damped room with prime-length delay lines.
  for (const [delay, feed] of [
    [2017, 0.43],
    [2671, 0.36],
    [3623, 0.34],
    [6113, 0.29],
    [13451, 0.19],
    [21863, 0.145],
  ]) {
    let l = 0,
      r = 0
    for (let i = delay; i < length; i++) {
      l += 0.28 * (left[i - delay] - l)
      r += 0.28 * (right[i - delay] - r)
      left[i] += feed * r * 0.67
      right[i] += feed * l * 0.66
    }
  }
  const pcm = Buffer.alloc(length * 4)
  let peak = 0
  for (let i = 0; i < length; i++) peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]))
  for (let i = 0; i < length; i++) {
    const gain = (1.43 / peak) * fade(i / rate / 0.38) * fade((length - i) / rate / 1.61)
    pcm.writeInt16LE(Math.round(23100 * Math.tanh(gain * left[i])), i * 4)
    pcm.writeInt16LE(Math.round(23100 * Math.tanh(gain * right[i])), i * 4 + 2)
  }
  return pcm
}
export function addMusic(file) {
  const tmp = file + '.mix.mp4'
  try {
    const process = spawnSync(
      'ffmpeg',
      [
        '-loglevel',
        'error',
        '-y',
        '-i',
        file,
        '-f',
        's16le',
        '-ar',
        '48000',
        '-ac',
        '2',
        '-i',
        'pipe:0',
        '-map',
        '0:v:0',
        '-map',
        '1:a:0',
        '-c:v',
        'copy',
        '-c:a',
        'aac',
        '-b:a',
        '192k',
        '-movflags',
        '+faststart',
        '-t',
        '20',
        tmp,
      ],
      { input: score() },
    )
    if (process.status !== 0) throw new Error(process.stderr.toString())
    renameSync(tmp, file)
  } finally {
    rmSync(tmp, { force: true })
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv[2]) addMusic(process.argv[2])
  else {
    mkdirSync('.cache', { recursive: true })
    const test = spawnSync(
      'ffmpeg',
      [
        '-loglevel',
        'error',
        '-y',
        '-f',
        's16le',
        '-ar',
        '48000',
        '-ac',
        '2',
        '-i',
        'pipe:0',
        '.cache/Tideglass.wav',
      ],
      { input: score() },
    )
    if (test.status !== 0) throw new Error(test.stderr.toString())
  }
}
