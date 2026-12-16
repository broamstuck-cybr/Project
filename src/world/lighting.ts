import * as T from 'three'

export async function lighting(sun:T.DirectionalLight) {
  const meta=await (await fetch('/lighting/meta.json')).json()
  async function data(name:string) {
    const response=await fetch('/lighting/'+name+'.bin')
    if(!response.ok)throw Error('Missing lighting bake')
    const raw=new Uint16Array(await response.arrayBuffer())
    const n=name==='probes'?15*7*39:meta.width*meta.height
    if(raw.length!==n*4)throw Error('Lighting buffer has wrong size')
    const t=name==='probes'?new T.Data3DTexture(raw,15,7,39):new T.DataTexture(raw,meta.width,meta.height)
    t.name=name;t.type=T.HalfFloatType;t.format=T.RGBAFormat
    t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true
    return t
  }
  const [direct,indirect,probes]=await Promise.all(['direct','indirect','probes'].map(data))
  const controls={
    bounced:{value:1},shafts:{value:1},probeField:{value:probes},directAtlas:{value:direct},bounceAtlas:{value:indirect},
    moonShadow:{value:sun.shadow.matrix},atlasSize:{value:new T.Vector2(meta.width,meta.height)}
  }
  function apply(m:T.MeshStandardMaterial,mode:'stone'|'hero'|'other'){
    const original=m.onBeforeCompile.bind(m)
    const stone=mode==='stone',hero=mode==='hero'
    const plaza=stone&&m.userData.carved
    m.customProgramCacheKey=()=>mode+(plaza?'-carved':'')
    m.onBeforeCompile=(s,r)=>{
      original(s,r)
      Object.assign(s.uniforms,controls)
      const shared='varying vec3 site; varying vec2 atlas; varying float seed;\n'
      s.vertexShader=shared+(stone?'attribute vec2 chartOrigin;\n#ifndef USE_UV1\nattribute vec2 uv1;\n#endif\n':'')+
        s.vertexShader.replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
          vec4 surfaceWorld=vec4(transformed,1.);
          #ifdef USE_INSTANCING
            surfaceWorld=instanceMatrix*surfaceWorld;
          #endif
          site=(modelMatrix*surfaceWorld).xyz;
          atlas=`+(stone?'chartOrigin+uv1':'vec2(-1.)')+`;
          seed=0.;
          #ifdef USE_INSTANCING
            seed=fract(dot(instanceMatrix[3].xz,vec2(.175,.426)));
          #endif`)
      s.fragmentShader=shared+`
        uniform float bounced,shafts;
        uniform mat4 moonShadow;
        uniform highp sampler3D probeField;
        uniform sampler2D directAtlas,bounceAtlas;
        uniform vec2 atlasSize;
        float jitter(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.00584))));}
        `+s.fragmentShader
      if(stone) {
        s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
          // sRGB is decoded by the sampler. Keep specular and occlusion in their linear maps.
          vec3 base=${plaza?'texture2D(map,site.xz*.206+vec2(.12,.21)).rgb*1.68':'texture2D(map,vMapUv+seed).rgb'};
          vec2 q=vec2(vMapUv.x,vMapUv.y);
          float fx=texture2D(roughnessMap,q*2.36+seed).r;
          float tiny=texture2D(roughnessMap,q*8.46+seed).r;
          vec2 edge=min(q,1.-q);
          float joint=smoothstep(.001,.025,min(edge.x,edge.y)+(.65-tiny)*.021);
          float grit=texture2D(roughnessMap,site.xz*.24+site.y*.024).r;
          float foot=clamp((site.z-6.5)*.29,0.,1.41);
          float moss=(1.-smoothstep(.0,1.2,abs(site.y-foot)))*smoothstep(2.86,5.12,abs(site.x))*smoothstep(.5,.81,grit);
          float soot=1.-smoothstep(.34,1.24,distance(abs(site.xz),vec2(3.57,5.1)));
          float drip=texture2D(roughnessMap,vec2(site.x+site.z,site.y*.053)).r;
          float wet=clamp(.86-smoothstep(.02,1.6,site.y-foot)+.47*(1.-drip)+(.72-grit)*1.25,0.,1.);
          // Scalar variation comes from weather and surface finish, not baked illumination.
          float patina=texture2D(roughnessMap,site.xz*.45+vec2(.15,.75)*site.y).r;
          vec3 pigment=mix(vec3(.15),base,.34)*clamp(.68+.49*patina+.65*(tiny-fx),.54,1.49);
          pigment*=mix(vec3(.57,.63,.66),vec3(1.1),smoothstep(.4,.8,drip));
          diffuseColor.rgb*=pigment*(.49+.51*joint)*(1.-.49*soot)*(1.-.24*wet);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.051,.094,.019),moss*.84);
        `).replace('#include <metalnessmap_fragment>',`
          roughnessFactor=clamp(roughnessFactor*(.91+seed*.19)-wet*.139+(fx-.75)*.35,.195,1.);
          #include <metalnessmap_fragment>`)
          .replace('normal = normalize( tbn * mapN );',`
            vec2 lip=(smoothstep(vec2(.0),vec2(.023),edge)-1.)*sign(.5-q);
            mapN.xy+=lip*(.4+.55*tiny);
            normal=normalize(tbn*mapN);`)
      }
      s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 probe=texture(probeField,(site+vec3(7.5,.24,18.5))/vec3(15.,7.,39.)).rgb;
        vec3 bounce=probe;
        if(atlas.x>0.){
          vec2 st=atlas/atlasSize;
          bounce=mix(texture2D(bounceAtlas,st).rgb,probe,.28);
          outgoingLight+=diffuseColor.rgb*texture2D(directAtlas,st).rgb*.54;
        }
        outgoingLight+=bounced*min(bounce,vec3(1.65))*(diffuseColor.rgb*4.1+.28);
        `+(hero?`
          float ndl=dot(normal,normalize(mat3(viewMatrix)*vec3(.4,.364,-.916)));
          float steps=.71+.22*smoothstep(-.19,-.14,ndl)+.26*smoothstep(.39,.46,ndl);
          float nv=clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);
          float rim=pow(1.-nv,3.8);
          float edge=smoothstep(.0,.036+.008*min(length(vViewPosition),8.),nv);
          vec3 edgeColor=mix(vec3(.08,.56,1.12),vec3(.99,.45,.12),smoothstep(.25,.92,normal.x));
          outgoingLight=outgoingLight*steps+vec3(.092,.14,.241)*pow(max(0.,dot(normal,normalize(vec3(-.44,.62,.58)))),8.)+rim*edgeColor*1.24+vec3(.011,.016,.029);
          outgoingLight*=mix(.19,1.,edge);
        `:'')+`
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0 && defined(SHADOWMAP_TYPE_PCF)
          if(shafts>.5){
            vec3 ray=site-cameraPosition;
            float lit=0.;
            for(int j=0;j<9;j++){
              vec3 p=cameraPosition+ray*(float(j)+jitter(gl_FragCoord.xy))/9.;
              vec4 sm=moonShadow*vec4(p,1.);
              vec3 uvw=sm.xyz/sm.w;
              float visible=texture(directionalShadowMap[0],uvw);
              lit+=visible*exp(-max(0.,p.y)*.33);
            }
            outgoingLight+=vec3(.041,.094,.172)*lit*.111*min(1.,length(ray)*.058);
          }
        #endif
        outgoingLight=clamp(outgoingLight,vec3(.0001),vec3(32.));
        #include <opaque_fragment>`)
    }
  }
  return {controls,apply,meta}
}
export type Lighting=Awaited<ReturnType<typeof lighting>>
