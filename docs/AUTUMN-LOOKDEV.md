# Copper leaves and matching Sanctuary lighting

The near autumn canopy uses folded 3D leaf blades. Existing projected-size LOD buckets keep the mid and far silhouettes; the baker uses the detailed caster at a fixed world position. The autumn copper pigment is shared through vertex instance metadata. Flowers keep their original classifier inputs. The sky and shoreline shaders are unchanged.

Pack-only check: `node scripts/test-autumn-bake-pack.mjs`. The current native input is written to `.cache/hub-bake/.cache/pass.bin`; the legacy control is separate. This verifies identical lamp and atlas chart records and the expected triangle delta.

To regenerate in a disposable checkout: `OMP_NUM_THREADS=4 node tools/hub/bake.mjs --spp 96 --bounces 5`. Treat direct.bin, indirect.bin, probes.bin, rooms.bin and meta.json as one set. Do not replace a single file or revert the leaf defaults independently.
