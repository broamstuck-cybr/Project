import * as T from 'three'

// The CC0 Metal Plate 02 base is already dark, blue-oxidised steel (mean
// linear Y ~0.055). Keep its wear *variation* when tinting an alloy, not a
// second copy of its pigment over the art-directed base colour.
export function alloy(m:T.MeshStandardMaterial,color=0x262c38,metalness=.88,roughness=.67){
  m.color.setHex(color)
  m.metalness=metalness;m.roughness=roughness
  m.emissive.setHex(0);m.emissiveIntensity=0
  m.normalScale.setScalar(.96)
  m.userData.layer=3
  m.customProgramCacheKey=()=> 'plate-02:tempered'
  m.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
      #ifdef USE_MAP
        vec3 oxide=texture2D(map,vMapUv).rgb;
        float wear=clamp(.94+3.7*(dot(oxide,vec3(.26,.64,.10))-.055),.68,1.24);
        diffuseColor.rgb*=wear;
      #endif
    `).replace('#include <roughnessmap_fragment>',`
      float roughnessFactor=roughness;
      #ifdef USE_ROUGHNESSMAP
        float scuff=texture2D(roughnessMap,vRoughnessMapUv).g;
        roughnessFactor=clamp(roughnessFactor+.54*(scuff-.66),.225,.92);
      #endif
    `)
  }
  return m
}

// Analytic, derivative-filtered twill: weave vanishes at a distance rather
// than aliasing into stripes. No wood grain, baked highlights or self-light.
export function twill(m:T.MeshStandardMaterial,color=0x5c141c,roughness=.91,keepAuthoredMaps=false){
  m.color.setHex(color)
  m.metalness=0;m.roughness=roughness
  m.emissive.setHex(0);m.emissiveIntensity=0
  if(!keepAuthoredMaps)m.map=m.normalMap=m.aoMap=m.roughnessMap=m.metalnessMap=null
  m.userData.weave=true
  m.customProgramCacheKey=()=> 'herringbone:aged'
  m.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 loom;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      loom=uv;
    `)
    s.fragmentShader=`
      varying vec2 loom;
      float grainHash(vec2 p){
        vec3 q=fract(vec3(p.xyx)*.1031);
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float weaveWear(vec2 p){
        vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
        return mix(mix(grainHash(a),grainHash(a+vec2(1,0)),b.x),
          mix(grainHash(a+vec2(0,1)),grainHash(a+1.),b.x),b.y);
      }
    `+s.fragmentShader
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 spacing=loom*vec2(93.,151.);
      float coverage=1.-smoothstep(.22,.61,max(fwidth(spacing.x),fwidth(spacing.y)));
      vec2 twillThread=sin(6.2831853*spacing+cos(spacing.yx*2.094));
      float rub=weaveWear(loom*vec2(13.,6.))*.69+weaveWear(loom*vec2(73.,24.))*.31;
      float lint=(twillThread.x-twillThread.y)*coverage;
      float grime=1.-smoothstep(.12,.53,rub);
      diffuseColor.rgb*=mix(vec3(1.03+.12*lint),vec3(.46,.52,.54),grime);
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      normal=normalize(normal+vec3(.085*twillThread*coverage,0.));
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+.11*grime+.046*lint,.62,1.);
    `)
  }
  return m
}

// A narrow woven edge on cut fabric, not a self-lit outline. Its chain
// skips disappear below pixel size rather than sparkling during movement.
export function border(m:T.MeshStandardMaterial,mantle=false){
  twill(m,mantle?0x383435:0x473f40,.95)
  const underlying=m.onBeforeCompile.bind(m)
  m.customProgramCacheKey=()=>mantle?'worn-hem':'keeper-braid'
  m.onBeforeCompile=(s,r)=>{
    underlying(s,r)
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 sewn=vec2(loom.x,${mantle?'loom.y':'1.-loom.y'});
      float scallop=${mantle?'min(min(sewn.x,1.-sewn.x)*1.71,1.-sewn.y)':'sewn.y'};
      float u=${mantle?'(scallop<1.-sewn.y?sewn.y*21.:sewn.x*15.)':'sewn.x*16.'};
      float v=scallop*${mantle?'24.':'5.3'};
      float scale=max(fwidth(u),fwidth(v));
      float fade=1.-smoothstep(.18,.66,scale);
      vec2 braid=abs(vec2(fract(u)-.5,v-.56));
      float etched=abs(braid.x*.86+braid.y-.34);
      float outline=min(etched,min(abs(v-.117),abs(v-.937)));
      float knot=1.-smoothstep(.02,.076+.34*scale,outline);
      float silk=(.44+.56*rub)*knot*fade;
      float border=1.-smoothstep(1.,1.08+.28*scale,v);
      float press=1.-smoothstep(.001,.17,abs(v-.96));
      diffuseColor.rgb*=vec3(1.-.37*border-.38*press);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.31,.325,.34),silk);
    `).replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,.44,silk);
      metalnessFactor=mix(metalnessFactor,.67,silk);
    `)
  }
  return m
}
