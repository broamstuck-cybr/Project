# Project · Coastal Sanctuary

[![Coastal Sanctuary · Twilight at the mirror plaza](qa/s3_title_menu.png)](qa/s3_title_menu.png)

**[Development log · Tiếng Việt](docs/SANCTUARY_LOG.md)**　·　[16 in-engine views and comparisons](qa/)　·　[Art direction](docs/ART_DIRECTION_SPEC.md)

Explore seven landmarks on a coastal headland as Roxie or Gus. Follow the lanterns to the old forge, climb to the observatory or sit above the sea. Cross the mirror plaza to reach the Rift Gate and try mission 70005.

**Development build on main.** The WebGL2 scene, character viewer and menus are live. The first combat loop, costumes, faces and animation still need work. The most recent [audit](qa/hub-audit.json) failed the 45 FPS requirement on Chromium's CPU renderer. See the [standalone measurement](qa/fps-standalone.json) before interpreting the recorded footage.

## Play locally

Use Node 26, npm and a hardware-accelerated WebGL2 browser.

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

Open [Coastal Sanctuary](http://127.0.0.1:5173/hub.html). The default route also opens the hub. The [earlier Moonlit Pass scene](docs/MOONLIT_PASS.md) remains available at `/pass.html`.

| Input | Action |
| --- | --- |
| Drag / scroll | Orbit / zoom |
| WASD · Shift · Space | Move · sprint · jump |
| 1 · 2 · Tab | Roxie · Gus · swap |
| F · M | Interact · fast travel |
| C · Esc | Live character viewer · system menu |
| J · B | Campaign · inventory |
| Left click · Q / X / E / R | Attack · four skills |
| P · T · G | Photo · time · indirect light |

## Reproduce the checks

```sh
npm run build
node scripts/test-sanctuary.mjs
npx playwright install chromium
node scripts/anti-cheat-audit.mjs
```

The full audit requires the private reference set for offline image comparisons. Launching the game does not. `npm run bake:hub` rebuilds preview lighting with a C++20 toolchain. `npm run record:hub` samples the intro in WebGL2 and encodes it with FFmpeg. The tracked models, data and baked lighting work from a clean checkout. Keep private source plates, the APK and credentials out of commits.
