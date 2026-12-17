# Coastal architecture kit

Use metres, glTF Y up and a bottom-centre origin. Author fluted columns, stepped capitals, arches, balustrades, dome ribs, brass lanterns, café braces, bonsai and parasols as reusable modules. Preserve negative space, silhouette, bevels and contact with the support. Check both street and aerial views against the measured drawings.

Use headless Blender (`blender --background --python`) to pack and validate glTF 2.0 binary modules for Three.js WebGL2 and Godot 4.4+. If unavailable, export procedural BufferGeometry to GLB. Supply LOD0 and LOD1, flat diffuse base colour, linear packed occlusion/roughness/metallic and padded, non-overlapping UV2 charts. Check unit scale, transforms, seams, normals, bounds and draw calls after reimport. Batch repeated parts by material and visibility zone.

Keep placements and dimensions in `src/data/hub_layout.json`. Keep roster, stages and settings in portable `roster.json`, `stages.json` and `settings_schema.json` under the same directory. Exclude references, source footage and APK files from the build.
