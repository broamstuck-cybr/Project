# Project · The Moonlit Pass

An original Three.js WebGL2 study of a rain-soaked mountain pass. The scene uses physically modeled architecture, a procedural sky and four rings of displaced ridgelines. The concept plates in `refs/` are for offline comparisons only.

## Run locally

Use Node 26 and npm. The tracked 32-sample bake and CC0 material library let a fresh clone run without any private inputs.

```sh
npm ci
PLAYWRIGHT_BROWSERS_PATH="$PWD/.cache/ms-playwright" npx playwright install chromium
npm run dev -- --host 127.0.0.1
```

Open `/` for the pass or `/materials.html` for the independent material test. **F1** opens the camera and lighting controls. **G** switches the indirect light on and off. Use a WebGL2 browser with half-float render targets and hardware acceleration.

## Lighting

`src/world/pass.ts` constructs the same instanced geometry for the browser and the native exporter. The C++20 baker builds a triangle BVH, traces diffuse paths, rasterizes secondary UV charts and stores separate half-float direct and indirect atlases and a 15 × 7 × 39 irradiance volume. Use GCC with OpenMP. Rebake after changing static geometry, emitter placement or chart layout.

```sh
npm run bake -- --spp 32 --bounces 3
npm run bake -- --spp 512 --bounces 5
```

The preview uses small charts, analytical sky radiance and a coarse probe spacing of one world unit. Two static cubemaps cover the plaza and upper stairs. Three planar render targets handle moving reflections in water. The directional key uses a 2048² PCF shadow map. The HDR composer includes masked five-level bloom, a soft shoulder, ACES filmic tone mapping, SMAA, vignette and sharpening.

## Review a build

```sh
REVIEW_WAIT_SECONDS=900 npm run verify
```

After the material audit, the production build renders 17 camera captures in Chromium, a G comparison and five target sheets. Inspect the PNGs under `captures/`. In `captures/review.json` record every inspected relative PNG path, five scores in the order given in [the review procedure](skills/05-playwright-visual-gate.md), concrete evidence for each sheet, and any regressions. Use an empty array only where there are none. Save while verification is waiting. A new run invalidates prior scores. With no wait the command fails closed until review. Use `npm run review` to check an existing review. Capture mode is deterministic and does not measure real-time performance.

## Assets and provenance

`assets/manifest.json` records the Poly Haven CC0 sources, URLs, channels and content hashes. Use `npm run assets:verify` to check the local pack or `npm run assets:fetch` to refresh it. The preview meshes, materials, shaders and costumes were created for this project. No imported character models are required.

If you have the authorized 6.1.6 package, place it in `raw_apk/` and run `node scripts/inspect-apk.mjs` with Python 3.11+ and SQLite. This writes the private catalog and vertical slice and regenerates `src/data/roster.json`. Only two IDs, display names and inferred presentation roles and weapon classes are used in this public build. The local audit, binaries, extracted artwork and credentials must never be committed.


## Stage 1

Drag the camera to inspect the pass. The armor fittings are visible in review probes only. The playable controller follows in stage 2.
