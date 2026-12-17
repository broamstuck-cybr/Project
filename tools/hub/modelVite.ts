import { existsSync, readdirSync } from 'node:fs'
import type { Plugin } from 'vite'
import { listModelFiles, readLocalModel } from './modelFiles.ts'

const catalogue = (files: string[]) => JSON.stringify({version:1, files}) + '\n'

// Deliberately no arbitrary directory serving: unknown and hidden filenames
// cannot enter the catalogue. The app may also be hosted in a subdirectory.
export function localModelCatalogue(): Plugin {
  return {
    name: 'sanctuary-local-model-catalogue',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = (req.url || '').split('?')[0]
        if (!path?.endsWith('/models/catalog.json')) return next()
        try {
          res.setHeader('Content-Type','application/json; charset=utf-8')
          res.setHeader('Cache-Control','no-store')
          res.end(catalogue(listModelFiles()))
        } catch {
          res.statusCode = 422
          res.end('Invalid local model slot')
        }
      })
    },
    generateBundle() {
      const files = listModelFiles()
      // Vite normally mirrors public/ verbatim. Refuse unknown drop-ins rather
      // than copy an extra capture, credentials file or artist workspace.
      if (existsSync('public/models')) {
        const known = new Set([...files, 'README.md'])
        for (const file of readdirSync('public/models', {recursive:true,withFileTypes:true})) {
          if (file.isDirectory()) continue
          const relative = file.parentPath.replace(/^public\/models\/?/,'')
          if (!known.has(relative ? relative + '/' + file.name : file.name))
            throw Error('Only allowlisted model slots may be built under public/models/')
        }
      }
      for (const key of files) readLocalModel(key)
      this.emitFile({type:'asset', fileName:'models/catalog.json', source: catalogue(files)})
    },
  }
}
