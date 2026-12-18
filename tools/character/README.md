# Roxie atelier

Run from the repository root with Blender 5.3 and Node 26. The generators overwrite local drop-ins, which are ignored by Git. Back up any alternative takes or character first.

```sh
blender -b -P "$PWD/tools/character/roxie.py" -- --turnaround
node tools/character/skills.mjs
npm run build:hub
SANCTUARY_GPU=vulkan node scripts/capture-astra.mjs
SANCTUARY_GPU=vulkan node scripts/capture-astra.mjs --alternate
```

The Blender generator uses the rig, blink, face textures and anatomy of the bundled [CC0 pixiv HairSample Female](https://vroid.pixiv.help/hc/en-us/articles/4402614652569) from Yuna. It reconstructs the outfit on the weighted surface and fits the ornaments from the existing Astrolabe kit. The spear stays in the kit and mounts at runtime. Two five-joint chains per side drive the new hair and silk. The hub reads these as GLB bones through its own secondary solver. No VRM extension is required.

The export goes to `public/models/characters/Roxie.glb`. The optional turnaround flag renders the relaxed pose after exporting the bind pose. Vite generates the inventory during development and production builds.

The animation generator writes new shared `Skill3.glb` and `Skill4.glb` takes in `public/models/animations/`. It leaves the eight other installed clips intact. Each take has a neutral humanoid rig, local rotations and vertical hip motion. Horizontal movement remains with the game. The 54 and 70 frame timelines are sampled by normalized combat phase.

The capture script uses the production preview with the atelier selection. It checks all four trail windows, records the rendered actor and whole-scene counts in `.cache/astra-shots/poses.json`, and writes the corresponding JPEGs beside it. Actor counts include the visible weapon and exclude extra passes such as shadows. Use `node scripts/test-grounding.mjs` for blink, socket, stair and stance checks when the generated GLB is installed.
