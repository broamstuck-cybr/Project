# Coastal Sanctuary · local model slots

Drop a file at one of the exact paths below, then reload the Vite dev page or rebuild the static preview. The browser tries the exact files in the generated catalog; it does not scan arbitrary directories or contact an outside provider.

Use self-contained GLB 2.0 containers, one scene, Y-up metres and local +Z forward. Embed images as PNG/JPEG/WebP buffer views; external URIs, linked files, symlinks and externally hosted decoders are not supported. Local models are ignored by Git by default. A production export requires separately reviewed rights and files. Do not bundle reference images or clips.

## Character fit

| Character | Preferred | Also accepted |
| --- | --- | --- |
| Mira · 1005 | `characters/Mira.vrm` | `characters/Mira.glb` |
| Traveler · 1001 | `characters/Traveler.vrm` | `characters/Traveler.glb` |
| Orla · 1005 | `characters/Orla.vrm` | `characters/Orla.glb` |
| Yuna · 1001 | `characters/Yuna.vrm` | `characters/Yuna.glb` |
| Roxie · 1001 · optional | `characters/Roxie.vrm` | `characters/Roxie.glb` |

Roxie appears only when installed in the inventory. Export the 1.80 m character without a hand-held weapon. The right-hand grip accepts the detachable Astrolabe from `src/hub/kit/Astrolabe.glb`. The accessory source lives in `tools/character/Sapphire.blend`. Only the staff is mounted at runtime. The loose crown, pin, wing and cloth studies must be fitted and weighted in Blender before export.

Open `/hub.html?atelier&lang=vi` for an inspection session. With the optional slot empty, this previews the staff on Yuna and keeps her name. The preview leaves the saved crew selection intact. Press Escape to play.

