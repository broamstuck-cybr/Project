import { T } from './kit.ts'
import albedo2 from '../../assets/textures/pbr/sanctuary_coast/coast_2k_pbr.webp?url'
import normal2 from '../../assets/textures/pbr/sanctuary_coast/coast_2k_normal.webp?url'
import albedo4 from '../../assets/textures/pbr/sanctuary_coast/coast_4k_pbr.webp?url'
import normal4 from '../../assets/textures/pbr/sanctuary_coast/coast_4k_normal.webp?url'

const maps = { '2K':[albedo2,normal2], '4K':[albedo4,normal4] } as const
type Resolution = keyof typeof maps
const texture = new T.TextureLoader()
const parameters = (map: T.Texture, color: boolean) => {
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.colorSpace = color ? T.SRGBColorSpace : T.NoColorSpace
  map.anisotropy = 4
  map.needsUpdate = true
  return map
}
export const coastSampler = {
  coastSRGB: { value: null as T.Texture | null },
  coastNormal: { value: null as T.Texture | null },
}
let active: Resolution | undefined
let pending: { name: Resolution; revision: number; done: Promise<void> } | undefined
let revision = 0

export function coastStatus() {
  return { detail: active, requested: pending?.name || active,
    albedo: (coastSampler.coastSRGB.value?.image as HTMLImageElement | undefined)?.width ?? 0,
    normal: (coastSampler.coastNormal.value?.image as HTMLImageElement | undefined)?.width ?? 0 }
}
export function coastDetail(name: Resolution): Promise<void> {
  if (pending?.name === name) return pending.done
  if (active === name) {
    if (pending) { revision++; pending = undefined }
    return Promise.resolve()
  }
  const current = ++revision
  const done = Promise.allSettled(maps[name].map(url=>texture.loadAsync(url))).then(result => {
    const textures = result.flatMap(item => item.status === 'fulfilled' ? [item.value] : [])
    if (current !== revision || textures.length !== 2) {
      textures.forEach(map=>map.dispose())
      if (current === revision) {
        pending = undefined
        throw Error('Coast maps unavailable')
      }
      return
    }
    const [color, normal] = textures
    coastSampler.coastSRGB.value?.dispose()
    coastSampler.coastNormal.value?.dispose()
    coastSampler.coastSRGB.value = parameters(color!,true)
    coastSampler.coastNormal.value = parameters(normal!,false)
    pending = undefined
    active = name
  })
  pending = { name, revision: current, done }
  return done
}

export const cliffPbr = `
uniform sampler2D coastSRGB, coastNormal;
vec2 mineralUV(vec2 p) { return mat2(.951,.309,-.309,.951) * p; }
struct CliffSample { vec3 color; vec3 normal; float roughness; };
CliffSample sampleCliff(vec3 wp, vec3 n, vec3 base) {
  float distanceToEye=length(cameraPosition-wp);
  float detail=1.-smoothstep(32.,72.,distanceToEye);
  float farHue=smoothstep(60.,205.,distanceToEye);
  float moss=smoothstep(.76,.891,n.y)*smoothstep(.39,.66,noise(wp.xz*.44+wp.y*.21));
  float damp=(1.-smoothstep(-11.5,-9.4,wp.y))*(.53+.47*noise(wp.xz*.64));
  vec3 rockHue=mix(vec3(.31,.249,.20),vec3(.25,.29,.31),smoothstep(.39,.70,noise(wp.xz*.18)));
  float strata=.84+.16*smoothstep(.37,.62,noise(wp.xz*.36+vec2(wp.y*2.27,0.)));
  vec3 stone=mix(rockHue,vec3(.11,.17,.068),moss*.78)*strata;
  float rough=.8-.18*damp;
  vec3 rm=n;
  if(detail>.006){
    vec3 w=pow(max(abs(n),vec3(.0002)),vec3(4.));
    w/=dot(w,vec3(1.));
    vec3 s=sign(n);
    vec3 p=wp*vec3(.48,.72,.48);
    vec2 x=vec2(-s.x*p.z,p.y), y=vec2(p.x,-s.y*p.z), z=vec2(s.z*p.x,p.y);
    vec4 al=texture(coastSRGB,mineralUV(x))*w.x+texture(coastSRGB,mineralUV(y))*w.y+
      texture(coastSRGB,mineralUV(z))*w.z;
    // Transform each tangent-normal perturbation into the world projection plane,
    // blend its detail rather than three flat basis normals across faceted corners.
    mat2 rc=mat2(.951,-.309,.309,.951);
    vec2 dx=rc*(texture(coastNormal,mineralUV(x)).xy*2.-1.);
    vec2 dy=rc*(texture(coastNormal,mineralUV(y)).xy*2.-1.);
    vec2 dz=rc*(texture(coastNormal,mineralUV(z)).xy*2.-1.);
    vec3 delta=vec3(0.,dx.y,-s.x*dx.x)*w.x+vec3(dy.x,0.,-s.y*dy.y)*w.y+
      vec3(s.z*dz.x,dz.y,0.)*w.z;
    rm=normalize(n+delta*detail*0.98);
    stone=mix(stone,al.rgb*1.31*strata,detail*.88);
    rough=mix(rough,al.a-.23*damp,detail);
  }
  stone*=mix(vec3(1.),vec3(.51,.61,.64),damp*.78);
  stone*=mix(vec3(.83),vec3(1.03),min(base*2.,vec3(1.)));
  stone=mix(stone,vec3(.19,.178,.205),farHue*.45);
  return CliffSample(stone,rm,clamp(rough,.34,.98));
}
`
