# Skill 02 — 360° World & Afterlight-Grade Lighting Look-Dev

## Objective
Build a full 360° multi-level 3D environment where every cardinal direction (including the 180° reverse view behind spawn) has photorealistic surface relief, grazing shadows, indirect bounce light, and dynamic reflections.

## Non-Negotiable Technical Rules
1. **True 360° Multi-Level Architecture**:
   - Terraced weathered stone, ruined arches, cliffs, distant 3D mountain silhouettes for real parallax in all 360° directions.
   - FORBIDDEN: flat rectangular corridor floors, repeated symmetrical pillar rows, stretched 2D sky/mountain backdrop planes.
2. **Grazing Key Light (15°–25° Elevation) + Real Shadows**:
   - Place the primary moon/sun `DirectionalLight` at a low grazing angle cutting through broken arches, stone railings, or ruined pillars so crisp patterned shadows slice across the floor and maximize Normal Map relief.
   - Enable `PCFSoftShadowMap` (min 2048x2048) with tuned bias. NEVER paste fake dark circles under characters.
3. **Hybrid Global Illumination (Baked AO / Light Probes)**:
   - Precompute or bake static Ambient Occlusion / bounced indirect light (lightmaps or dense light probes in `tools/bake-lighting/`) so shadowed corners pick up subtle cool moonlight and warm brazier bounce instead of crushing to flat black.
4. **Dual-Scale PBR Surfaces (Zero Plastic Look)**:
   - All albedo textures MUST be flat, evenly lit diffuse with ZERO baked shine or shadows.
   - Blend base albedo + high-frequency **Detail Normal & Roughness Map** + world-space **Contextual Weathering** (dampness in cracks, moss/ash near wall bases and steps) so zero tiling repetition is visible.
   - Shallow rainwater puddles MUST render dynamic reflections (Planar reflection camera or Fresnel + ripple normal shader) that shift as the camera moves.
5. **Dense Instanced Micro-Clutter (`InstancedMesh`)**:
   - Scatter distance-culled debris (stone chips, cracked tiles, fallen weapons, torn banners, hanging chains, drifting embers/dust motes) near pillars, stairs, and edges so no square meter looks barren.
6. **Default-ON Post-Processing & Debug HUD**:
   - ACES Filmic Tone Mapping, Selective Bloom, Volumetric Light Shafts / Atmospheric Depth Fog, and subtle Vignette ON by default.
   - Provide `F1` Debug HUD with native pixel dimensions, FPS, draw calls, and live toggles for Shadows, Bounced Light, Bloom, Reflections, and Fog.