The four bundled companions use [these public-domain VRoid samples](https://github.com/madjin/vrm-samples/tree/e16eb187100149a315ad92c3c9968f1d5baa6c7d/vroid/beta). Traveler uses [Sakurada Fumiriya](https://vroid.pixiv.help/hc/en-us/articles/360014788554-Sakurada-Fumiriya), Mira uses [Sendagaya Shino](https://vroid.pixiv.help/hc/en-us/articles/360013482714-Sendagaya-Shino), Orla uses [Vivi](https://vroid.pixiv.help/hc/en-us/articles/360014900273), and Yuna uses [HairSample Female](https://vroid.pixiv.help/hc/en-us/articles/4402614652569). Run `node scripts/pack-companions.mjs` to reproduce the embedded models. This checks Git blob IDs and permissions before processing. The game adds embroidered cloth in [regalia.ts](../../src/character/regalia.ts) and fits weapons and quivers from [relic.ts](../../src/character/relic.ts) to the live skeleton. External costumes keep their original colors.

Use a skinned humanoid with the soles at its floor. The viewer fits standing scale to 1.8 m. VRM 0.x is normalized; VRM 1.x retains authored SpringBone and blendshape expressions. A GLB can use the supplied rig aliases or name its bones through `extras.sanctuaryBone`. See [heroMotion.ts](../../src/character/heroMotion.ts) for exact aliases. Optional leaf sockets may identify `grip` and `quiver` through `extras.sanctuarySocket`. A bad installed character is reported on the loading screen rather than silently replaced. Built-in models load when the external slot is empty. Model limit: 96 MiB.

Assign PBR surface tags through material `extras.sanctuarySurface`: `skin`, `eye`, `hair`, `cloth`, `satin`, `leather`, `metal`, `brass`, `emitter`, or `atlas`. The viewer keeps embedded maps and authored dye tones; it suppresses emission on non-emitters. Reserve `emitter` for the crystal and weapon energy. Check rig deformation and visible skin/cloth seams from front, side, rear, and in motion.

## Animation clips

The humanoid clips use the [CC0 Universal Animation Library](https://github.com/J-Ponzo/gltf-universal-animation-library/tree/e24c23cf2a1323488a3faa226ea7ea21f644b73e/glTF). For a Mixamo or compatible humanoid rig, export one named take per file in `animations/`: `Idle.glb`, `Walk.glb`, `Run.glb`, `Jump.glb`, `Sit.glb`, `WeaponInspect.glb`, `Skill1.glb`, `Skill2.glb`, `Skill3.glb`, and `Skill4.glb`. Each file is at most 24 MiB. Jump and attack interrupts blend over 0.10 s. Ground transitions use 0.15–0.22 s. Walk and Run share a normalized stride phase. The game controls horizontal translation. A clip that doesn't match the rig is reported and not played.

## Drop-in landmark models

Place a self-contained **binary glTF 2.0** export under `public/models/landmarks/`. These exact names are recognized:

| Filename | Site | Height above architectural ground |
| --- | --- | ---: |
| `portal.glb` | Rift Gate | 18.5 m |
| `observatory.glb` | Observatory | 34.5 m |
| `hero_pavilion.glb` | Hero Armory | 12.5 m |
| `forge.glb` | Arcane Forge | 7.4 m |
| `cafe.glb` | Cliffside Café | 7.0 m |
| `pergola.glb` | Sunset Pergola | 4.8 m |
| `ruins.glb` | Ruin Garden | 5.4 m |

Use Y-up metres and local +Z toward the front. Static mesh only: no skins, cameras, lights, animations, external resources, background plates, or videos. Pack supported PBR maps as embedded still PNG/JPEG/WebP. Per GLB: at most 16 MiB, 24 triangle primitives, 100,000 rendered triangles, and 4K per image / 24 MiPixels combined. Across installed landmarks the loader enforces 96 primitives, 450,000 triangles and 32 MiPixels; fitting these ceilings is not a promise that a given art set reaches the FPS gate. Use linear roughness and normals, calibrated albedo, and keep emissive for deliberate lights only. Do not include any private studies or source footage.

Author an optional leaf Empty called `SiteBase` at the architectural ground datum (recommended for submerged piers, foundations and asymmetric structures). If absent, the loader takes the bounds' bottom centre. Normalization keeps this point at the blueprint origin, applies uniform scale so the highest vertex is at the target height, then applies the blueprint's yaw. Match the floor heights, stair approaches, entry clearances and walkable footprints in `src/data/hub_layout.json` rather than treating this scale as collision retargeting. The existing exterior observatory causeway remains a separate object; do not export it twice.

Named VFX markers are optional leaf Empties `Socket_<name>`, where `name` is listed under the site's `sockets` in `src/data/hub_layout.json`. For example, Rift exports can specify `Socket_Rings`, `Socket_Vortex`, `Socket_WaterfallL`, `Socket_WaterfallR` and `Socket_Lantern1` through `Socket_Lantern8`. If present, the normalized socket must be within 0.15 m of the blueprint. If absent, the effect uses the exact blueprint position. Leave out runtime rings, vortex, waterfall surfaces and crystals from the static export; these are retained as live geometry. The visual GLB never changes interaction positions, walking paths, or Rapier blockers. Walkable/blocking tuples are `[x, y, z, yawRadians, width, depth, rise, blockHeight]` in local metres, with `blockHeight = 0` for a walkable surface. The authored mesh should match these. Do not ship the synthetic test fixture as game art.

After adding/removing/replacing a model, regenerate the inventory and run `npm run bake:hub`; this updates cached direct/indirect lighting and probes from the approved replacement geometry. Artist GLBs receive probe GI rather than claiming quality-dependent kit atlas slots; the offline bake uses their diffuse material factors and embedded PBR maps are retained for the renderer. Run `node scripts/test-landmarks.mjs` and the Playwright hub gates before committing. If a catalogued model is malformed or fails validation, `window.__GAME_AUDIT__().landmarks` reports it as **rejected** and the playable build retains the existing site. A slot not in the inventory is **absent**, not a failure; the bundled build does not claim production replacements for optional unfilled slots.
