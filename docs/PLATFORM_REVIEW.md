# Coastal Sanctuary · measured look-dev review

These rounds use real scene buffers. Patches alter the geometry, material response, camera or lighting in the game. Reference plates and motion clips are never bound by the renderer, and composite sheets stay under the ignored QA cache.

| Pass | Visual checkpoint | Review and change |
| --- | --- | --- |
| 1 | Same 3.75 s coast camera as the playable baseline | Triplanar rock seams, normal relief, ledge colour and wet waterline. A fixed near crop went from 2.02 to 6.55 luma high-pass RMS; a second near crop from 1.49 to 6.68. Baseline movie decode and scaling affect these estimates. The offshore shapes and white wave bands were still too regular. |
| 2 | Same coast, unchanged exposure; new stage camera draw pass | Replace the repetitive white strokes with geometric-normal/Fresnel waves. Make capillary margins narrow and translucent and keep a single true planar render even when only a peripheral puddle is visible. The new hero terrace restores contact shadow and reflection; the sharp, pink horizon still competes with the faces. |
| 3 | Coast lens locked; deliberately reframe the gold composition | Sculpt solid lofted offshore silhouettes in three depth bands. Keep the near-cliff texture RMS about 6.5; open sea median luma dropped from 121 to 94. Move heroes to roughly x=34%/45% (previously 42%/58%) and gate to y=37% (from ~46%). Replace two separate neon lines with one tapering split comet. Reference is closer to y=29%, and the plaza architecture is still visibly simpler. |
| Studio A/B | Same model, pose, exposure and lens | Keep a physically separate blue-hour terrace and genuine shadow/reflection beneath two live rigs. Place amber apertures spatially and suppress crisp lamp rectangles in the main inspection view. Both figures have much quieter backgrounds. This improves presentation, not the sculpted anatomy. |

Color and contrast measurements are diagnostics, not a global aesthetic score. The exact approved Roxie turnaround is available privately. The exact Gus turnaround was missing; the unrelated helmeted concept was not used as its replacement. Six motion clips provided 36 private 1 fps checkpoints. They inform camera pacing, shoulder weight, cloth follow-through, material scale and atmosphere, not asset provenance.

**Remaining work:** approve or supply actual sculpted Roxie and Gus files; validate cloth and shoulder deformation against the motion targets; author native landmark replacements with the correct platforms and VFX sockets. The current campaign is the existing plaza prototype. Do not label the integrated platform as production art parity.
