import { T } from './kit.ts'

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
const size=512
export const wetBounds=32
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
    pixels[y*size+x]=Math.round(255*rainfall(u,v))
  }
  cached=new T.DataTexture(pixels,size,size,T.RedFormat,T.UnsignedByteType)
  cached.magFilter=T.LinearFilter
  cached.minFilter=T.LinearMipmapLinearFilter
  cached.generateMipmaps=true
  cached.needsUpdate=true
  return cached
}
