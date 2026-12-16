# 06 · GLSL, post-processing and PBR

Use the pmndrs `postprocessing` package. [The pipeline](../src/postfx.ts) is the reference for the verification scene. The following requirements also apply to production shaders.

## Linear HDR and post-processing

1. Set the renderer to `NoToneMapping`, sRGB output and hardware antialiasing off. Use `EffectComposer` with a half-float buffer and depth. Render the scene once through its `RenderPass`. Keep lighting, AO, shafts and bloom in linear HDR.
2. Use `BloomEffect` with a luminance threshold above diffuse white. Start at 1.15, smoothing 0.08, intensity 0.35. Enforce eligibility with its `SelectiveBloomEffect` subclass. Ignore the background. Select only emissive submeshes or masked regions of eyes, weapon accents and lantern cores. Leave the selection empty in material tests. Specular peaks can cross the threshold, so a threshold alone cannot enforce this rule.
3. Apply `ToneMappingEffect` with `ToneMappingMode.ACES_FILMIC` exactly once. Follow with `SMAAEffect` and a restrained `VignetteEffect`. Wait for SMAA lookup textures before recording a frame. Encode sRGB once at the output. Do not mix Three.js example passes into the composer.
4. Resize render targets with the viewport. Dispose the composer when replacing the scene. Check highlights with bloom off and on under both HDRIs. Reject halos on stone, sky or wet metal.

## Surface shaders

- Blend a base tangent-space normal with a second, finer sample at 4–8 times the UV frequency. Decode each to signed XYZ, scale XY strength, normalize, then use reoriented normal mapping. Fade the detail weight with distance or pixel footprint. Transform the result by the tangent frame once. A flat detail sample must leave the base unchanged.

```glsl
vec3 blendDetail(vec3 base, vec3 detail) {
    vec3 t = base + vec3(0.0, 0.0, 1.0);
    vec3 u = detail * vec3(-1.0, -1.0, 1.0);
    return normalize(t * dot(t, u) / max(t.z, 1e-5) - u);
}
```

- Use a wetness mask for puddles. Smooth the underlying normals, add restrained ripple detail and lower roughness locally. Use the PMREM reflection at the matching roughness. Weight water reflection with Schlick Fresnel, `0.02 + 0.98 * pow(1.0 - clamp(dot(N,V),0.0,1.0),5.0)`. Use unit vectors in the same space. Conserve energy when mixing the substrate and reflective layer. Avoid adding a second reflection on top of the same PBR lobe.
- Apply AO to indirect illumination once. Check corners against open surfaces and avoid multiplying baked occlusion into albedo.

## Light shafts and draw cost

- Integrate volumetric scattering at reduced resolution up to the opaque scene depth. Reconstruct distance from the correct projection, sample shadow visibility, attenuate with transmittance, and depth-filter the upsample before bloom. Test with the light occluded and outside the frustum. Reduce steps or disable shafts first when GPU time exceeds budget.
- Group repeated static props by geometry, material, and spatial cell in `InstancedMesh`. Cull cells against the camera frustum and a squared distance limit with hysteresis. Compact visible instances into the active count if per-instance culling is needed. Refresh instance buffers and bounds after transforms change. Compare draw calls and GPU time on the same camera path.
