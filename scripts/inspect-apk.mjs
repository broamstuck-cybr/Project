import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const cwd = fileURLToPath(new URL('../', import.meta.url))
execFileSync('python3', ['scripts/catalog.py'], { cwd, stdio: 'inherit' })
