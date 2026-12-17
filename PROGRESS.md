# Coastal Sanctuary · platform handoff

## 2026-12-17 · Baseline and reference intake

**Published baseline:** `b0d357a`. The production manifest begins `3bbc81fb6c92`. The verified build has seven walkable destinations, a live two-hero viewer, six settings tabs, the Rift encounter and persistent rewards. Its reports cover [16 rendered views](qa/hub-audit.json), [14 real-time route windows](qa/hub-route.json) and [12 input/mission checkpoints](qa/hub-flow.json). These are baseline results, not measurements of later graphics work.

- Preserved the separate working copy and original art. The existing rigs are skinned 19-joint GLBs, not external sculpted VRMs. No replacement character files, landmark GLBs or animation clips were supplied for this stage.
- Checked six local reference videos byte-for-byte against the project copies and extracted 36 images at 1 fps for offline review. Reviewed the gold composition and Roxie turnaround. The exact Gus turnaround was absent: do not substitute the unrelated helmeted concept or infer an approved likeness.
- The current Poly Haven mossy rock base color, GL normal, roughness and occlusion maps are 2048². Their digests match the CC0 asset manifest. Do not report 4K until source maps of that resolution are verified.
- The original cinematic is retained separately. It is not evidence of later builds. Do not include reference images, comparison sheets or local machine paths in a release.

**Open:** test the art drop-in contract, camera clearance and clock response; distinguish bow from blade; improve the coast, water and studio lighting; bake and validate; render three measured comparison passes. The plaza encounter is not a dedicated boss environment. Visual parity with the references has not been established.

## Platform candidate · verified scene changes, final release gate pending

- Production-catalog fixture: one VRM and one GLB selected by filename, no outside requests. Eleven live state/input checks passed (idle/walk/run/jump, four skills, weapon inspect, sit and hero switch). All seven synthetic landmark fixtures loaded at their blueprint heights. Fixtures demonstrate the contract and are **not** shipped art. Keep normal collision, stair and landing tests independent of mesh appearance.
- Rift deck: sampled 15 sightline rays at each of 360 ring phases. The old ring blocked a ray at 83/360 phases; the corrected 14° motion blocked none and maintained 3.839 m clearance over the deck.
- 24-hour dial: at a fixed camera, time and exposure, all 48 half-hour images changed; returning to the first setting matched its pixels. Roxie's bow and Gus's blade now expose different live effects. The four-wave plaza prototype is unchanged in scope.
- Coast: original Poly Haven Mossy Rock color, roughness and OpenGL normal maps verified at 4096². Roughness is packed in base-color alpha; the default is 2048² and the 4096² pair is loaded only when selected. The CPU bake inputs preserve 478,040 static triangles and 89 lanterns; nonwalkable offshore stacks do not change Rapier or the static atlas packing.
- Run three on-device visual review passes on comparable shots. Private comparisons are not copied into the repo. Main residual: the skin, garment silhouettes and hair of the bundled rigs are not sculpted art at the visual target; no approved replacement Roxie or Gus was provided. Preserve their fallback status and keep the original motion plates private.

### Higher-sample GI and stable submission

Rebaked 478,040 static triangles, 147,312 chart samples and 4,095 probes with 64 paths per sample and up to four bounces. Scanned all three half-float outputs for finite nonnegative RGB; expected sizes and the static geometry packing held. The renderer continues to distinguish the baked lightmaps from the moving sun/moon.

The coast now uses spatial draw sectors, a dense near-shore grid and coarser distant water, a sampled shoreline distance, and one shared rain-coverage field for the wet stone and planar water. Preserve the actual water surface and camera. On a stationary or sub-pixel lens change the same 768 × 432 mirror updates at roughly 30 Hz; visible camera motion forces a fresh render. Neither render scale nor native measurement settings are changed. The transparent comet volumes are batched without reducing their coverage. The heaviest checked aerial view remains 337 calls. These changes do not alter walkway collision or the runtime model selection. Full release gates remain separate from the component checks and a single hardware sample.

### Verified platform handoff

