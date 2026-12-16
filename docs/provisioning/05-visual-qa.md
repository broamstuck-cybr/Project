# 05 · Visual QA

Starter guide. Build first, then use `npm run qa` against the local Vite preview. The browser must load the production asset URLs, render every material under both lighting conditions, and report zero unused assets.

- Fail on page, network, shader or WebGL errors, blank swatches, missing resources and duplicate lighting results. Inspect `.cache/proofs.png` for color, seams, crushed shadows and clipped highlights.
- Retain a fixed viewport and camera for comparisons. Compare matching crops before accepting a rendering change.
- Report browser version and rendering backend with performance claims. A headless software render checks correctness. Measure target frame rate separately on target hardware.
