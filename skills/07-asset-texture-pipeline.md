# 07 · Asset and texture pipeline

## Import and provenance

- Fetch the selected 2K files via [Poly Haven’s API](https://polyhaven.com/our-api) using [the fetcher](../scripts/fetch-assets.mjs). Keep the source URL, original byte count and MD5, license, conversion notes, output dimensions, byte count and SHA-256 in [the manifest](../assets/manifest.json). Respect the [CC0 asset license](https://polyhaven.com/license).
- Use Sharp to decode the full PNG source, preserve native size and UV registration, and encode albedo as high-quality WebP, OpenGL normals as lossless WebP and scalar data as single-channel PNG. Reject placeholders, constant channels, truncated files and mismatched checksums. Inspect diffuse maps under neutral light for baked highlights, cast shadows and color clipping. Review the grade of any adapted base color.
- Keep authored roughness and normals as primary inputs. If extra detail is needed, work from a documented height or mask source with wrapping edges. Preserve normal length, filtered roughness and a neutral fallback at distance. Register every derived file before use.

## Binding rules

| Input | Three.js handling |
| --- | --- |
| Radiance HDR | Load via HDRLoader in linear space. Use PMREMGenerator.fromEquirectangular and assign the target texture to scene.environment. |
| Albedo | Set SRGBColorSpace. Lighting operates on decoded linear values. |
| OpenGL normal | Set NoColorSpace. Use tangent-space XYZ and a positive green axis. |
| Roughness, AO and metalness | Set NoColorSpace. Keep values linear. Verify the green, red and blue sample channels respectively and the UV set for AO. |

Precompute the PMREM once per environment change. Dispose the source when it is no longer needed, retain the render target while in use, then dispose the old target and generator. Never apply display gamma or ACES to an HDRI before prefiltering.

Every visible standard PBR surface must have albedo, normal, roughness and AO textures. Bind metalness for mixed metal and oxide surfaces. Raw untextured `MeshStandardMaterial` surfaces are forbidden. Check the UV layout, tangent continuity and sampling scale under both lights.

## Release checks

Run `npm run assets:verify` offline. Require an exact match between registered and on-disk files. Build and run `npm run qa`. Track manifest paths actually bound to rendered materials and active environment targets. Fetching or preloading a URL earns no coverage. Require `unusedManifestAssets === 0` across the complete runtime test route, print missing paths on failure, and inspect each swatch for usable contrast.
