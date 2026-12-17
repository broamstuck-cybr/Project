import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [{
    name: 'radiance-hdr-mime',
    // Vite's preview MIME table otherwise serves the RGBE maps as an
    // empty type. Keep the same explicit MIME contract as production QA.
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        if (/^\/assets\/[\w.-]+\.hdr$/.test(req.url ?? '')) res.setHeader('Content-Type', 'image/vnd.radiance')
        if (/^\/assets\/[\w.-]+\.(glb|vrm)$/.test(req.url ?? '')) res.setHeader('Content-Type', 'model/gltf-binary')
        next()
      })
    },
  }],
  server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem,key}', '**/.git/**', '**/.cache/**', '**/refs/**', '**/private/**', '**/raw_apk/**', '**/src/data/{verticalSlice,apkAudit}.json'] } },
  build: {
    rolldownOptions: {
      input: { index: 'index.html', proof: 'materials.html', hub: 'hub.html' },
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
