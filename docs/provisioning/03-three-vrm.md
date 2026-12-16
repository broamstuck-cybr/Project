# 03 · Three.js and VRM

Starter guide. Use one Three.js version across modules. Register VRMLoaderPlugin on GLTFLoader before parsing a VRM. Check the parsed VRM object and required humanoid bones before mounting.

- Define model scale in meters. Keep a single root transform for locomotion. Apply model orientation corrections once at import.
- Advance the animation mixer before the VRM update. Verify pose, expressions and secondary motion at close range and from the back.
- Share reusable GPU resources. Release unique materials, textures, skeletons and animation bindings when unloading. Follow [the asset guide](../../skills/07-asset-texture-pipeline.md) for all world surfaces.
