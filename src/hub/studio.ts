import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'

// Reserved by the hub. Gallery and planar capture never see the playable plaza mirrors.
const GALLERY = 9
const MIRROR = 10
const VIEW_MASK = 1 << GALLERY
const MIRROR_MASK = 1 << MIRROR
const SHADOW_INTERVAL = 0.1
const reflectionSize = [384, 216] as const

type StudioOptions = {
  anchor: T.Vector3
  facing: number
  subjects: T.Object3D[]
  pedestal: T.Object3D
  backdrop: T.Object3D[]
}
type StudioFrame = {
  time: number
  reflection: boolean
  reducedMotion?: boolean
  shadows?: boolean
}

const lanterns = [
  [-2.9, -4.6, 0.86], [-1.95, -5.18, 0.78], [1.42, -5.32, 1.00],
  [2.65, -4.73, 0.82], [3.95, -3.88, 1.07], [4.96, -1.91, 0.85],
  [5.35, 1.08, 1.03], [3.11, 4.41, 0.83], [0.70, 5.42, 0.91],
  [-2.59, 4.75, 0.85], [-4.31, 2.89, 1.04], [-5.28, 0.87, 0.88],
  [-5.00, -2.15, 1.05], [-4.19, -3.39, 0.88],
] as const

const stoneNoise = /* glsl */ `
float grainHash(vec2 cell) {
  vec3 q = fract(cell.xyx * .1031);
  q += dot(q, q.yzx + 31.32);
  return fract((q.x + q.y) * q.z);
}
float grainNoise(vec2 cell) {
  vec2 k = floor(cell), f = fract(cell);
  f = f*f*(3. - 2.*f);
  return mix(mix(grainHash(k), grainHash(k + vec2(1,0)), f.x),
    mix(grainHash(k + vec2(0,1)), grainHash(k + vec2(1,1)), f.x), f.y);
}`

function terraceStone() {
  const m = new T.MeshStandardMaterial({ color: 0x746f68, roughness: 0.83, metalness: 0.015 })
  m.customProgramCacheKey = () => 'sanctuary-travertine-v1'
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec2 slabPosition;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n slabPosition = position.xy;',
    )
    shader.fragmentShader = 'varying vec2 slabPosition;\n' + stoneNoise + '\n' + shader.fragmentShader.replace(
      '#include <color_fragment>', /* glsl */ `#include <color_fragment>
      vec2 grid = slabPosition * vec2(1.16,1.55);
      grid.x += .5*mod(floor(grid.y), 2.);
      vec2 edge = abs(fract(grid) - vec2(.5));
      float joint = max(edge.x, edge.y) + .012*grainNoise(slabPosition*38.);
      float mortar = smoothstep(.466, .496, joint);
      float pits = grainNoise(slabPosition*vec2(54.,47.));
      float veins = .5+.5*sin(21.*slabPosition.y+3.6*grainNoise(slabPosition*2.8));
      float porous = 1.-smoothstep(.003,.022,length(fwidth(slabPosition)));
      float plate = .82 + .18*grainHash(floor(grid));
      diffuseColor.rgb *= (plate + porous*(pits-.5)*.105 + veins*.062)*(1.-.37*mortar);
      // Dark capillary apron under the original plinth and soft porous variation in roughness.
      diffuseColor.rgb *= .83 + .17*smoothstep(1.02,1.82,length(slabPosition));`,
    ).replace(
      '#include <roughnessmap_fragment>',
      '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + .10*pits - .14*mortar, .61, .94);',
    )
  }
  return m
}

