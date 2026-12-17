# Project · The Moonlit Pass

[![The Moonlit Pass · Open the trailer](media/moonlit-pass/Project-Key-Art.jpg)](https://github.com/broamstuck-cybr/Project/raw/refs/heads/main/media/moonlit-pass/Project-Trailer.mp4)

**[Watch the trailer](https://github.com/broamstuck-cybr/Project/raw/refs/heads/main/media/moonlit-pass/Project-Trailer.mp4)** · 12 seconds · MP4 · 9.4 MiB · Original score

[Full-size stills](media/moonlit-pass/) · [Run locally](#run-locally) · [Controls](#stage-2--controls) · [Play the trial](#moonlit-trial) · [How the film was made](#film)

Moonlight traces a path across the wet stones. Turn around and the same pools catch the fire from the stairs.

Explore the pass as Gus or Athy in this Three.js WebGL2 demo. Orbit either hero through 360°, then pull back to run, jump and dash across the plaza. Press **Enter** to challenge four waves of sentinels. The original film above shows the world and both heroes, not combat.

| North · Moon gate | South · Upper stairs |
| :--- | :--- |
| [![The moon over the arch and its reflection on the plaza](media/moonlit-pass/world_north.png)](media/moonlit-pass/world_north.png) | [![Braziers and red banners flanking the stairs](media/moonlit-pass/world_south.png)](media/moonlit-pass/world_south.png) |
| **Gus** · Sword | **Athy** · Bow |
| [![Gus wearing a red scarf, sword lowered](media/moonlit-pass/hero_front.png)](media/moonlit-pass/hero_front.png) | [![Athy wearing a teal scarf with a bow at her side](media/moonlit-pass/athy_front.png)](media/moonlit-pass/athy_front.png) |

The stills are 1280 × 720 in-engine captures. The scene uses physically modeled architecture, a procedural sky and four rings of displaced ridgelines. The concept plates in `refs/` are for offline comparisons only.

## Run locally

Use Node 26 and npm. The tracked 32-sample bake and CC0 material library let a fresh clone run without any private inputs.

```sh
npm ci
PLAYWRIGHT_BROWSERS_PATH="$PWD/.cache/ms-playwright" npx playwright install chromium
npm run dev -- --host 127.0.0.1
```

Open `/` for the pass, `/?battle` to enter the trial directly or `/materials.html` for the independent material test. **F1** opens the camera and lighting controls. **G** switches the indirect light on and off. Use a WebGL2 browser with half-float render targets and hardware acceleration.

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

After the material audit, the production build renders 17 camera captures in Chromium, an art overlay, a G comparison, a contact sheet, five target comparisons and seven trial frames. Inspect the PNGs under `captures/`. In `captures/review.json` record every inspected relative PNG path, five scores in the order given in [the review procedure](skills/05-playwright-visual-gate.md), concrete evidence for each sheet, and any regressions. Use an empty array only where there are none. Save while verification is waiting. A new run invalidates prior scores. With no wait the command fails closed until review. Use `npm run review` to check an existing review. Capture mode is deterministic and does not measure real-time performance.

## Assets and provenance

`assets/manifest.json` records the Poly Haven CC0 sources, URLs, channels and content hashes. Use `npm run assets:verify` to check the local pack or `npm run assets:fetch` to refresh it. The preview meshes, materials, shaders and costumes were created for this project. No imported character models are required.

If you have the authorized 6.1.6 package, place it in `raw_apk/` and run `node scripts/inspect-apk.mjs` with Python 3.11+ and SQLite. This writes the private catalog and vertical slice and regenerates `src/data/roster.json`. Only two IDs, display names and inferred presentation roles and weapon classes are used in this public build. The local audit, binaries, extracted artwork and credentials must never be committed.


## Stage 2 · Controls

| Input | Action |
| --- | --- |
| Drag, or double click and move the mouse | Orbit the active hero |
| Escape | Leave pointer lock |
| Scroll | Zoom from inspection to a wide follow view |
| WASD | Move relative to the orbit |
| Space | Jump |
| Shift | Dash, then hold to sprint |
| 1, 2 or Tab | Select Gus, select Athy or switch |

Both figures are original articulated models. The two-character roster is derived from the local audit. Their costumes and the interpretation of the source roles are design choices. The camera uses critically damped springs with a Rapier sphere cast. Run `npm run test:movement` for the physical landing, stair, input, ground clearance and camera checks. Exploration leaves the full pass open without spawning enemies.

For the visual probes open `/?review` and call `window.__SET_CAMERA_PROBE__('hero_closeup')` in developer tools. Replace `hero` with `athy` for the second actor. Use the main URL for continuous animation. `window.__GAME_AUDIT__()` reports native resolution, render flags, asset use, active camera and motion state. The wind, puddles, cloth and camera are evaluated in 3D. Performance depends on the GPU, native pixel count and number of visible reflection planes.

## Moonlit trial

Press **Enter** or choose **Enter trial** from exploration. The camera returns to the plaza. Keep within the broken brass inlay, move with **WASD** and drag to follow targets. Attack the nearest opponent in reach. When the orange circle locks, leave it or dash as the moving ring reaches its rim. A perfectly timed evade slows the action without pausing your inputs.

| Key | Gus | Athy |
| --- | --- | --- |
| J × 3 | Three angled cuts | Three quick shots |
| Q | Tidal cleave, three crescents | Pale moon, piercing shot |
| E | Slipstream, forward rush | Undertow, backward fan |
| R | Whorl, close-range vortex | Starfall, targeted volley |
| T | Pillar of dawn, radial fracture | First light, long piercing beam |

- **Shift** evades. Hold it to continue sprinting. **Space** jumps. The four skill emblems, hero portraits and action prompts also accept clicks.
- **Tab**, **1** and **2** tag heroes. They share a combo chain, not HP or cooldowns. A queued tag lets the outgoing move connect before the next hero takes over. A fallen hero hands off to the survivor.
- **P** pauses. Opening **F1** or leaving the window also pauses combat. Close settings with **F1**, then press **Enter** to resume. From pause or either result, **B** returns to exploration. After victory or defeat, **Enter** starts a fresh attempt.

The two public role identities and encounter number 2204 are the anchors for this original encounter. The masked enemies, Solar Warden title, attack names, damage, timing, distances and formations are **design choices**, not a reproduction of proprietary source values or art. Public balance lives in [moonlit.json](src/data/moonlit.json). No private catalog participates in either build or verification.

`npm run test:combat` exercises attack ownership across tags, independent cooldowns, the three-hit chain, fixed telegraphs, interrupt and evade outcomes, exact 45 ms heavy-hit time accounting, defeat and a full Rapier victory. The [browser route](scripts/encounter-route.mjs) drives the production game through ordinary keyboard events, including a loss, restart and successful run. Its review-only clock advances simulation time, never enemy state, damage or stage. Inspect `captures/battle_*.png` and the associated `combat` data in `captures/current.json`. Portrait checks are browser layout tests, not a physical-phone or touch navigation certification.

## Film

Run `npm run trailer` after the stage 2 capture and review. The offline camera records 96 WebGL frames with the production shaders at 960 × 540 and 12 sampled frames per second. FFmpeg combines them with the ground view, titles and an original synthesized score into a 24 fps H.264 preview. FFmpeg needs libx264 and drawtext. The rendered trailer is not a frame rate test.

## Original UI art and plaza albedo

Press **H** or open **/?phase=3** to inspect the two portrait strips, eight skill emblems and the floor-projected warning for encounter 2204. This mode previews the artwork only. The interactive scene uses the albedo in its stone shader, while the independent material page displays every additional image.

Run `npm run assets:generate` from the repository. It discovers a loopback 9router service using the local service configuration and queries its image routes. It can read a single active local API key from the router's read-only SQLite database. Set `NINE_ROUTER_URL`, `NINE_ROUTER_MODEL` and, when needed, `NINE_ROUTER_KEY` in environment variables or ignored `.env.local` to override discovery. An explicit model ID selects the exact route. The generator never changes account or provider settings. Keep private settings local.

Only missing or invalid production images enter the queue. A repository lock excludes concurrent generators. The minimum interval after each response is 2.5 seconds. A 429 backs off exponentially, respecting Retry-After. The script retries invalid artwork once, stops contacting the router on connectivity failures, and keeps usable originals. Damaged inputs are preserved in the ignored cache. Only the local generation request carries credentials.

Each non-Poly-Haven asset has an entry in the manifest's `art` list. The `target` field is the production path and `path` is the actual active file. Offline SVG and procedural images live under `assets/fallbacks/` so a later run can fill production slots without overwriting any valid PNG. The manifest identifies their origin separately from the CC0 pack. The ordinary build and verification have no router dependency.

- `npm run assets:generate -- --offline` prepares fallback files without contacting a provider.
- `npm run assets:sheet` assembles the active images into `captures/asset_sheet.png`.
- `npm run test:router` checks concurrency, backoff, invalid input, alpha, skip behavior and process exclusion with a disposable loopback service. No Google credentials or requests are used.
- `npm run assets:verify` decodes the full pack, verifies dimensions, corner transparency, opaque albedo and file digests. Review the art on the checkerboard sheet and the in-engine decal in `captures/phase3_assets.png` before approving it.

### Optional skinned characters

The game uses the articulated fallback for each absent model. To use your own licensed character, export one self-contained, skinned binary glTF 2 scene with embedded PNG, JPEG or WebP textures. Retarget and bake any Mixamo motion to that skeleton before export. External FBX files, external texture URLs and compressed geometry codecs are not imported. Use the exact file name `assets/hero/gus.glb` or `assets/hero/athy.glb` (replace `.glb` with `.vrm` for VRM). Put the corresponding record in `assets/manifest.json` under `heroModels`. Use `sha256sum` on the final file. Example schema, **not an included character**:

```json
{
  "heroModels": {
    "athy": {
      "path": "assets/hero/athy.glb",
      "sha256": "<64 lowercase hex characters>",
      "height": 1.86,
      "facingYaw": 0,
      "materialRoles": {"Bracer": "steel", "Inlay": "trim", "Sash": "cloth", "Irises": "eyes"},
      "clipMap": {"Idle": "Breathing", "Run": "Run_InPlace", "Q": "Draw_Pierce"}
    }
  }
}
```

Keys in `materialRoles` are exact exported names. Separate `eyes`, `chest` and `weaponEnergy` primitives from ordinary surfaces. Only those three roles may emit; unassigned materials retain their base colour and stay non-emissive. Named motion slots are `Idle`, `Run`, `Sprint`, `Jump`, `Fall`, `Dash`, `Stagger`, `J1`–`J3`, `Q`, `E`, `R`, `T` and generic `Attack`. An action can also match the exact style name in the encounter data. Without a mapped clip the controller uses a related available animation or the rest pose, not an invented retarget. Prefer in-place actions: the mixer subtracts net horizontal root travel, preserving vertical bob and hip sway. Height is in metres, forward is +Z and yaw is in radians.

Run `npm run assets:verify`, restart Vite, then inspect `window.__GAME_AUDIT__().actors` in each hero camera for the model, bound clip, draw count, joints and material roles. A deliberately separate check, `npm run test:hero-browser -- --native`, runs the production entry twice with and without throwaway diagnostic skins. It checks that clips move a joint and the same keyboard route produces unchanged player and capsule motion. It does not approve hero art or performance.
