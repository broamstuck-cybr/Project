# Coastal Sanctuary · platform handoff

## 2026-12-17 · Baseline and reference intake

**Published baseline:** `b0d357a`. The production manifest begins `3bbc81fb6c92`. The verified build has seven walkable destinations, a live two-hero viewer, six settings tabs, the Rift encounter and persistent rewards. Its reports cover [16 rendered views](qa/hub-audit.json), [14 real-time route windows](qa/hub-route.json) and [12 input/mission checkpoints](qa/hub-flow.json). These are baseline results, not measurements of later graphics work.

- Preserved the separate working copy and original art. The existing rigs are skinned 19-joint GLBs, not external sculpted VRMs. No replacement character files, landmark GLBs or animation clips were supplied for this stage.
- Checked six local reference videos byte-for-byte against the project copies and extracted 36 images at 1 fps for offline review. Reviewed the gold composition and Roxie turnaround. The exact Gus turnaround was absent: do not substitute the unrelated helmeted concept or infer an approved likeness.
- The current Poly Haven mossy rock base color, GL normal, roughness and occlusion maps are 2048². Their digests match the CC0 asset manifest. Do not report 4K until source maps of that resolution are verified.
- The original cinematic is retained separately. It is not evidence of later builds. Do not include reference images, comparison sheets or local machine paths in a release.

**Open:** test the art drop-in contract, camera clearance and clock response; distinguish bow from blade; improve the coast, water and studio lighting; bake and validate; render three measured comparison passes. The plaza encounter is not a dedicated boss environment. Visual parity with the references has not been established.
