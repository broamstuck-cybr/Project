import {
  Color, DirectionalLight, FloatType, Mesh, MeshStandardMaterial, OrthographicCamera,
  PlaneGeometry, PMREMGenerator, Scene, WebGLRenderer,
} from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import manifest from '../assets/manifest.json'
import { createPipeline } from './postfx'

import { url, files, materialFor } from './maps'
const unused = new Set(files.map(file=>file.path))
const status = document.querySelector('output')!
// A static QA contact sheet. Draw once under each environment, then release GPU storage.
async function provePack() {
  const count = manifest.pbr.length
  const renderer = new WebGLRenderer({ antialias: false })
  renderer.setSize(count * 288, 288)
  const scene = new Scene()
  scene.background = new Color(0x121416)
  const camera = new OrthographicCamera(-count / 2, count / 2, 0.5, -0.5, 0.1, 10)
  camera.position.z = 2
  const key = new DirectionalLight(0xfff6e6, 1.45)
  key.position.set(-2, 2, 1.6)
  scene.add(key)
  const { composer, ready } = createPipeline(renderer, scene, camera)
  const pmrem = new PMREMGenerator(renderer)
  pmrem.compileEquirectangularShader()
  const hdr = new HDRLoader().setDataType(FloatType)
  const tile = new PlaneGeometry(0.97, 0.97)
  const materials: MeshStandardMaterial[] = []
  const drawn = new Set<string>()
  try {
    for (const [index, set] of manifest.pbr.entries()) {
      const label = document.createElement('span')
      label.textContent = set.use
      document.querySelector('#labels')!.append(label)
      const material = await materialFor(set.maps)
      materials.push(material)
      const mesh = new Mesh(tile, material)
      mesh.position.x = index - (count - 1) / 2
      mesh.onAfterRender = (_renderer, activeScene, _camera, _geometry, activeMaterial) => {
        if (activeScene !== scene || activeMaterial !== material || !scene.environment) return
        drawn.add(set.id)
        unused.delete(scene.environment.name)
        for (const t of [material.map, material.normalMap, material.roughnessMap, material.aoMap, material.metalnessMap]) {
          if (t) unused.delete(t.name)
        }
      }
      scene.add(mesh)
    }
    await ready
    for (const env of manifest.hdri) {
      const source = await hdr.loadAsync(url(env.path))
      const target = pmrem.fromEquirectangular(source)
      source.dispose()
      scene.environment = target.texture
      scene.environment.name = env.path
      drawn.clear()
      composer.render(1 / 60)
      const gl = renderer.getContext()
      if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR || drawn.size !== count) {
        throw new Error('Incomplete render under ' + env.id)
      }
      const title = document.createElement('h2')
      title.textContent = env.use + '  /  ' + env.id.replaceAll('_', ' ')
      const row = document.createElement('canvas')
      row.width = renderer.domElement.width
      row.height = renderer.domElement.height
      row.getContext('2d', { willReadFrequently: true })!.drawImage(renderer.domElement, 0, 0)
      document.querySelector('#proofs')!.append(title, row)
      scene.environment = null
      target.dispose()
    }
    const gallery=document.createElement('section')
    gallery.style.cssText='display:grid;grid-template-columns:repeat(6,1fr);gap:12px;margin-top:28px'
    gallery.setAttribute('aria-label','Original production assets and procedural fallbacks')
    document.querySelector('main')!.append(gallery)
    for(const art of [...manifest.art,...manifest.props]){
      const img=new Image()
      img.alt=art.path.split('/').at(-1)!
      img.src=url(art.path);img.style.width='100%'
      gallery.append(img);await img.decode()
      if(img.naturalWidth!==art.width||img.naturalHeight!==art.height)throw Error(img.alt)
      unused.delete(art.path)
    }
    const unusedManifestAssets = unused.size
    if (unusedManifestAssets !== 0) throw new Error('Unused assets: ' + [...unused].join(', '))
    status.value = files.length + ' files rendered · ' + count + ' materials · ' + manifest.hdri.length + ' lighting conditions'
    status.dataset.unusedManifestAssets = String(unusedManifestAssets)
  } finally {
    for (const m of materials) {
      for (const t of [m.map, m.normalMap, m.roughnessMap, m.aoMap, m.metalnessMap]) t?.dispose()
      m.dispose()
    }
    tile.dispose()
    pmrem.dispose()
    composer.dispose()
    renderer.dispose()
  }
}

provePack().catch(error => {
  status.value = String(error)
  status.dataset.failure = 'true'
  console.error(error)
})
