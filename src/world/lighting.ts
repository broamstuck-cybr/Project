import * as T from 'three'
import { mineralFinish } from './mineral.ts'
import { aerial } from './valley.ts'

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
  function apply(m:T.MeshStandardMaterial,mode:'stone'|'hero'|'other',rock?:T.MeshStandardMaterial){
    const original=m.onBeforeCompile.bind(m)
    const stone=mode==='stone',hero=mode==='hero'
    const plaza=stone&&m.userData.carved
    const alloy=m.userData.layer===3||m.userData.weave
    const strata=m.userData.strata===true
    const mineral=rock&&stone&&(m.userData.layer===1||plaza)
    const nap=hero&&m.userData.brushed===true
    const key=m.customProgramCacheKey()+(nap?'-brushed':'')
    m.customProgramCacheKey=()=>key+'|'+mode+(plaza?'-carved':mineral?'-masonry':strata?'-strata':'')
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
      if(mineral)mineralFinish(s,rock!,!!plaza)
      else if(stone&&!alloy&&!strata) {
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
      if(stone&&!strata){
        s.fragmentShader=aerial+s.fragmentShader.replace('#include <fog_fragment>',`
          vec3 lit=gl_FragColor.rgb;
          #include <fog_fragment>
          #ifdef FOG_EXP2
            float remote=smoothstep(16.,30.,length(site.xz));
            gl_FragColor.rgb=mix(gl_FragColor.rgb,aerialPerspective(lit,site,fogDensity),remote);
          #endif`)
      }
      s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 probe=texture(probeField,(site+vec3(7.5,.24,18.5))/vec3(15.,7.,39.)).rgb;
        vec3 bounce=probe;
        if(atlas.x>0.){
          vec2 st=atlas/atlasSize;
          bounce=mix(texture2D(bounceAtlas,st).rgb,probe,.28);
          outgoingLight+=diffuseColor.rgb*texture2D(directAtlas,st).rgb*.54;
        }
        outgoingLight+=bounced*min(bounce,vec3(1.65))*(diffuseColor.rgb*${hero||alloy?'2.6':'4.1+.28'});
        `+(hero?`
          vec3 Nw=normalize(inverseTransformDirection(normal,viewMatrix));
          vec3 Vw=normalize(cameraPosition-site);
          vec3 Rw=reflect(-Vw,Nw);
          float ndl=dot(Nw,normalize(vec3(.4,.364,-.916)));
          float steps=.86+.12*smoothstep(-.19,.03,ndl)+.12*smoothstep(.21,.58,ndl);
          float nv=clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);
          float rim=pow(1.-nv,3.8);
          float edge=smoothstep(.0,.036+.008*min(length(vViewPosition),8.),nv);
          // The metre-spaced probe volume has no directional lobes. Reconstruct
          // broad reflected openings from the actual north and south arches.
          // It all vanishes when the underlying indirect radiance is zero.
          vec3 south=normalize(vec3(-3.5,8.,20.)-site);
          vec3 north=normalize(vec3(1.,7.,-12.)-site);
          vec3 f0=mix(vec3(.04),diffuseColor.rgb,metalnessFactor);
          vec3 fresnel=f0+(max(vec3(1.-roughnessFactor),f0)-f0)*pow(1.-nv,5.);
          float cone=mix(43.,4.,roughnessFactor);
          float portals=pow(max(0.,dot(Rw,south)),.63*cone)+1.38*pow(max(0.,dot(Rw,north)),cone);
          float diffuseOpening=.26+.63*max(0.,dot(Nw,south))+.36*max(0.,dot(Nw,north));
          vec3 indirectField=bounced*min(bounce,vec3(.34))*vec3(.79,1.06,1.21);
          vec3 ambientLobe=diffuseColor.rgb*(1.-.62*metalnessFactor)*diffuseOpening*17.;
          // Brushed fabric has no hard coat; its fibres spread reflected
          // openings instead of turning every fold into a polished strip.
          vec3 specularLobe=fresnel*(${nap?'1.8+10.*portals+3.25':'5.+48.*portals+15.'}*max(0.,Rw.y));
          vec3 edgeLight=reflectedLight.indirectSpecular+reflectedLight.directSpecular+
            .27*reflectedLight.indirectDiffuse;
          outgoingLight=outgoingLight*steps+rim*edgeLight+indirectField*(ambientLobe+specularLobe);
          outgoingLight*=mix(.52,1.,edge);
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
