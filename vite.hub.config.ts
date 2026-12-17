import { localModelCatalogue } from './tools/hub/modelVite.ts'
import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

export default defineConfig({
  base: './',
  publicDir: 'public',
  plugins: [
    localModelCatalogue(),
    {
      name: 'external-rapier-wasm',
      apply: 'build',
      transform(code, id) {
        if (!id.endsWith('/@dimforge/rapier3d-compat/dist/rapier.mjs')) return
        // Keep the vendor implementation unchanged and serve its shipped binary via streaming fetch.
        // Require exact byte equality before replacing the compatibility wrapper's inlined initializer.
        const module = readFileSync(join(dirname(id), 'rapier_wasm3d_bg.wasm'))
        const blob = module.toString('base64')
        const init = /module_or_path:\w+\.toByteArray\("([A-Za-z0-9+/=]+)"\)\.buffer/
        const found = init.exec(code)
        if (!found || found[1] !== blob) this.error('Check the packaged Rapier initializer and wasm pair')
        return {
          code:
            "import rapierURL from './rapier_wasm3d_bg.wasm?url';\n" +
            code.replace(init, 'module_or_path:rapierURL'),
          map: null,
        }
      },
    },
  ],
  build: { outDir: '.cache/hub-build', rolldownOptions: { input: 'hub.html' } },
})
