// File names are a contract, not a directory listing. Unknown siblings are never read.
export const characterKeys = ['Mira', 'Traveler', 'Yuna', 'Orla', 'Roxie', 'Lyra'].flatMap(name =>
  ['vrm','glb'].map(extension => 'characters/' + name + '.' + extension))
export const clipKeys = ['Idle','Walk','Run','Jump','Sit','WeaponInspect','Skill1','Skill2','Skill3','Skill4']
  .map(name => 'animations/' + name + '.glb')
export const siteKeys = ['portal','observatory','hero_pavilion','forge','cafe','pergola','ruins']
  .map(name => 'landmarks/' + name + '.glb')
export const modelKeys = [...characterKeys, ...clipKeys, ...siteKeys]
export const isModelKey = (key: string) => modelKeys.includes(key)
export const maxModelBytes = 96 * 1024 * 1024
export const modelByteLimit = (key: string) => (key.startsWith('landmarks/') ? 16 : key.startsWith('animations/') ? 24 : 96) * 1024 * 1024

export function validateModelBytes(bytes: ArrayBuffer) {
  const fail = (reason: string): never => { throw new Error('Unsupported local model: ' + reason) }
  if (bytes.byteLength < 28 || bytes.byteLength > maxModelBytes) fail('size')
  const view = new DataView(bytes)
  const u32 = (i: number) => view.getUint32(i, true)
  if (u32(0) !== 0x46546c67 || u32(4) !== 2 || u32(8) !== bytes.byteLength) fail('GLB 2.0 container')
  const length = u32(12)
  if (u32(16) !== 0x4e4f534a || length > 16*1024*1024 || length % 4 || 20 + length > bytes.byteLength)
    fail('JSON chunk')
  let offset = 20 + length
  let binary = -1
  while (offset < bytes.byteLength) {
    if (offset + 8 > bytes.byteLength) fail('truncated chunk header')
    const size = u32(offset)
    if (size % 4 || offset + 8 + size > bytes.byteLength) fail('truncated binary chunk')
    if (u32(offset + 4) !== 0x004e4942 || binary >= 0) fail('unexpected chunk')
    binary = size
    offset += 8 + size
  }
  const json = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(bytes,20,length)))
  if (json?.asset?.version !== '2.0') fail('glTF version')
  if (!Array.isArray(json.buffers) || json.buffers.length !== 1 ||
      !Number.isSafeInteger(json.buffers[0]?.byteLength) || json.buffers[0].byteLength < 1 ||
      json.buffers[0].byteLength > binary || binary - json.buffers[0].byteLength > 3)
    fail('embed buffers in the BIN chunk')
  // Read only self-contained images, animations and meshes. glTF extensions
  // may also contain URI fields; do not let a parser reach out to a server.
  const pending = [json]
  while (pending.length) {
    const value = pending.pop()
    if (!value || typeof value !== 'object') continue
    if (Object.hasOwn(value, 'uri')) fail('use embedded texture bufferViews')
    for (const part of Object.values(value)) if (part && typeof part === 'object') pending.push(part)
  }
  for (const image of json.images ?? []) {
    if (!Number.isInteger(image.bufferView) || !json.bufferViews?.[image.bufferView] ||
        !['image/png','image/jpeg','image/webp'].includes(image.mimeType))
      fail('image format')
  }
}
