/*
WebGL adaptations for the Sanctuary's weather, water and brass.
kaze-mio/UnityGenshinToonShader af8f00c7a0cac455b308238576b344df7ed1cc1f
Gaolingx/GenshinCelShaderURP de973d8d7dd796fc48030497db1893b3626a3559

MIT License

Copyright (c) 2023 风澪瑟
Copyright (c) 2023 Gaolingx

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
// ToonForwardPass.GetShadow + GetShadowColor. Evaluate the ramp analytically
// in linear light. Cloud density takes the place of an authored AO channel.
float coastalShadow(float cosine, float access, float edge, float softness) {
    float halfLambert = .5 * cosine + .5;
    float shade = clamp(2. * halfLambert * access, 0., 1.);
    shade = mix(shade, 1., smoothstep(.87, .93, access));
    return smoothstep(edge - softness, edge, shade);
}

// GetSpecular's nonmetallic branch, integrated over a pixel to avoid spark
// crawl on sheets of falling water and the distant sea.
float waterGlint(vec3 N, vec3 V, vec3 L, float gloss, float power) {
    vec3 H = L + V;
    float alignment = max(0., dot(N, H) * inversesqrt(max(1.e-6, dot(H,H))));
    float lobe = pow(min(1., alignment), power);
    float width = clamp(fwidth(lobe) * .65, .035, .38);
    return smoothstep(1.1 - width, 1.1 + width, gloss + lobe);
}

// AvatarSpecularHelper.metalics. Keep the two responses but obtain the
// incident radiance from real reflection probes in place of a metal matcap.
vec3 burnishedEdge(float ndoth, float gloss, float shade, vec3 incident) {
    float lobe = clamp(pow(clamp(ndoth,.001,1.), 104.) * 1.5, 0., 1.);
    float aa = clamp(fwidth(lobe), .03, .35);
    vec3 tight = mix(incident * gloss * lobe, vec3(1.68,1.19,.66),
                     smoothstep(.78-aa,.78+aa,lobe));
    return .5 * tight * mix(1.,.13,shade);
}

// Gaolingx, AvatarShaderUtils.CalculateGI. Use the local six-lobe field for thin leaves.
vec3 leafBounce(vec3 tint, vec3 irradiance, float aperture, float saturation) {
    float grey = dot(irradiance, vec3(.3,.59,.11));
    return aperture * mix(vec3(1.), tint, saturation) * mix(vec3(grey), irradiance, saturation);
}
