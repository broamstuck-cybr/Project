import { T } from './kit.ts'
import { shelter, glassHouse } from './roofs.ts'

const fract=(v: number)=>v-Math.floor(v)
const hash=(x: number,z: number)=>{
  const a=fract(x*.1031), b=fract(z*.1031)
  const n=a*(b+33.33)+b*(a+33.33)+a*(a+33.33)
  return fract((a+b+2*n)*(a+n))
}
const noise=(x: number,z: number)=>{
  const i=Math.floor(x), j=Math.floor(z)
  const a=fract(x),b=fract(z)
  const u=a*a*(3-2*a),v=b*b*(3-2*b)
  return (hash(i,j)*(1-u)+hash(i+1,j)*u)*(1-v)+(hash(i,j+1)*(1-u)+hash(i+1,j+1)*u)*v
}
export function rainfall(x: number,z: number) {
  return [.5,.26,.14,.065,.035].reduce((v,n,i)=>{
    const scale=[1,2.34,5.24,11.1,21][i]!
    return v+n*noise(x*.71*scale,z*.71*scale)
  },0)
}
const size=768
export const wetBounds=48
const point=new T.Vector3()
export function pavingWater(x:number,z:number) {
  const r2=x*x+z*z
  if(r2<8.48**2 || r2>23.9**2)return 0
  point.set(x,0,z)
  // WHY: Water collected in the roofless aisles persists after a coastal squall.
  if(glassHouse(point))return .075+.86*rainfall(x,z)
  if(shelter(point))return 0
  return rainfall(x,z)*T.MathUtils.smoothstep(23.9**2-r2,0,85)
}

export const pavingGLSL=/* glsl */`
float waterField(vec2 p) {
  return texture2D(wetMask,p/${wetBounds.toFixed(1)}+.5).r;
}
vec2 joints(vec2 p, float grain, out float variation, out vec2 bevel){
  vec2 pitch=vec2(1.32,.83);
  vec2 xy=p/pitch;
  xy.x+=.5*mod(floor(xy.y),2.);
  variation=hash(floor(xy));
  vec2 delta=fract(xy)-.5;
  vec2 joint=(.5-abs(delta))*pitch-.013*(grain-.38)-.006*variation;
  float aa=min(.052,.55*max(fwidth(p.x),fwidth(p.y)));
  float inset=min(joint.x,joint.y);
  bevel=(1.-smoothstep(vec2(.005),vec2(.031+aa),joint))*sign(delta);
  return vec2(1.-smoothstep(.003-aa,.012+aa,inset),smoothstep(.007-aa,.027+aa,inset));
}
`
// A generated coverage field, not a photo or surface colour. Sampling once
// instead of evaluating the same five octaves in both render passes preserves
// the pooled shape and leaves the true planar texture entirely unchanged.
let cached: T.DataTexture | undefined
export function wetMask() {
  if (cached) return cached
  const pixels=new Uint8Array(size*size)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++) {
    const u=(x+.5)*wetBounds/size-wetBounds/2
    const v=(y+.5)*wetBounds/size-wetBounds/2
    pixels[y*size+x]=Math.round(255*pavingWater(u,v))
  }
  cached=new T.DataTexture(pixels,size,size,T.RedFormat,T.UnsignedByteType)
  cached.magFilter=T.LinearFilter
  cached.minFilter=T.LinearMipmapLinearFilter
  cached.generateMipmaps=true
  cached.needsUpdate=true
  return cached
}