Build `81db29941333` passed the native desktop gate at High, 1280 × 720, on Intel ANGLE/Vulkan:

- [16 scene checks](qa/hub-audit.json), peak 337 submitted draws. 52.475% of pixels changed with 3 m parallax and 12.811% changed on the 250 px hero drag. Warm plaza: 343 completed frames in 6.023 s (56.94 FPS, p95 20.0 ms).
- [14 real-time windows](qa/hub-route.json) passed at 48.90–60.18 FPS. Opening: 1,047 frames in 20.025 s (52.29 FPS); walking: 319 frames in 6.020 s (52.99 FPS); forge 57.94 FPS; seated pergola 60.18 FPS. Earlier iterations and an interrupted Desktop measurement are not presented as passes. This is not a universal performance guarantee.
- [12 browser input checks](qa/hub-flow.json) passed, including distinct arrow/blade feedback, all four encounter waves, win/loss/retreat and persisted rewards.
- [Clock/light test](qa/hub-lighting.json) passed all 48 half-hour values in a fixed WebGL2 shot. Midnight vs noon changed 98.123% of pixels beyond the threshold. Returning to midnight had no measurable pixel drift. At a locked exposure and lens, the displayed mean luma rose from 85.016 to 95.475 with bounced light enabled.
- [Eight same-build render checks](qa/hub-craft.json) passed. The report includes viewer checks; only the new environment frames are published with this milestone. The 4096² color/normal pair loads on demand and returns to the 2048² pair. All captured views reported neither reference textures nor video textures. The private Gus comparison could not be generated without the exact turnaround; published frames are in-engine only.

The platform gate is not an art sign-off. Boots reached the measured support plane and the terrace is quiet enough for character review, but the stock sculpt, costume and profile still differ materially from the supplied motion and reference plates. The drop-in slots intentionally ship empty rather than filling them with a substitute design.

## 2026-12-17 · Verified Roxie R feedback checkpoint

- The first cyan shaft starts at the bow when R is accepted. When the boss is already one of the accepted targets, that shaft points to the boss; other shots unfold behind it. The original damage order, reach, cooldown and save rules are unchanged.
- Real browser input on the Rift encounter verified the first submitted shot with the boss health moving from 420 to 206, matching the live control. Nonboss priority is unchanged. Reduced Motion keeps the arrows without the added wake, and pause cancels active effects without replaying them.
- Build 20fbf480bf11 passed CPU checks, 16 native Vulkan views (337 peak draws) and the unchanged steady-play gate at High, 1280 × 720: 280 frames in 6.016 s (46.54 FPS; p95 31.9 ms). A stock control in the agreed quiet window measured 60.07 FPS. Two earlier candidate runs during concurrent Blender work fell below the gate; this pass is not a performance-parity or sustained-combat claim.
- This is a skill-feedback checkpoint: no new hero models, replacement clips, MAX graphics, reference images, or character footage. Reproduce with npm run verify:hub and only on pass run node scripts/stage-site.mjs --game-only.

## 2026-12-17 · Sanctuary lighting and coastal water

The production package begins `29e4f44767fb`. See the [engine notes](docs/ENVIRONMENT_DESIGN.md), [handoff](docs/SANCTUARY_LOG.md), [in-engine comparisons](qa/environment/compare.jpg) and [16-frame report](qa/environment/environment.json). Recreate the environment check with `npm run verify:environment`. It uses the shipping WebGL2 renderer. This pass used Chromium software rendering for image checks only. Keep prior GPU speed and mission measurements attached to their own builds. Character assets and game progression are unchanged.

## 2026-12-17 · Coastal lighting and district streaming

Build `bcd1fc6566fc` adds separate room reflection captures, shallow-water refraction and caustics, detailed facades, eight streamed sets of props, weather, a four-entry tide journal, scheduled pedestrians and positional ambience. [Handoff](docs/SANCTUARY_LOG.md) · [32-frame report](qa/tide/environment.json) · [Image comparison](https://broamstuck-cybr.github.io/Project/play/review/). The report uses software WebGL2. The original playable character files are unchanged. The [character study](docs/CHARACTER_PLAN.md) is proposed work.
