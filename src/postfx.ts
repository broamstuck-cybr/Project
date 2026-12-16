import { Uniform, HalfFloatType, NoToneMapping, SRGBColorSpace, type EventDispatcher, type Camera, type Scene, type WebGLRenderer } from 'three'
import {
  BlendFunction, Effect, EffectComposer, EffectPass, RenderPass, SelectiveBloomEffect, SMAAEffect,
  ToneMappingEffect, ToneMappingMode, VignetteEffect,
} from 'postprocessing'

export function createPipeline(renderer: WebGLRenderer, scene: Scene, camera: Camera) {
  renderer.toneMapping = NoToneMapping
  renderer.outputColorSpace = SRGBColorSpace
  const composer = new EffectComposer(renderer, { frameBufferType: HalfFloatType })
  // The masked BloomEffect subclass excludes bright reflections. The proof has no emitters.
  const bloom = new SelectiveBloomEffect(scene, camera, {
    blendFunction: BlendFunction.ADD, luminanceThreshold: 1.15, luminanceSmoothing: 0.08, intensity: 0.35, mipmapBlur: true, levels: 5,
  })
  bloom.ignoreBackground = true
  const tone = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC })
  // v6 emits load after both lookup images decode, but only declares change.
  const smaa = new SMAAEffect() as SMAAEffect & EventDispatcher<{ load: unknown }>
  const ready = new Promise<void>(resolve => smaa.addEventListener('load', () => resolve()))
  const vignette = new VignetteEffect({ darkness: 0.12, offset: 0.16 })
  composer.addPass(new RenderPass(scene, camera))
  composer.addPass(new EffectPass(camera, bloom))
  const shoulder=new Effect('Shoulder',`
    void mainImage(const in vec4 color,const in vec2 uv,out vec4 outColor){
      vec3 c=clamp(color.rgb,vec3(0.),vec3(36.));
      float f=max(c.r,max(c.g,c.b));
      c*=f>1.4?(1.4+log(1.+.78*(f-1.4)))/max(f,.001):1.;
      outColor=vec4(c,color.a);
    }`)
  const sharpness=new Uniform(.19)
  const sharpen=new Effect('Sharpness',`
    uniform float clarity;
    void mainImage(const in vec4 color,const in vec2 uv,out vec4 outColor){
      vec2 dx=vec2(texelSize.x,0.),dy=vec2(0.,texelSize.y);
      vec3 avg=(texture2D(inputBuffer,uv+dx).rgb+texture2D(inputBuffer,uv-dx).rgb+
        texture2D(inputBuffer,uv+dy).rgb+texture2D(inputBuffer,uv-dy).rgb)*.25;
      outColor=vec4(max(vec3(0.),color.rgb+clarity*(color.rgb-avg)),color.a);
    }`,{uniforms:new Map([['clarity',sharpness]])})
  composer.addPass(new EffectPass(camera, shoulder,tone))
  composer.addPass(new EffectPass(camera, smaa, vignette))
  composer.addPass(new EffectPass(camera,sharpen))
  return { composer, bloom, ready,sharpness }
}
