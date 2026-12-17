import { localModelCatalogue } from './tools/hub/modelVite.ts'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [localModelCatalogue()],
  server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem,key}', '**/.git/**', '**/.cache/**', '**/refs/**', '**/private/**', '**/raw_apk/**', '**/src/data/{verticalSlice,apkAudit}.json'] } },
  build: {
    rolldownOptions: {
      input: { index: 'index.html', pass: 'pass.html', proof: 'materials.html', hub: 'hub.html' },
      output: {
        codeSplitting: {
          groups: [
            { name: 'three-core', test: /three\/build\/three\.core\.js/ },
            { name: 'three-webgl', test: /three\/build\/three\.module\.js/ },
            { name: 'postprocessing', test: /node_modules\/postprocessing\// },
            { name: 'rapier', test: /rapier3d-compat/ },
          ],
        },
      },
    },
  },
})
