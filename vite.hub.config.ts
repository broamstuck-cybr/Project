import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  publicDir: 'public',
  build: { outDir: '.cache/hub-build', rolldownOptions: { input: 'hub.html' } },
})
