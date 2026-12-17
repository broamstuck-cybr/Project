import { isModelKey, modelByteLimit, validateModelBytes } from './modelPolicy.ts'

const base = () => new URL('models/', document.baseURI)
export function modelURL(key: string) {
  if (!isModelKey(key)) throw Error('Unsupported local model path')
  return new URL(key, base()).href
}
let pending: Promise<ReadonlySet<string>> | undefined
export function modelCatalog(): Promise<ReadonlySet<string>> {
  return pending ??= fetch(new URL('catalog.json', base()), {
    cache: 'no-store', mode: 'same-origin', redirect: 'error',
  }).then(async response => {
    if (!response.ok) throw Error('Could not load the model catalog: HTTP ' + response.status)
    const catalog = await response.json()
    if (catalog?.version !== 1 || !Array.isArray(catalog.files) ||
        !catalog.files.every((key: unknown) => typeof key === 'string' && isModelKey(key)) ||
        new Set(catalog.files).size !== catalog.files.length) throw Error('Invalid model catalog')
    return new Set<string>(catalog.files)
  })
}

export async function readModelFile(key: string): Promise<ArrayBuffer> {
  if (!(await modelCatalog()).has(key)) throw Error('Asset not in the current model catalog')
  const response = await fetch(modelURL(key), { mode: 'same-origin', redirect: 'error' })
  if (!response.ok) throw Error('Could not read ' + key + ': HTTP ' + response.status)
  const limit = modelByteLimit(key)
  if (Number(response.headers.get('content-length')) > limit || !response.body)
    throw Error('Model too large or missing')
  const reader = response.body.getReader(), chunks: Uint8Array[] = []
  let length = 0
  try {
    for (;;) {
      const part = await reader.read()
      if (part.done) break
      length += part.value.length
      if (length > limit) {
        await reader.cancel()
        throw Error('Model too large')
      }
      chunks.push(part.value)
    }
  } finally { reader.releaseLock() }
  const data = new Uint8Array(length)
  let cursor = 0
  for (const part of chunks) { data.set(part,cursor); cursor += part.length }
  validateModelBytes(data.buffer)
  return data.buffer
}
