import { MeshStandardMaterial, TextureLoader, SRGBColorSpace, NoColorSpace } from 'three'
import manifest from '../assets/manifest.json'
const urls = import.meta.glob<string>('/assets/**/*.{webp,png,hdr}', {
  eager: true, import: 'default', query: '?url',
})
export const files = [...manifest.art, ...manifest.props, ...manifest.hdri, ...manifest.pbr.flatMap(set => Object.values(set.maps))]


const loader = new TextureLoader()

export function url(path: string) {
  const result = urls['/' + path]
  if (!result) throw new Error('Missing URL for ' + path)
  return result
}

export async function loadMap(file: { path: string, colorSpace: string }) {
  const texture = await loader.loadAsync(url(file.path))
  texture.name = file.path
  texture.colorSpace = file.colorSpace === 'sRGB' ? SRGBColorSpace : NoColorSpace
  return texture
}

export async function materialFor(maps: typeof manifest.pbr[number]['maps']) {
  const [map, normalMap, roughnessMap, aoMap, metalnessMap] = await Promise.all([
    loadMap(maps.albedo), loadMap(maps.normal), loadMap(maps.roughness), loadMap(maps.ao),
    maps.metalness ? loadMap(maps.metalness) : null,
  ])
  return new MeshStandardMaterial({
    map, normalMap, roughnessMap, aoMap, metalnessMap, metalness: metalnessMap ? 1 : 0,
  })
}
