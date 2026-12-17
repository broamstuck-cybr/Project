// Playwright normally uses headless-shell, which may silently pick SwiftShader on Linux.
// SANCTUARY_GPU=vulkan requests full Chromium with the native ANGLE/Vulkan backend.
// Never substitute a software frame for hardware verification or alter game settings.
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

export const gpuMode = process.env.SANCTUARY_GPU ?? 'auto'
if (!['auto', 'vulkan', 'software'].includes(gpuMode))
  throw Error('SANCTUARY_GPU must be auto, vulkan, or software')
if (existsSync('.cache/ms-playwright'))
  process.env.PLAYWRIGHT_BROWSERS_PATH ??= resolve('.cache/ms-playwright')

export async function launchHubBrowser() {
  const { chromium } = await import('playwright')
  const args = ['--disable-dev-shm-usage', '--disable-background-networking', '--disable-sync', '--mute-audio']
  if (gpuMode === 'vulkan') {
    args.push('--enable-gpu', '--disable-software-rasterizer', '--use-gl=angle', '--use-angle=vulkan',
      '--enable-features=Vulkan', '--disable-vulkan-surface')
  } else if (gpuMode === 'software') {
    args.push('--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader')
  }
  return chromium.launch({
    channel: 'chromium',
    headless: true,
    chromiumSandbox: true,
    args,
  })
}

export function requireBackend(device) {
  const software = /swiftshader|llvmpipe|softpipe|software|microsoft basic render/i.test(device)
  if (gpuMode === 'vulkan' && (!device || software || !/vulkan/i.test(device)))
    throw Error('Missing native Vulkan renderer: ' + device)
  if (gpuMode === 'software' && !software) throw Error('Unexpected hardware renderer: ' + device)
  return software ? 'software' : gpuMode === 'vulkan' ? 'native-vulkan' : 'auto'
}
