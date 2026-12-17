import type { MeshStandardMaterial,WebGLProgramParametersWithUniforms } from 'three'

// A metre-scale mineral sample is independent of the cut-block UVs. In particular,
// the wall set's nearly uniform roughness is not a source of random crack masks.
export function mineralFinish(s:WebGLProgramParametersWithUniforms,rock:MeshStandardMaterial,slab:boolean){
  Object.assign(s.uniforms,{
    strata:{value:rock.map},grainNormal:{value:rock.normalMap},deposit:{value:rock.roughnessMap}
  })
  s.fragmentShader=`
    uniform sampler2D strata,grainNormal,deposit;
    ${slab?'#define WALKABLE_SLATE':''}
  `+s.fragmentShader
  s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
    vec3 slope=abs(inverseTransformDirection(normalize(vNormal),viewMatrix));
    vec2 plane=slope.y>max(slope.x,slope.z)?site.xz:(slope.x>slope.z?site.zy:site.xy);
    vec2 q=vMapUv;
    vec2 edge=min(q,1.-q);
    float rimDistance=min(edge.x,edge.y);
    vec2 uvRock=mat2(.83,-.47,.47,.83)*plane*.49+vec2(.11,.55)*seed;
    vec3 grain=texture2D(strata,uvRock).rgb;
    vec3 chips=texture2D(strata,uvRock*4.71+.11).rgb;
    float fineBand=1.-smoothstep(.5,1.3,length(fwidth(uvRock))*256.);
    float matrixTone=dot(grain,vec3(.38,.48,.14));
    float silica=clamp((chips.r-.14)*3.9,-.6,.75);
    float flecks=texture2D(deposit,uvRock*2.52).g;
    float lamina=texture2D(deposit,plane*vec2(.27,1.12)+vec2(.2,.42)*seed).g;
    float runs=texture2D(strata,vec2(site.x+site.z,site.y*.158)*.93).g;
    float yAbove=abs(site.y-clamp((site.z-6.5)*.29,0.,1.41));
    float sill=1.-smoothstep(.015,.49,yAbove);
    float seat=1.-smoothstep(.42,1.3,length(abs(site.xz)-vec2(3.57,5.08)));
    float bank=max(smoothstep(2.8,4.9,abs(site.x)),seat);
    float chipped=1.-smoothstep(.006,.055,rimDistance+silica*.047);
    float joint=smoothstep(.002,.033,rimDistance+silica*.018);
    float fissure=1.-smoothstep(.021,.092,matrixTone);
    float seam=clamp(1.-joint+.54*chipped+.75*fissure,0.,1.);
    float seep=smoothstep(.082,.26,runs)*(1.-slope.y);
    float damp=clamp(.22+.65*sill+.32*seep+.94*(.82-lamina)+.28*seam,0.,1.);
    float growth=clamp(sill*bank+.5*seam+.19*seep+.16*slope.y,0.,1.);
    float lichen=smoothstep(.62,.95,growth)*smoothstep(.01,.18,grain.g-grain.b+.46*silica);
    float oxide=seat*seep*smoothstep(.03,.13,runs-.15*matrixTone);
    float broken=clamp(.42+2.62*matrixTone+silica*.28+1.23*(flecks-.78),.25,1.65);
    vec3 ca=texture2D(map,vMapUv+seed).rgb;
    #ifdef WALKABLE_SLATE
      // This island-aligned engraving is albedo only; the wet footprint belongs
      // to the world. Keep grit in joints, not on the centre combat lane.
      ca=texture2D(map,site.xz*.206+vec2(.12,.21)).rgb*1.62;
      lichen*=bank;
    #endif
    vec3 pigment=mix(vec3(.148),ca,.51)*broken;
    pigment*=mix(vec3(.81,.9,1.),vec3(1.19,1.13,.99),smoothstep(.72,.9,lamina));
    pigment*=1.-.32*damp-.24*seam;
    pigment+=vec3(.086,.084,.073)*chipped*smoothstep(.13,.39,silica);
    pigment=mix(pigment,vec3(.164,.078,.041),oxide*.58);
    pigment=mix(pigment,vec3(.13,.213,.033)*(.82+silica),lichen*.85);
    diffuseColor.rgb*=pigment*(.40+.6*joint);
  `).replace('#include <metalnessmap_fragment>',`
    #ifdef WALKABLE_SLATE
      roughnessFactor=clamp(.624-.258*damp+(.796-flecks)*1.12+seed*.081+seam*.16,.22,.84);
    #else
      roughnessFactor=clamp(.79-.36*damp+(.79-flecks)*1.26+lichen*.135,.24,.91);
    #endif
    #include <metalnessmap_fragment>
  `).replace('normal = normalize( tbn * mapN );',`
    vec2 lip=(smoothstep(vec2(.0),vec2(.034),edge)-1.)*sign(.5-q);
    mapN.xy+=lip*(.29+.47*chipped);
    vec3 strataN=texture2D(grainNormal,uvRock).xyz*2.-1.;
    vec2 chipsN=texture2D(grainNormal,uvRock*4.71+.11).xy*2.-1.;
    mat3 mineralTangent=getTangentFrame(-vViewPosition,normal,uvRock);
    vec2 etched=strataN.xy*(1.43+.37*chipped)+chipsN*(.17+.36*fineBand);
    #ifdef WALKABLE_SLATE
      etched*=.43;
    #endif
    normal=normalize(tbn*mapN+mineralTangent*vec3(etched,0.));
  `)
}
