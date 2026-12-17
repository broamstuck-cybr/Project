// Count real completed composer renders, not callbacks, image exports or a displayed FPS label.
// Keep the heavy texture/GL audit on the boundaries, outside the timed region.
export async function measureHub(page, ms = 6000) {
  let timer
  const watchdog = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Error('Foreground render stalled')), ms + 45000)
  })
  const measured = page.evaluate(async (ms) => {
    const canvas = document.querySelector('canvas')
    const gl = canvas.getContext('webgl2')
    if (!gl || gl.isContextLost() || document.hidden) throw Error('Missing foreground WebGL2 context')
    const pixel = new Uint8Array(4)
    const finish = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
    const before = window.__GAME_AUDIT__()
    const first = window.__HUB_FRAME__()
    const intervals = []
    let peak = 0, triangles = 0, missed = 0
    let end = first
    finish()
    const start = performance.now()
    let prev = start
    let blocked = false
    const deadline = performance.now() + ms + 30000
    do {
      await new Promise((resolve) => requestAnimationFrame(resolve))
      const current = window.__HUB_FRAME__()
      const now = performance.now()
      if (current.frames !== end.frames) {
        intervals.push(now - prev)
        missed += Math.max(0, current.frames - end.frames - 1)
        prev = now
      }
      end = current
      peak = Math.max(peak, current.calls)
      triangles = Math.max(triangles, current.triangles)
      blocked ||= document.hidden || gl.isContextLost() || current.manual || current.preset !== 'High' ||
        current.scale !== 1 || devicePixelRatio !== 1 || canvas.width !== 1280 || canvas.height !== 720
      if (now > deadline) throw Error('WebGL2 completed-frame timeout')
    } while (end.frames - first.frames < 9 || performance.now() - start < ms)
    finish()
    const elapsed = performance.now() - start
    const frames = end.frames - first.frames
    const after = window.__GAME_AUDIT__()
    intervals.sort((a, b) => a - b)
    const percentile = q => +intervals[Math.ceil(q * intervals.length) - 1].toFixed(3)
    return {
      device: after.device, width: canvas.width, height: canvas.height, preset: first.preset,
      mirror: after.mirror ? { ...after.mirror, drawn: after.mirror.refreshes - before.mirror.refreshes } : null,
      startMode: before.mode, endMode: after.mode, elapsed, frames, peak, triangles, missed,
      fps: frames * 1000 / elapsed, frameMs: { p50: percentile(0.5), p95: percentile(0.95), p99: percentile(0.99) },
      blocked, gl: before.gl || after.gl,
      noVideoTextures: before.noVideoTextures && after.noVideoTextures,
      noRefsLoadedAsTextures: before.noRefsLoadedAsTextures && after.noRefsLoadedAsTextures,
    }
  }, ms)
  return Promise.race([watchdog, measured]).finally(() => clearTimeout(timer))
}

export function checkTiming(s, ms = 6000) {
  const failures = []
  if (!Number.isFinite(s.elapsed) || s.elapsed < ms || !Number.isSafeInteger(s.frames) ||
      s.frames < 9 || s.frames * 1000 < 45 * s.elapsed) failures.push('Sustained FPS below 45')
  if (!(s.peak > 0 && s.peak < 400) || s.missed !== 0) failures.push('Live draw calls / incomplete sample')
  if (s.blocked || s.preset !== 'High' || s.width !== 1280 || s.height !== 720) failures.push('Invalid live viewport or quality')
  if (s.gl !== 0 || !s.noVideoTextures || !s.noRefsLoadedAsTextures) failures.push('Live WebGL / media')
  return failures
}