function puddleGeometry() {
  const positions: number[] = [], uv: number[] = []
  // Keep the larger pools below the lantern sightlines, not flush under the plinth.
  const ends = [[-1.46, -1.21, .64, .79, .32], [1.34, -1.05, .48, .69, 1.32], [-.65, .98, .71, .26, 2.5]]
  function vertex(x: number, z: number, u: number, v: number) {
    positions.push(x, -z, 0)
    uv.push(u, v)
  }
  for (const [x = 0, z = 0, w = 1, l = 1, seed = 0] of ends) {
    const edge = (a: number) => {
      const scale = .96 + .10*Math.sin(a*3+seed) + .081*Math.sin(a*7)
      vertex(x + w*Math.cos(a)*scale, z - l*Math.sin(a)*scale, .5 + .5*Math.cos(a), .5 + .5*Math.sin(a))
    }
    for (let i = 0; i < 28; i++) {
      vertex(x, z, .5, .5)
      edge(i * 2*Math.PI/28)
      edge((i+1) * 2*Math.PI/28)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  return g
}

function shallowWater(time: T.Uniform) {
  const shader = {
    name: 'Sanctuary wet stone',
    uniforms: {
      tDiffuse: { value: null }, color: { value: null }, textureMatrix: { value: null },
      elapsed: time,
    },
    vertexShader: /* glsl */ `
      uniform mat4 textureMatrix;
      varying vec4 projected;
      varying vec3 worldPoint;
      varying vec2 shape;
      void main() {
        projected = textureMatrix * vec4(position, 1.);
        worldPoint = (modelMatrix * vec4(position, 1.)).xyz;
        shape = uv * 2. - 1.;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform float elapsed;
      varying vec4 projected;
      varying vec3 worldPoint;
      varying vec2 shape;
      ${stoneNoise}
      void main() {
        float edge = length(shape);
        float outer = 1.-smoothstep(.83, 1., edge);
        float water = 1.-smoothstep(.67,.86,edge);
        vec2 coords = projected.xy / max(projected.w, .0001);
        float detail = grainNoise(worldPoint.xz * 27.);
        vec2 ripple = vec2(sin(worldPoint.z * 21. + elapsed * 1.7), detail-.5) * .0016;
        float viewY = max(0., normalize(cameraPosition-worldPoint).y);
        float fresnel = .02 + .98*pow(1.-viewY, 5.);
        vec3 actual = texture2D(tDiffuse, clamp(coords+ripple, .003, .997)).rgb;
        vec3 wetStone = vec3(.086,.088,.092) * (.86+detail*.29);
        gl_FragColor = vec4(mix(wetStone, clamp(actual, 0., 1.6), water*(.16+.49*fresnel)), outer * .79);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }
  const wet = new Reflector(puddleGeometry(), {
    textureWidth: reflectionSize[0], textureHeight: reflectionSize[1],
    clipBias: 0.0008, multisample: 0, shader,
  })
  wet.name = 'live studio puddles'
  wet.rotation.x = -Math.PI / 2
  wet.position.y = .008
  const material = wet.material as T.ShaderMaterial
  material.uniforms.elapsed = time
  material.transparent = true
  material.depthWrite = false
  return wet
}

// This is a physical gallery panorama, not a plate: a world-space radiance shell
// plus a lower sea plane with depth fog. The primary hub sky remains unchanged.
function blueHour() {
  const skyRadiance = /* glsl */ `
    vec3 twilight(vec3 ray) {
      float altitude = smoothstep(-.095, .31, ray.y);
      vec3 sky = mix(vec3(.093,.134,.197), vec3(.020,.038,.082), altitude);
      float west = pow(max(0., dot(normalize(ray.xz + vec2(.0001,0.)), vec2(-.8,.6))), 3.);
      float afterglow = exp(-abs(ray.y+.02)*17.)*west;
      return sky + vec3(.014,.009,.006)*afterglow;
    }`
  const worldVertex = /* glsl */ `
    varying vec3 worldSurface;
    void main() {
      vec4 p = modelMatrix * vec4(position,1.);
      worldSurface = p.xyz;
      gl_Position = projectionMatrix * viewMatrix * p;
    }`
  const sky = new T.Mesh(new T.SphereGeometry(107, 28, 15), new T.ShaderMaterial({
    vertexShader: worldVertex,
    fragmentShader: /* glsl */ `
      varying vec3 worldSurface;
      ${skyRadiance}
      ${stoneNoise}
      void main() {
        vec3 ray = normalize(worldSurface-cameraPosition);
        vec3 color = twilight(ray);
        // A low-contrast marine cloud layer. No sharp band bisects hair/eyes.
        vec2 p = ray.xz * 4. + ray.y * vec2(1.5,9.0);
        float cloud = grainNoise(p)*.69 + grainNoise(p*2.02)*.31;
        float cloudAmount = smoothstep(.51,.72,cloud) *
          (1.-smoothstep(.16,.34,ray.y)) * smoothstep(-.05,.055,ray.y);
        color = mix(color, vec3(.116,.134,.167), cloudAmount*.18);
        gl_FragColor = vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: T.BackSide, depthWrite: false,
  }))
  sky.name = 'viewer blue-hour radiance'
  sky.renderOrder = 24

  const sea = new T.Mesh(new T.PlaneGeometry(200, 200), new T.ShaderMaterial({
    vertexShader: worldVertex,
    fragmentShader: /* glsl */ `
      varying vec3 worldSurface;
      ${skyRadiance}
      ${stoneNoise}
      void main() {
        vec3 delta = worldSurface-cameraPosition;
        float distanceToEye = length(delta);
        vec3 ray = normalize(delta);
        vec2 p = worldSurface.xz * vec2(.21,.58);
        float detail = grainNoise(p) * .68 + grainNoise(p*2.2) * .32;
        float attenuate = 1. - smoothstep(22.,67.,distanceToEye);
        vec3 bay = vec3(.049,.087,.127) + vec3(.032,.040,.052)*detail*attenuate;
        float haze = smoothstep(19.,81.,distanceToEye);
        gl_FragColor = vec4(mix(bay,twilight(ray),haze),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    depthWrite: false,
  }))
  sea.name = 'viewer sea with aerial attenuation'
  sea.position.y = -20.6
  sea.rotation.x = -Math.PI / 2
  sea.renderOrder = 25
  return { sky, sea }
}

function bokeh(focus: T.Vector3, time: T.Uniform) {
  const g = new T.PlaneGeometry(2, 2)
  const lens = new Float32Array(lanterns.length * 3)
  lanterns.forEach((_, i) => {
    // Stable aperture size, intensity and phase per actual fixture. No scattered screen particles.
    lens[i*3] = [.94, .81, 1.28, 1.06, .73, 1.13, .88][i%7]!
    lens[i*3+1] = [.79, .55, 1., .67, .64][i%5]!
    lens[i*3+2] = i*2.39996
  })
  g.setAttribute('fixtureLens', new T.InstancedBufferAttribute(lens, 3))
  const m = new T.ShaderMaterial({
    vertexShader: /* glsl */ `
      uniform vec3 focusPoint;
      attribute vec3 fixtureLens;
      varying vec2 iris;
      varying vec3 aperture;
      void main() {
        vec4 center = modelViewMatrix * instanceMatrix * vec4(0.,0.,0.,1.);
        float focalDepth = max(.8, -(viewMatrix * vec4(focusPoint,1.)).z);
        float depth = max(.1, -center.z);
        float defocus = clamp(abs(depth - focalDepth) / focalDepth, 0., 5.);
        float radius = (.135 + .77*(1.-exp(-.55*defocus))) * fixtureLens.x;
        iris = position.xy;
        aperture = vec3(defocus,fixtureLens.yz);
        center.xy += position.xy * radius;
        // The pupil glow sits in front of its physical glass and still obeys world depth.
        center.z += .125;
        gl_Position = projectionMatrix * center;
      }`,
    fragmentShader: /* glsl */ `
      uniform float elapsed;
      varying vec2 iris;
      varying vec3 aperture;
      void main() {
        vec2 curve = iris * vec2(1.04,.94);
        float angle = atan(curve.y,curve.x) + aperture.z;
        float r = length(curve) * (1.+.057*cos(angle*6.)+.024*sin(angle*3.));
        float core = exp(-2.5*r*r);
        float softEdge = 1.-smoothstep(.44,.98,r);
        float flicker = .97 + .03*sin(elapsed*1.8+aperture.z);
        float alpha = softEdge * core * flicker * (.87*aperture.y/(1.+.21*aperture.x));
        vec3 amber = mix(vec3(.66,.216,.038),vec3(1.23,.73,.33), core);
        gl_FragColor = vec4(amber, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    uniforms: { focusPoint: { value: focus }, elapsed: time },
    transparent: true, blending: T.AdditiveBlending, depthWrite: false,
  })
  const disk = new T.InstancedMesh(g, m, lanterns.length)
  const xf = new T.Matrix4()
  lanterns.forEach(([x, z, y], i) => disk.setMatrixAt(i, xf.makeTranslation(x, y, z)))
  disk.name = 'depth-focused lantern apertures'
  return disk
}

/**
 * Borrow only the reserved camera layers; no actor material or animation ownership.
 * Pass stable subject roots. Listeners also include a rig inserted under one of those roots later.
 */
export function createViewerStudio(scene: T.Scene, { anchor, facing, subjects, pedestal, backdrop }: StudioOptions) {
  let cameraLease: { camera: T.PerspectiveCamera; original: number } | undefined
  let disposed = false, lastShadow = -Infinity
  const root = new T.Group()
  root.name = 'Sanctuary · tidal terrace'
  root.position.copy(anchor)
  root.rotation.y = facing
  root.visible = false
  root.layers.set(GALLERY)
  scene.add(root)

  const resources = new Set<T.BufferGeometry | T.Material>()
  const place = (mesh: T.Mesh, reflected = false) => {
    mesh.layers.mask = VIEW_MASK | (reflected ? MIRROR_MASK : 0)
    root.add(mesh)
    resources.add(mesh.geometry)
    for (const m of [mesh.material].flat()) resources.add(m)
    return mesh
  }
  const time = new T.Uniform(0), focus = anchor.clone().add(new T.Vector3(0, 1.17, 0))
  const stone = terraceStone()
  const floor = place(new T.Mesh(new T.CircleGeometry(5.99, 96), stone))
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  const horizon = blueHour()
  place(horizon.sky, true)
  place(horizon.sea)
  const darkStone = new T.MeshStandardMaterial({ color: 0x474b4e, roughness: .82, metalness: .035 })
  const lathe = (points: [number, number][], slices = 24) =>
    new T.LatheGeometry(points.map(([r,y]) => new T.Vector2(r,y)), slices)
  place(new T.Mesh(lathe([[5.79,-.56],[5.91,-.51],[5.94,-.46],[5.94,-.16],[6.02,-.13],[6.04,-.053],[6.00,-.024],[5.98,-.004]], 96), darkStone))
  // The balcony is open to the sea; a very low carved railing never intersects the orbit radius.
  const rail = new T.MeshStandardMaterial({ color: 0x65635c, roughness: .77, metalness: .04 })
  place(new T.Mesh(lathe([[5.61,.44],[5.74,.39],[5.87,.43],[5.91,.47],[5.9,.55],[5.87,.57],[5.67,.57],[5.61,.53],[5.61,.44]], 112), rail))
  const balusters = new T.InstancedMesh(lathe([[.115,0],[.125,.028],[.105,.08],[.068,.19],[.073,.28],[.111,.42],[.112,.51]], 8), rail, 35)
  const transform = new T.Matrix4()
  for (let i = 0; i < balusters.count; i++) {
    const a = i * 2*Math.PI / balusters.count
    balusters.setMatrixAt(i, transform.makeTranslation(5.76*Math.sin(a), 0, 5.76*Math.cos(a)))
  }
  place(balusters)

  const bronze = new T.MeshStandardMaterial({ color: 0x68513c, roughness: .51, metalness: .71 })
  const prism = new T.MeshStandardMaterial({
    color: 0xcd9553, emissive: 0xffbd78, emissiveIntensity: .96, roughness: .55,
  })
  const casing = new T.InstancedMesh(
    lathe([[.17,-.79],[.19,-.77],[.16,-.73],[.096,-.65],[.052,-.22],[.102,-.176],[.135,-.158],[.132,-.12],[.103,-.105]], 8), bronze, lanterns.length,
  )
  const hood = new T.InstancedMesh(
    lathe([[.115,.096],[.148,.114],[.147,.133],[.103,.158],[.038,.195],[.037,.235],[0,.256]], 8), bronze, lanterns.length,
  )
  const bulbs = new T.InstancedMesh(lathe([[.087,-.113],[.102,-.091],[.107,.025],[.086,.11]], 8), prism, lanterns.length)
  lanterns.forEach(([x, z, y], i) => {
    // Stretch only the post for the slight height variation, preserving glass profiles.
    transform.makeScale(1, (y - .11)/.68, 1).setPosition(x, y - .11*(1 - (y-.11)/.68), z)
    casing.setMatrixAt(i, transform)
    transform.makeTranslation(x, y, z)
    hood.setMatrixAt(i, transform)
    bulbs.setMatrixAt(i, transform)
  })
  place(casing, true)
  place(hood, true)
  // Gallery sees the lens integration instead of a second sharp rectangle. The
  // low-resolution physical reflection still sees and occludes the same glass.
  place(bulbs, true)
  bulbs.layers.set(MIRROR)
  place(bokeh(focus, time))

  const wet = shallowWater(time)
  wet.layers.set(GALLERY)
  wet.visible = false
  root.add(wet)
  const reflect = wet.onBeforeRender.bind(wet)
  wet.onBeforeRender = (renderer, targetScene, camera, geometry, material, group) => {
    if (cameraLease?.camera !== camera) return
    const mirrorCamera = wet.getReflectionCamera(camera)
    const savedMask = mirrorCamera.layers.mask
    const target = renderer.getRenderTarget(), face = renderer.getActiveCubeFace(), mip = renderer.getActiveMipmapLevel()
    const autoShadow = renderer.shadowMap.autoUpdate, xr = renderer.xr.enabled
    mirrorCamera.layers.mask = MIRROR_MASK
    try {
      reflect(renderer, targetScene, camera, geometry, material, group)
    } finally {
      mirrorCamera.layers.mask = savedMask
      wet.visible = true
      renderer.xr.enabled = xr
      renderer.shadowMap.autoUpdate = autoShadow
      if (renderer.getRenderTarget() !== target || renderer.getActiveCubeFace() !== face || renderer.getActiveMipmapLevel() !== mip) {
        renderer.setRenderTarget(target, face, mip)
      }
    }
  }

  function light(color: number, power: number, x: number, y: number, z: number) {
    const source = new T.DirectionalLight(color, power)
    source.layers.mask = VIEW_MASK | MIRROR_MASK
    source.position.set(x, y, z)
    source.target.position.y = .96
    root.add(source, source.target)
    return source
  }
  const key = light(0xffe7ca, 2.05, -2.6, 4.1, 3.35)
  light(0xb4c8ee, 0.83, 3.25, 2.2, 3.4)
  light(0xe0edfa, 1.68, 1.6, 2.95, -3.12)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  Object.assign(key.shadow.camera, { left: -2.75, right: 2.75, top: 2.6, bottom: -2.6, near: .3, far: 10 })
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.camera.layers.set(GALLERY)
  key.shadow.normalBias = .026
  key.shadow.bias = -.00035
  key.shadow.radius = 1.8

  const release: Array<() => void> = []
  function share(o: T.Object3D, mask: number) {
    // A reflector attached later to a provided backdrop is never made visible to our mirror.
    if ((o as Partial<Reflector>).isReflector) return () => {}
    const changed = mask & ~o.layers.mask
    o.layers.mask |= mask
    const descendants = new Map<T.Object3D, () => void>()
    const attach = (child: T.Object3D) => descendants.set(child, share(child, mask))
    const added = ({ child }: { child: T.Object3D }) => attach(child)
    const removed = ({ child }: { child: T.Object3D }) => {
      descendants.get(child)?.()
      descendants.delete(child)
    }
    o.children.forEach(attach)
    o.addEventListener('childadded', added)
    o.addEventListener('childremoved', removed)
    return () => {
      o.removeEventListener('childadded', added)
      o.removeEventListener('childremoved', removed)
      for (const restore of descendants.values()) restore()
      descendants.clear()
      o.layers.mask &= ~changed
    }
  }
  for (const o of new Set([...subjects, pedestal])) release.push(share(o, VIEW_MASK | MIRROR_MASK))
  for (const o of new Set(backdrop)) if (!subjects.includes(o) && o !== pedestal) release.push(share(o, VIEW_MASK))

  function restoreCamera() {
    if (cameraLease) cameraLease.camera.layers.mask = cameraLease.original
    cameraLease = undefined
  }
  return {
    // Set renderer.shadowMap.needsUpdate if true. No shadow work is requested outside the viewer.
    update(camera: T.PerspectiveCamera, active: boolean, frame: StudioFrame) {
      if (disposed) return false
      if (!active || cameraLease?.camera !== camera) restoreCamera()
      root.visible = active
      wet.visible = active && frame.reflection
      if (!active) { lastShadow = -Infinity; return false }
      cameraLease ??= { camera, original: camera.layers.mask }
      camera.layers.mask = VIEW_MASK
      const t = Number.isFinite(frame.time) ? frame.time : 0
      time.value = frame.reducedMotion ? 0 : t
      key.castShadow = frame.shadows ?? true
      const dirty = key.castShadow && (!Number.isFinite(lastShadow) || t < lastShadow || t - lastShadow >= SHADOW_INTERVAL)
      if (dirty) lastShadow = t
      else if (!key.castShadow) lastShadow = -Infinity
      return dirty
    },
    dispose() {
      if (disposed) return
      disposed = true
      restoreCamera()
      root.removeFromParent()
      for (const restore of release) restore()
      wet.dispose()
      wet.geometry.dispose()
      key.shadow.dispose()
      root.traverse((o) => { if (o instanceof T.InstancedMesh) o.dispose() })
      for (const owned of resources) owned.dispose()
    },
  }
}
