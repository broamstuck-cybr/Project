# 01 · Project scope and builds

Starter guide. Use this directory as the repository root. Keep npm, browser, staging and temporary data in the checkout. Follow the setup in [README.md](../../README.md).

- Install from the lockfile with `npm ci`. Update dependencies through npm and review the lockfile diff. Resolve peer ranges before integrating a new Three.js release.
- Use ES modules and strict TypeScript. Keep Node-only dependencies such as Sharp and Playwright out of browser modules.
- Run `npm run verify` on a clean installation. Keep generated output in ignored directories. Retain source assets, their manifest and the lockfile in version control.
