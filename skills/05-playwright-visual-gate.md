# 05 · Reference-driven visual review

Run `npm run verify` for each change. Preserve the material proof. Capture the production WebGL canvas at native resolution. Use the camera hook and wait for each render. Check north, south, east, west and the puddle close-up. Check front, back, side, helmet close-up and gameplay for each hero. Add combat VFX and boss telegraph only during Phase 3.

Use only offline Sharp composition. Keep the target on the left and Playwright on the right, with matched front and rear panels from the turnaround. Never sample reference pixels in runtime code. Check the network, compiled output, runtime texture sources and every audit. Reject missing targets, duplicate or blank probes, and GL or browser errors. Keep raw captures separate from comparisons.

After every run inspect ALL PNGs in captures/ and captures/diffs/. Score each comparison from 1–10 on all five dimensions below, including specific evidence. For a subject outside the crop cite a companion probe from the same run. Never infer an unseen detail from the concept.

1. Check grazing illumination at 15–25°, crisp patterned shadows and grounded contact.
2. Check the detail normals, roughness variation, chipped edges and absence of plastic gloss.
3. Check cool and amber bounce in corners, legible shadow detail and occlusion.
4. Check debris distribution, vegetation, layered parallax and the entire reverse view.
5. Check hero silhouette, eyes, readable armor and rim separation across all angles.

Report floating geometry, obvious tiling, missing reflections, deformed anatomy, detached feet, clipping cloth, or any regression. Any issue or individual score below 8 blocks acceptance even if the average is higher. Repair shaders, geometry, animation or lighting and rerun `npm run verify`. Never change the targets to raise scores. No visual task is complete until the process exits zero and the current review passes.
