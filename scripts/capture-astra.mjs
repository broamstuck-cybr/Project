import { openSession } from './hub-session.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const alternate = process.argv.includes('--alternate')
const out = process.env.DEST || '.cache/astra-shots' + (alternate ? '/alternate' : '')
mkdirSync(out, { recursive: true })
const { page: p, manifest, close, errors, ready } = await openSession({ manual: true, width: 1280, height: 720 })
const fps = 30
const data = { build: manifest.digest, shots: {}, errors }
try {
  await p.goto(new URL('?manual&atelier&lang=vi', p.url()).href)
  await ready()
  p.on('pageerror', (error) => console.log(error.message))
  console.log(
    await p.evaluate(() => [game.mode, game.actors[game.active].root.name, game.actors[game.active].item.name]),
  )
  await p.evaluate(async () => {
    await __PREPARE_DISTRICTS__()
    window.shaftAudit = { frames: 0, overlaps: [] }
    for (let i = 1; i <= 16; i++) frame(i / 60)
  })
  await p.screenshot({ path: out + '/viewer.jpg', quality: 94 })
  let i = 0
  const run = async (frames, marks = {}) => {
    for (let n = 0; n < frames; n++) {
      const tag = marks[n]
      const s = await p.evaluate(
        ([t, write]) => {
          frame(t)
          const actor = game.actors[game.active]
          const item = actor.item
          if (item.visible) {
            window.shaftAudit.frames++
            item.updateWorldMatrix(true, false)
            const inverse = item.matrixWorld.clone().invert()
            actor.model.traverse((mesh) => {
              if (!mesh.isSkinnedMesh || !['satin', 'cloth'].includes(mesh.material.userData.sanctuarySurface))
                return
              const vs = (mesh.userData.shaftPoints ??= Array.from(
                { length: mesh.geometry.attributes.position.count },
                () => item.position.clone(),
              ))
              const toShaft = inverse.clone().multiply(mesh.matrixWorld)
              vs.forEach((v, i) => mesh.getVertexPosition(i, v).applyMatrix4(toShaft))
              // Project into the shaft's XZ plane and interpolate the hit along Y.
              const idx = mesh.geometry.index.array
              for (let k = 0; k < idx.length; k += 3) {
                const a = vs[idx[k]],
                  b = vs[idx[k + 1]],
                  c = vs[idx[k + 2]]
                const x = b.x * c.z - b.z * c.x,
                  y = c.x * a.z - c.z * a.x,
                  z = a.x * b.z - a.z * b.x
                if ((x >= 0 && y >= 0 && z >= 0) || (x <= 0 && y <= 0 && z <= 0)) {
                  const along = (x * a.y + y * b.y + z * c.y) / (x + y + z)
                  if (along > -0.956 && along < 1.16) {
                    window.shaftAudit.overlaps.push({ t, state: actor.motion.state, mesh: mesh.name, along })
                    break
                  }
                }
              }
            })
          }
          if (!write) return null
          const jpg = document.querySelector('canvas').toDataURL('image/jpeg', 0.96).split(',')[1]
          const a = game.actors[game.active]
          const { gl, triangles, drawCalls, hero, bladeTrail } = __GAME_AUDIT__()
          let faces = 0,
            calls = 0
          a.root.traverseVisible((o) => {
            if (o.isMesh) {
              faces += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3
              calls += Array.isArray(o.material) ? o.geometry.groups.length : 1
            }
          })
          return {
            jpg,
            gl,
            hero,
            triangles,
            drawCalls,
            faces,
            calls,
            bladeTrail,
            phase: game.skillPhase,
            mode: game.mode,
            state: a.motion.state,
            stats: a.support.stats,
            floor: game.player.y,
            speed: game.speed,
          }
        },
        [0.3 + i / fps, !!tag],
      )
      i++
      if (!s) continue
      const { jpg, ...rest } = s,
        buf = Buffer.from(jpg, 'base64')
      if (tag) {
        console.log(
          tag,
          rest.state,
          rest.hero,
          rest.faces,
          rest.drawCalls,
          rest.stats.hits,
          rest.phase.toFixed(2),
          rest.bladeTrail,
        )
        assert.equal(rest.gl, 0)
        data.shots[tag] = rest
        writeFileSync(out + '/' + tag + '.jpg', buf)
      }
    }
  }
  await p.evaluate((side) => {
    game.zoom = side ? 3.75 : 3.35
    game.heroYaw = side ? -0.61 : 0
  }, alternate)
  await run(25, { 17: 'front' })
  await p.evaluate((side) => {
    game.zoom = side ? 0.97 : 0.91
    game.heroYaw = side ? -0.47 : 0
  }, alternate)
  await run(12, { 5: 'face' })
  await p.evaluate(() => {
    game.zoom = 3.45
    game.heroYaw = Math.PI
  })
  await run(20, { 18: 'back' })
  await p.keyboard.press('Escape')
  assert.equal(await p.evaluate(() => game.mode), 'play')
  await p.evaluate(async () => {
    game.dist = 3.26
    game.pitch = 0.093
    game.yaw = 0.32
    await __PREPARE_DISTRICTS__()
  })
  await run(16, { 12: 'rear' })
  await p.keyboard.down('w')
  await run(28, { 18: 'walk' })
  await p.keyboard.down('Shift')
  await run(22, { 10: 'run' })
  await p.keyboard.press('Space')
  await run(29, { 11: 'jump', 28: 'land' })
  await p.keyboard.up('Shift')
  await p.keyboard.up('w')
  await run(12)
  await p.evaluate((side) => {
    game.dist = side ? 3.14 : 2.93
    game.pitch = 0.09
    game.yaw -= side ? 1.17 : 0.35
  }, alternate)
  for (const [skill, k] of ['q', 'x', 'e', 'r'].entries()) {
    if (skill === 1)
      await p.evaluate((side) => {
        game.yaw += side ? 0.38 : 0.87
      }, alternate)
    await p.keyboard.press(k)
    await run(23, { [skill === 0 ? 5 : 6]: 'strike' + (skill + 1), 11: 'recover' + (skill + 1) })
  }
  await p.keyboard.down('s')
  await run(14, { 5: 'pivot' })
  await p.keyboard.up('s')
  await p.evaluate(() => {
    game.travel(0, false)
    game.player.set(0, 0, -12.14)
    game.yaw = 0
    game.dist = 3.36
    game.pitch = 0.12
  })
  await p.keyboard.down('w')
  await run(39, { 24: 'stair' })
  await p.keyboard.up('w')
  await p.evaluate(() => {
    game.yaw = Math.PI
  })
  await p.keyboard.down('w')
  await run(8)
  await p.keyboard.press('Space')
  await run(25, { 10: 'stair-jump' })
  await p.keyboard.up('w')
  await p.evaluate((side) => {
    game.travel(6, false)
    game.sit()
    game.yaw += side ? -2.75 : 1.25
  }, alternate)
  await run(48, { 43: 'sit' })
  for (const [name, shot] of Object.entries(data.shots)) {
    assert.equal(shot.hero, 'Roxie')
    assert.equal(shot.bladeTrail, name.startsWith('strike'), name)
  }
  assert.equal(data.shots['stair-jump'].state, 'Jump')
  assert.ok(data.shots['stair-jump'].floor > 0)
  assert.equal(data.shots.walk.state, 'Walk')
  assert.equal(data.shots.run.state, 'Run')
  data.shaft = await p.evaluate(() => window.shaftAudit)
  assert.deepEqual(errors, [])
  writeFileSync(out + '/poses.json', JSON.stringify(data, null, 2) + '\n')
  assert.ok(data.shaft.frames > 200)
  assert.deepEqual(data.shaft.overlaps, [])
} finally {
  await close()
}
