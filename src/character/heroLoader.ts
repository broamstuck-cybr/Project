import { secondaryMotion } from './secondaryMotion.ts'
import { tailor } from './regalia.ts'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { VRM } from '@pixiv/three-vrm'
import { modelCatalog, readModelFile } from '../hub/modelCatalog.ts'
import { heroMotion, indexRig, relaxArms, states } from './heroMotion.ts'
import type { State, Take } from './heroMotion.ts'

import type { Member as HeroName } from '../hub/company.ts'
import { validateModelBytes } from '../hub/modelPolicy.ts'
type Connect = (material: T.MeshStandardMaterial, probe: number) => void
type AssetReader = {
  modelCatalog: () => Promise<ReadonlySet<string>>
  readModelFile: (key: string) => Promise<ArrayBuffer>
}

const production = { modelCatalog, readModelFile }
const limits = {
  skin: [0.52, 0.60], eye: [0.22, 0.32], hair: [0.55, 0.72],
  cloth: [0.85, 0.95], satin: [0.72, 0.88], leather: [0.65, 0.80],
  metal: [0.30, 0.45], brass: [0.28, 0.38],
} as const
type Surface = keyof typeof limits | 'atlas' | 'emitter' | 'untagged'
export function heroSurface(m: T.Material): Surface {
  const tag = m.userData.sanctuarySurface
  if (typeof tag === 'string' && (Object.hasOwn(limits, tag) || tag === 'atlas' || tag === 'emitter'))
    return tag as Surface
  const label = m.name.toLowerCase().replace(/[._-]/g, ' ')
  if (/^(?:rune|crystal|cyan crystal)$/.test(label)) return 'emitter'
  if (/\b(?:cornea|eyeball|iris|eye|eyes)\b/.test(label)) return 'eye'
  if (/\b(?:skin|face)\b/.test(label)) return 'skin'
  if (/\b(?:hair|bangs|ponytail)\b/.test(label)) return 'hair'
  if (/\b(?:leather|boot|glove)\b/.test(label)) return 'leather'
  if (/\b(?:filigree|champagne|brass)\b/.test(label)) return 'brass'
  if (/\b(?:armor|armour|metal|silver|gold|bronze|steel)\b/.test(label)) return 'metal'
  if (/\b(?:satin|silk)\b/.test(label)) return 'satin'
  if (/\b(?:cloth|fabric|coat|ribbon|scarf|linen)\b/.test(label)) return 'cloth'
  return 'untagged'
}
const heroKey = /* glsl */`
  vec3 heroView = normalize(vViewPosition);
  float heroEdge = 1. - clamp(dot(normal, heroView), 0., 1.);
  #if NUM_DIR_LIGHTS > 0
    vec3 heroLight = directionalLights[0].direction;
    vec3 heroSunRaw = directionalLights[0].color;
    float heroShadowFactor = 1.;
    #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
      DirectionalLightShadow heroShadow = directionalLightShadows[0];
      if (receiveShadow) heroShadowFactor = getShadow(directionalShadowMap[0], heroShadow.shadowMapSize,
        heroShadow.shadowIntensity, heroShadow.shadowBias, heroShadow.shadowRadius, vDirectionalShadowCoord[0]);
    #endif
    vec3 heroSun = heroSunRaw * heroShadowFactor;
  #endif`

const skinLight = /* glsl */`
  ${heroKey}
  float heroFresnel = pow(heroEdge, 4.);
  reflectedLight.directSpecular *= .79 + .16 * heroGrain;
  reflectedLight.indirectSpecular *= .83 + .12 * heroGrain + .28 * heroFresnel;
  #if NUM_DIR_LIGHTS > 0
    float heroNdotL = dot(normal, heroLight);
    float heroWrap = max(0., (heroNdotL + .46) / 1.46 - max(0., heroNdotL));
    float terminator = 1. - smoothstep(.02, .43, abs(heroNdotL + .045));
    float transmission = smoothstep(.06, .76, -heroNdotL) * pow(heroEdge, 1.65);
    vec3 scatter = mix(vec3(1.,.29,.19), vec3(1.,.69,.48), smoothstep(-.3,.15,heroNdotL));
    vec3 sssSun = heroSunRaw * mix(.65, 1., heroShadowFactor);
    reflectedLight.indirectDiffuse += diffuseColor.rgb *
      (sssSun * scatter * (.12 * heroWrap + .052 * terminator) + heroSunRaw * vec3(1.,.24,.12) * .19 * transmission);
    reflectedLight.directSpecular += heroSun * (.019 + .004 * heroGrain) * heroFresnel * max(0.,heroNdotL);
  #endif`

const hairLight = /* glsl */`
  ${heroKey}
  #if NUM_DIR_LIGHTS > 0
    vec3 hairUp = mat3(viewMatrix) * vec3(0.,1.,0.);
    vec3 hairAxis = dFdx(vViewPosition) * dFdy(vUv.x) - dFdy(vViewPosition) * dFdx(vUv.x);
    if (dot(hairAxis,hairAxis) < 1.e-18) hairAxis = hairUp;
    hairAxis *= dot(hairAxis,hairUp) < 0. ? -1. : 1.;
    vec3 hairProjected = hairAxis - normal * dot(hairAxis,normal);
    vec3 hairFallback = abs(normal.y) < .95 ? vec3(0.,1.,0.) : vec3(1.,0.,0.);
    if (dot(hairProjected,hairProjected) < 1.e-18)
      hairProjected = hairFallback - normal * dot(hairFallback,normal);
    vec3 hairT = normalize(hairProjected);
    vec3 hairH = normalize(heroLight + heroView + vec3(0.,0.,1.e-6));
    float strandPhase = vUv.x * 1870. + 2.7 * sin(vUv.y * 32.);
    float strandNoise = sin(strandPhase) * (1. - smoothstep(.7,3.,fwidth(strandPhase)));
    float tangentH = dot(hairT,hairH) + .034 * strandNoise;
    float primary = pow(max(0.,1. - (tangentH - .12) * (tangentH - .12)), 48.);
    float secondary = pow(max(0.,1. - (tangentH + .21) * (tangentH + .21)), 14.);
    vec3 fiber = vec3(.079,.093,.114) * primary + vec3(.064,.036,.019) * secondary;
    reflectedLight.directSpecular += heroSun * fiber * (.91 + .22 * strandNoise) *
      smoothstep(-.12,.46,dot(normal,heroLight));
    reflectedLight.indirectSpecular += reflectedLight.indirectDiffuse * pow(heroEdge,3.2) * .13;
  #endif`

const eyeLight = /* glsl */`
  ${heroKey}
  reflectedLight.indirectSpecular += (.055 + reflectedLight.indirectDiffuse * .19) * pow(heroEdge,3.);
  #if NUM_DIR_LIGHTS > 0
    vec3 eyeH = normalize(heroLight + heroView + vec3(0.,0.,1.e-6));
    vec3 fillH = normalize(heroView + vec3(-.32,-.23,.92));
    float catchlight = pow(clamp(dot(normal,eyeH),0.,1.), 285.);
    float fill = pow(clamp(dot(normal,fillH),0.,1.), 460.);
    reflectedLight.directSpecular += heroSun * catchlight * .48;
    reflectedLight.indirectSpecular += vec3(1.,.64,.37) * fill * (.09 + .25 * reflectedLight.indirectDiffuse);
  #endif`

function heroDetail(type: Surface, pairedIris: boolean, range?: readonly [number,number]) {
  if (type === 'eye') return pairedIris ? /* glsl */`
    vec2 iris = vec2(fract(vUv.x * 2.),vUv.y) - .5;
    float radius = length(iris);
    float aa = min(.055, .5 * fwidth(radius));
    diffuseColor.rgb *= 1. - .41 * smoothstep(.19-aa,.245+aa,radius);` : ''
  if (type === 'hair') return ''
  const pores = type === 'skin' || type === 'leather'
  return /* glsl */`
    vec2 fiberUV = vUv * ${type === 'skin' ? '2600.' : type === 'leather' ? '640.' : '340.'};
    vec2 footprint = fwidth(fiberUV);
    float pixelSpan = max(footprint.x,footprint.y);
    float resolved = step(1.e-6,pixelSpan) * (1. - smoothstep(.18,.68,pixelSpan));
    ${pores ? `mat2 fiberRot = mat2(.8,-.6,.6,.8);
    vec2 rotUV = fiberRot * fiberUV;
    vec3 cellHash = fract(floor(rotUV).xyx * vec3(.1031,.11369,.13787));
    cellHash += dot(cellHash,cellHash.yzx + 19.19);
    vec2 pore = fract(rotUV) - .5;
    float pit = 1. - smoothstep(.04,.28,dot(pore,pore));
    float heroGrain = (pit * (.5 + fract((cellHash.x + cellHash.y)*cellHash.z)) - .35) * resolved;` : `
    float heroGrain = sin(fiberUV.x * 6.283) * sin(fiberUV.y * 6.283) * resolved;`}
    roughnessFactor = clamp(roughnessFactor + heroGrain * ${type === 'skin' ? '.028' : pores ? '.062' : '.040'}, ${range!.join(', ')});
    diffuseColor.rgb *= 1. + heroGrain * ${type === 'skin' ? '.006' : '.058'};`
}

// WHY: Balanced Genshin + Afterlight NPR shaders authored by GPT-6.3 Astra (inspired by StarRailNPRShader & GenshinCelShaderURP math).
const skinLightNpr = /* glsl */`
  ${heroKey}
  vec3 skinPlane = normalize(heroView + vec3(0.,.19,0.));
  vec3 skinGeometry = normalize(mix(normal,nonPerturbedNormal,.38));
  float skinFront = 1. - smoothstep(.38,.92,heroEdge);
  vec3 skinN = normalize(mix(skinGeometry,skinPlane,.12 + .19 * skinFront));
  float skinEdge = 1. - clamp(dot(skinGeometry,heroView),0.,1.);
  float skinAA = clamp(fwidth(skinEdge),.008,.12);
  float skinRim = smoothstep(.64-skinAA,.78+skinAA,skinEdge);
  float skinUp = clamp(.5 + .5 * skinGeometry.y,0.,1.);
  vec3 skinRimColor = vec3(.30,.43,.68) * (.035 + .032 * skinUp);

  reflectedLight.directSpecular *= .64 + .09 * heroGrain;
  reflectedLight.indirectSpecular *= .74 + .08 * heroGrain + .16 * pow(skinEdge,4.);
  reflectedLight.indirectDiffuse += diffuseColor.rgb *
    vec3(1.,.72,.61) * (.023 + .022 * (1. - skinUp));

  #if NUM_DIR_LIGHTS > 0
    float skinRawNL = dot(normal,heroLight);
    float skinNL = dot(skinN,heroLight);
    float skinRamp = smoothstep(-.23,.43,skinNL);
    float skinWrapped = clamp((skinNL + .31) / 1.31,0.,1.);
    float skinSoftNL = mix(skinWrapped,skinRamp * (.48 + .52 * max(skinNL,0.)),.38);
    float skinCorrection = skinSoftNL - max(skinRawNL,0.);

    vec3 skinKeyDiffuse = diffuseColor.rgb * heroSun * .31830988618;
    reflectedLight.directDiffuse = max(vec3(0.),
      reflectedLight.directDiffuse + skinKeyDiffuse * skinCorrection * .72);

    float skinTerminator = 1. - smoothstep(.035,.43,abs(skinNL + .055));
    float skinTransmission = smoothstep(.08,.78,-skinNL) * pow(skinEdge,1.8);
    vec3 skinScatter = mix(vec3(1.,.29,.23),vec3(1.,.63,.47),skinRamp);
    vec3 skinScatterLight = heroSunRaw * mix(.28,1.,heroShadowFactor);
    float skinShade = 1. - skinRamp * heroShadowFactor;

    reflectedLight.indirectDiffuse += diffuseColor.rgb * (
      skinScatterLight * skinScatter * (.044 * skinTerminator + .025 * skinShade) +
      heroSunRaw * vec3(1.,.26,.14) * .095 * skinTransmission +
      vec3(.98,.68,.60) * (.018 + .043 * skinShade));

    vec3 skinPeach = mix(vec3(.97,.84,.80),vec3(1.,.985,.965),skinRamp);
    reflectedLight.directDiffuse *= skinPeach;

    float skinKeySide = smoothstep(-.48,.52,dot(skinGeometry,heroLight));
    vec3 skinKeyTint = heroSunRaw / (1. + max(max(heroSunRaw.r,heroSunRaw.g),heroSunRaw.b));
    skinRimColor += skinKeyTint * vec3(1.,.91,.84) *
      (.045 + .11 * skinKeySide) * mix(.36,1.,heroShadowFactor);
  #endif

  reflectedLight.indirectSpecular += skinRimColor * skinRim;

  vec3 skinTotal = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse +
    reflectedLight.directSpecular + reflectedLight.indirectSpecular;
  float skinPeak = max(max(skinTotal.r,skinTotal.g),skinTotal.b);
  float skinExcess = max(skinPeak - .78,0.);
  float skinShoulder = .78 + skinExcess / (1. + .72 * skinExcess);
  float skinGain = min(1.,skinShoulder / max(skinPeak,1.e-5));
  reflectedLight.directDiffuse *= skinGain;
  reflectedLight.indirectDiffuse *= skinGain;
  reflectedLight.directSpecular *= skinGain;
  reflectedLight.indirectSpecular *= skinGain;`

const hairLightNpr = /* glsl */`
  ${heroKey}
  float hairEdge = pow(heroEdge,3.1);
  vec3 hairUp = mat3(viewMatrix) * vec3(0.,1.,0.);
  float hairCrown = smoothstep(-.24,.68,dot(normal,hairUp));
  vec3 hairDusk = mix(vec3(.25,.34,.56),vec3(.54,.61,.78),hairCrown);
  reflectedLight.indirectSpecular +=
    (hairDusk * .052 + diffuseColor.rgb * .085) * hairEdge;

  #if NUM_DIR_LIGHTS > 0
    vec3 hairAxis = dFdx(vViewPosition) * dFdy(vUv.x) -
      dFdy(vViewPosition) * dFdx(vUv.x);
    if (dot(hairAxis,hairAxis) < 1.e-18) hairAxis = hairUp;
    hairAxis *= dot(hairAxis,hairUp) < 0. ? -1. : 1.;
    vec3 hairProjected = hairAxis - normal * dot(hairAxis,normal);
    vec3 hairFallback = abs(normal.y) < .95 ? vec3(0.,1.,0.) : vec3(1.,0.,0.);
    if (dot(hairProjected,hairProjected) < 1.e-18)
      hairProjected = hairFallback - normal * dot(hairFallback,normal);
    vec3 hairT = normalize(hairProjected);

    vec3 hairHalfRaw = heroLight + heroView;
    float hairHalfLength = length(hairHalfRaw);
    vec3 hairH = hairHalfRaw / max(hairHalfLength,1.e-5);
    float hairNL = dot(normal,heroLight);
    float hairNH = clamp(dot(normal,hairH),0.,1.);
    float hairFacing = smoothstep(-.18,.46,hairNL) *
      smoothstep(.035,.22,hairHalfLength);

    float hairPhase = vUv.x * 1870. + 2.7 * sin(vUv.y * 32.);
    float hairLockPhase = vUv.x * 151. + 1.6 * sin(vUv.y * 17.);
    float hairStrand = sin(hairPhase) * (1. - smoothstep(.65,2.85,fwidth(hairPhase)));
    float hairLock = sin(hairLockPhase) * (1. - smoothstep(.8,3.,fwidth(hairLockPhase)));
    float hairShift = .018 * hairStrand + .026 * hairLock;

    float hairTH = dot(hairT,hairH);
    float hairPrimaryShift = hairTH - .145 + hairShift;
    float hairSecondaryShift = hairTH + .245 + hairShift * .62;
    float hairPrimary = pow(max(0.,1. - hairPrimaryShift * hairPrimaryShift),55.);
    float hairSecondary = pow(max(0.,1. - hairSecondaryShift * hairSecondaryShift),19.);

    float hairArc = .055 * (1. - hairNH) + .018 * hairLock;
    float hairRingDist = abs(hairTH - .155 - hairArc + .012 * hairStrand);
    float hairBandAA = clamp(.75 * fwidth(dot(normal,hairH)) +
      .022 * fwidth(hairLockPhase),.006,.14);
    float hairRing = 1. - smoothstep(.031-hairBandAA,.055+hairBandAA,hairRingDist);
    hairRing *= .043 / max(.043,hairBandAA);
    hairRing *= smoothstep(.08,.72,hairNH) * (.56 + .44 * hairCrown);

    float hairBreakup = clamp(.94 + .095 * hairStrand + .085 * hairLock,.72,1.12);
    vec3 hairCoolFiber = mix(vec3(.75,.84,1.),vec3(1.,.96,.92),.38);
    vec3 hairWarmFiber = mix(vec3(1.,.55,.31),vec3(1.,.77,.52),hairCrown);
    vec3 hairFiber = hairCoolFiber * (.089 * hairPrimary + .168 * hairRing) +
      hairWarmFiber * .069 * hairSecondary;

    reflectedLight.directSpecular += heroSun * hairFiber * hairFacing * hairBreakup;

    float hairBack = smoothstep(-.12,.81,-dot(heroView,heroLight));
    float hairRimAA = clamp(fwidth(heroEdge),.006,.12);
    float hairRim = smoothstep(.55-hairRimAA,.83+hairRimAA,heroEdge);
    float hairRimFacing = smoothstep(-.68,.28,hairNL);
    vec3 hairRimTint = mix(vec3(.66,.77,1.),vec3(1.,.73,.45),hairBack);
    reflectedLight.indirectSpecular += heroSunRaw * hairRimTint *
      hairRim * (.28 + .72 * hairCrown) * (.025 + .125 * hairBack) *
      (.36 + .64 * hairRimFacing) * mix(.32,1.,heroShadowFactor);
  #endif`

const eyeLightNpr = /* glsl */`
  ${heroKey}
  float eyeValue = max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b);
  float eyeLow = min(min(diffuseColor.r,diffuseColor.g),diffuseColor.b);
  float eyeChroma = clamp((eyeValue - eyeLow) / max(eyeValue,.035),0.,1.);
  float eyePupilMask = smoothstep(.014,.14,eyeValue);
  float eyeIrisMask = eyePupilMask * (.38 + .62 * eyeChroma);
  float eyeLuma = dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
  vec3 eyeVivid = max(vec3(0.),mix(vec3(eyeLuma),diffuseColor.rgb,1.13));

  float eyeShade = 1.;
  #if NUM_DIR_LIGHTS > 0
    eyeShade = 1. - heroShadowFactor * smoothstep(-.18,.68,dot(normal,heroLight));
  #endif

  float eyeUpper = smoothstep(.04,.58,normal.y);
  vec3 eyeLidTint = mix(vec3(1.),vec3(.76,.80,.94),eyeUpper * .48);
  reflectedLight.indirectDiffuse *= eyeLidTint;
  reflectedLight.indirectDiffuse += eyeVivid * eyeIrisMask *
    (.095 + .205 * eyeShade) * eyeLidTint;

  float eyeEdge = pow(heroEdge,3.4);
  reflectedLight.indirectSpecular +=
    (vec3(.028,.041,.069) + reflectedLight.indirectDiffuse * .12) * eyeEdge;

  vec3 eyeKeyDirection = normalize(vec3(.34,.48,.82));
  vec3 eyeKeyColor = vec3(.62,.72,.91);
  #if NUM_DIR_LIGHTS > 0
    eyeKeyDirection = normalize(mix(eyeKeyDirection,heroLight,.68));
    eyeKeyColor = vec3(.16,.20,.29) + heroSunRaw * mix(.24,.78,heroShadowFactor);
  #endif

  vec3 eyeH = normalize(heroView + eyeKeyDirection + vec3(0.,0.,1.e-6));
  vec3 eyeFillH = normalize(heroView + vec3(-.39,-.32,.86));
  float eyeKeyDist = 1. - clamp(dot(normal,eyeH),0.,1.);
  float eyeFillDist = 1. - clamp(dot(normal,eyeFillH),0.,1.);
  float eyeKeyAA = clamp(.65 * fwidth(eyeKeyDist),.00025,.018);
  float eyeFillAA = clamp(.65 * fwidth(eyeFillDist),.00018,.012);
  float eyeCatch = 1. - smoothstep(.0018-eyeKeyAA,.0048+eyeKeyAA,eyeKeyDist);
  float eyeFill = 1. - smoothstep(.0009-eyeFillAA,.0028+eyeFillAA,eyeFillDist);
  eyeCatch *= .0048 / max(.0048,eyeKeyAA);
  eyeFill *= .0028 / max(.0028,eyeFillAA);

  float eyeHalo = pow(max(0.,1. - eyeKeyDist),105.);
  float eyeFillHalo = pow(max(0.,1. - eyeFillDist),155.);
  reflectedLight.directSpecular += eyeKeyColor * (.49 * eyeCatch + .055 * eyeHalo);
  reflectedLight.indirectSpecular += vec3(1.,.68,.42) *
    (.19 * eyeFill + .036 * eyeFillHalo);`

const metalLightNpr = /* glsl */`
  ${heroKey}
  float metalEdge = pow(heroEdge, 2.9);
  vec3 metalRimTint = mix(vec3(.62, .76, .96), vec3(1., .84, .56), .55);
  reflectedLight.indirectSpecular += (diffuseColor.rgb * .22 + metalRimTint * .14) * metalEdge;
  #if NUM_DIR_LIGHTS > 0
    vec3 metalH = normalize(heroLight + heroView + vec3(0., 0., 1.e-6));
    float metalNH = clamp(dot(normal, metalH), 0., 1.);
    float metalLobe = clamp(pow(max(metalNH, .001), 96.) * 1.45, 0., 1.);
    float metalAA = clamp(fwidth(metalLobe), .025, .32);
    vec3 metalGlint = mix(diffuseColor.rgb * .8 * metalLobe, vec3(1.48, 1.18, .72),
      smoothstep(.76 - metalAA, .76 + metalAA, metalLobe));
    reflectedLight.directSpecular += heroSun * metalGlint * .38;
  #endif`

const celestial = {
  skin:.46, eye:.20, hair:.24, satin:.30, cloth:.28, brass:.22, emitter:.08, leather:.44
} as const
export function tuneHeroMaterial(m: T.MeshStandardMaterial, connect: Connect, sapphire=false) {
  const type = heroSurface(m)
  const finish = sapphire && Object.hasOwn(celestial,type) ? celestial[type as keyof typeof celestial] : undefined
  const range: readonly [number,number]|undefined = finish !== undefined
    ? [finish-.025,finish+.025] : type in limits ? limits[type as keyof typeof limits] : undefined
  if (type !== 'emitter') {
    m.emissive.setRGB(0, 0, 0)
    m.emissiveIntensity = 0
  }
  if (range) {
    m.roughness = type === 'skin' ? 0.55 : T.MathUtils.clamp(m.roughness, range[0], range[1])
    if (type === 'metal' || type === 'brass') {
      if (!m.metalnessMap) m.metalness = type === 'brass' ? 0.9 : T.MathUtils.clamp(m.metalness, 0.78, 0.94)
    } else m.metalness = 0
    if (m instanceof T.MeshPhysicalMaterial) {
      if (type !== 'eye') m.clearcoat = 0
      if (type === 'skin') m.specularIntensity = Math.min(m.specularIntensity, 0.65)
    }
  }
  if(finish!==undefined) {
    m.roughness=finish
    m.metalness=+(type==='brass')
    for(const map of [m.map,m.roughnessMap,m.normalMap,m.emissiveMap]) if(map) map.anisotropy=8
    if(type==='cloth' && (m.transparent || m.opacity < .98 || /chiffon|veil|sheer/i.test(m.name))) {
      m.transparent=true
      m.depthWrite=false
      m.alphaTest=0
    }
    if(type==='emitter' && !m.emissive.getHex()) m.emissive.setHex(0x238ef5)
  }
  connect(m, -1)
  const textile = type === 'cloth' || type === 'satin' || type === 'leather'
  const metallic = type === 'brass' || type === 'metal'
  const detailed = textile || type === 'skin' || type === 'hair' || type === 'eye'
  if ((range && m.roughnessMap) || detailed || metallic) {
    const pairedIris = type === 'eye' && /_EyeIris_/i.test(m.name)
    if (detailed) m.defines = { ...m.defines, USE_UV: 1 }
    const original = m.onBeforeCompile
    const key = m.customProgramCacheKey()
    m.customProgramCacheKey = () => key + ':hero-pbr:' + type + (pairedIris ? ':paired' : '') + (sapphire ? ':sapphire':'')
    m.onBeforeCompile = (s, renderer) => {
      original.call(m, s, renderer)
      const remap = range && m.roughnessMap && !sapphire
        ? `roughnessFactor = mix(${range[0]}, ${range[1]}, clamp(roughnessFactor, 0., 1.));` : ''
      s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>\n${remap}\n${detailed ? heroDetail(type, pairedIris, range) : ''}`)
      if (metallic) {
        s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>',
          `#include <lights_fragment_end>\n{\n${metalLightNpr}\n}`)
        return
      }
      if (!detailed) return
      const light = type === 'skin' ? (sapphire ? skinLightNpr : skinLight)
        : type === 'hair' ? (sapphire ? hairLightNpr : hairLight)
        : type === 'eye' ? (sapphire ? eyeLightNpr : eyeLight) : /* glsl */`
        float clothEdge = 1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.);
        float clothSheen = pow(clothEdge, ${type === 'cloth' ? '2.8' : '4.2'});
        vec3 fiberLight = .20 * diffuseColor.rgb + .44 * reflectedLight.indirectDiffuse;
        reflectedLight.indirectSpecular += fiberLight * clothSheen * (1. + .22 * heroGrain) *
          ${type === 'satin' ? (sapphire ? '.86' : '.68') : type === 'leather' ? '.26' : (sapphire ? '.58' : '.42')};
        ${sapphire ? `reflectedLight.indirectSpecular += vec3(.96, .89, .74) * pow(clothEdge, 3.2) * ${type === 'satin' ? '.14' : '.085'};` : ''}`
      s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>',
        `#include <lights_fragment_end>\n{\n${light}\n}`)
    }
    m.needsUpdate = true
  }
  return m
}
function standardize(m: T.Material): T.MeshStandardMaterial {
  if (m instanceof T.MeshStandardMaterial) return m
  if (!(m instanceof T.MeshBasicMaterial)) throw Error('Unsupported character material type')
  const p = new T.MeshStandardMaterial({
    name: m.name, color: m.color, map: m.map, alphaMap: m.alphaMap, side: m.side,
    transparent: m.transparent, opacity: m.opacity, alphaTest: m.alphaTest,
    depthTest: m.depthTest, depthWrite: m.depthWrite, vertexColors: m.vertexColors,
    aoMap: m.aoMap, aoMapIntensity: m.aoMapIntensity, roughness: 0.8, metalness: 0,
  })
  // Preserve references used by VRM material and texture expression tracks.
  p.color = m.color
  p.userData = m.userData
  return p
}

async function parseHero(bytes: ArrayBuffer, isVRM: boolean) {
  const loader = new GLTFLoader()
  if (!isVRM) return { gltf: await loader.parseAsync(bytes, ''), vrm: undefined }
  const api = await import('@pixiv/three-vrm')
  // Keep VRM rigging, expression binds and spring physics. Load base colour,
  // normals and texture transforms via standard glTF so GI remains PBR.
  class PBRMToon extends api.MToonMaterialLoaderPlugin {
    override getMaterialType() { return null }
    override extendMaterialParams() { return null }
    override loadMesh(index: number) { return this.parser.loadMesh(index) }
  }
  loader.register(parser => new api.VRMLoaderPlugin(parser, {
    autoUpdateHumanBones: false,
    mtoonMaterialPlugin: new PBRMToon(parser),
  }))
  const gltf = await loader.parseAsync(bytes, '')
  const vrm = gltf.userData.vrm as VRM | undefined
  if (!vrm) throw Error('VRM metadata and humanoid rig required')
  api.VRMUtils.rotateVRM0(vrm)
  return { gltf, vrm }
}
type ClipSource = { animations: T.AnimationClip[]; rig: ReturnType<typeof indexRig> }
const clipCache = new WeakMap<AssetReader, Map<string, Promise<ClipSource>>>()
function sharedClip(assets: AssetReader, key: string) {
  let cache = clipCache.get(assets)
  if (!cache) clipCache.set(assets, cache = new Map())
  let pending = cache.get(key)
  if (!pending) {
    pending = assets.readModelFile(key).then(async bytes => {
      const { animations, scene } = await new GLTFLoader().parseAsync(bytes, '')
      // The optional exporter may pack an example costume. No source costume
      // participates in the runtime; keep only transform data and keyframes.
      const rig = indexRig(scene, undefined, true)
      const renderables: T.Mesh[] = []
      const geometry = new Set<T.BufferGeometry>()
      const materials = new Set<T.Material>()
      scene.traverse(node => {
        if (!(node instanceof T.Mesh)) return
        renderables.push(node)
        geometry.add(node.geometry)
        for (const material of Array.isArray(node.material) ? node.material : [node.material]) materials.add(material)
      })
      const textures = new Set<T.Texture>()
      for (const material of materials) {
        for (const value of Object.values(material)) if (value instanceof T.Texture) textures.add(value)
        material.dispose()
      }
      for (const texture of textures) {
        if (typeof ImageBitmap !== 'undefined' && texture.image instanceof ImageBitmap) texture.image.close()
        texture.dispose()
      }
      for (const buffer of geometry) buffer.dispose()
      for (const node of renderables) node.removeFromParent()
      for (const [name, joint] of rig) if (joint.bone instanceof T.Mesh) rig.delete(name)
      return { animations, rig }
    })
    cache.set(key, pending)
  }
  return pending
}
const ascii = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
function selectedClip(animations: T.AnimationClip[], state: State, separate: boolean) {
  return animations.find(clip => ascii(clip.name.split(/[|:/]/).at(-1) ?? clip.name) === ascii(state)) ??
    (separate && animations.length === 1 ? animations[0] : undefined)
}
function facialMotion(model: T.Object3D, vrm: VRM | undefined, name: HeroName, secondary: ReturnType<typeof secondaryMotion>) {
  const expressions = vrm?.expressionManager
  const blink = ['blink', 'blinkLeft', 'blinkRight'].filter(name => expressions?.getExpression(name))
  if (blink.includes('blink')) blink.splice(1)
  const shapes: { influences: number[]; index: number }[] = []
  if (!blink.length) model.traverse(node => {
    if (!(node instanceof T.Mesh) || !node.morphTargetDictionary || !node.morphTargetInfluences) return
    for (const [name, index] of Object.entries(node.morphTargetDictionary))
      if (/^((?:eye)?blink(?:left|right|l|r)?|eyeclose(?:left|right|l|r)?|fclallblink|fcleyeclose)$/.test(ascii(name)))
        shapes.push({ influences: node.morphTargetInfluences, index })
  })
  const offset = { Roxie: .34, Lyra: .58, Traveler: 0, Mira: .76, Orla: 1.41, Yuna: 2.1 }[name]
  const peaks = [3.77, 7.12 + .36 * offset, 11.76 + .18 * offset, 15.35 + .31 * offset]
  let attention = 0, yaw=0, pitch=0
  return (time: number, delta: number, inspect: boolean, idle = 1, target?:T.Vector3|null) => {
    const phase = Math.max(0,time) % 16
    let value = 0
    for (const peak of peaks) {
      const elapsed = phase - peak
      value = Math.max(value, 1 - T.MathUtils.smoothstep(Math.abs(elapsed), 0, elapsed < 0 ? .067 : .112))
    }
    attention = T.MathUtils.damp(attention, inspect ? 1 : idle * .77, 8, delta)
    if (vrm?.lookAt && !vrm.lookAt.target) {
      const beat = time + offset
      const gaze = vrm.lookAt
      if (target) {
        vrm.humanoid.getRawBoneNode('head')?.updateWorldMatrix(true,false)
        gaze.lookAt(target)
      }
      const x = target ? T.MathUtils.clamp(gaze.yaw,-13,13) : attention * (3.7*Math.tanh(3*Math.sin(beat*.83)))
      const y = target ? T.MathUtils.clamp(gaze.pitch,-9,9) : attention * 1.65*Math.sin(beat*1.13)
      gaze.yaw = yaw = T.MathUtils.damp(yaw,x,26,delta)
      gaze.pitch = pitch = T.MathUtils.damp(pitch,y,26,delta)
    }
    for (const name of blink) expressions!.setValue(name, value)
    for (const shape of shapes) shape.influences[shape.index] = value
    if (expressions?.getExpression('relaxed'))
      expressions.setValue('relaxed', T.MathUtils.damp(expressions.getValue('relaxed') ?? 0, inspect ? .14 : 0, 9, delta))
    secondary.update(delta)
  }
}
const core = [
  'Hips', 'Spine', 'Head', 'ArmL', 'ArmR', 'ElbowL', 'ElbowR', 'ThighL', 'ThighR', 'CalfL', 'CalfR',
]

export async function loadHero(name: HeroName, bundledURL: string, connect: Connect, assets: AssetReader = production) {
  const files = await assets.modelCatalog()
  const candidates = [`characters/${name}.vrm`, `characters/${name}.glb`]
  const selected = candidates.find(key => files.has(key))
  if(!selected && !bundledURL)throw Error('Missing character model for '+name)
  const isGlbUrl = !selected && /\.glb(?:[?#]|$)/i.test(bundledURL)
  const source = selected ?? `kit/${name}.${isGlbUrl ? 'glb' : 'vrm'}`
  const bundle = async () => {
    const response=await fetch(bundledURL)
    if(!response.ok) throw Error('Missing hero kit')
    const bytes=await response.arrayBuffer()
    validateModelBytes(bytes)
    return bytes
  }
  const { gltf, vrm } = await (selected ? assets.readModelFile(selected) : bundle())
    .then(bytes=>parseHero(bytes,source.endsWith('.vrm')))
    .catch((cause:unknown)=>{throw Error('Could not load '+source,{cause})})
  const skin = gltf.scene
  const model = new T.Group()
  model.add(skin)
  {
    const box = new T.Box3().setFromObject(skin, true)
    const size = box.getSize(new T.Vector3())
    if (!size.toArray().every(Number.isFinite) || size.y < .001) throw Error('Invalid character bounds: ' + source)
    const height = 1.8 / size.y
    const hipsNode = indexRig(skin, vrm).get('Hips')?.bone
    const hipsPos = new T.Vector3()
    if (hipsNode) hipsNode.getWorldPosition(hipsPos)
    const cx = hipsNode ? hipsPos.x : (box.max.x + box.min.x) * .5
    const cz = hipsNode ? hipsPos.z : (box.max.z + box.min.z) * .5
    // Keep this fit transform separate from the hub's per-frame model pivot.
    const fit = new T.Group()
    fit.scale.setScalar(height)
    fit.position.set(-cx * height, -box.min.y * height, -cz * height)
    fit.add(skin)
    model.add(fit)
  }
  if (vrm?.springBoneManager) {
    const springs = vrm.springBoneManager
    // Keep authored centres. Legacy world-space tails would otherwise drag
    // through the scene when the same live actor moves onto the [C] podium.
    for (const joint of springs.joints) if (!joint.center) joint.center = model
    model.updateMatrixWorld(true)
    springs.reset()
  }
  const rig = indexRig(model, vrm)
  const skinBones = new Set<T.Object3D>()
  const materials = new Map<T.Material, T.MeshStandardMaterial>()
  const sockets = new Map<string, T.Object3D>()
  skin.traverse(node => {
    const socket = node.userData.sanctuarySocket
    if ((socket === 'grip' || socket === 'quiver') && !sockets.has(socket)) sockets.set(socket, node)
    if (!(node instanceof T.Mesh)) return
    if (node instanceof T.SkinnedMesh) for (const bone of node.skeleton.bones) skinBones.add(bone)
    node.castShadow = node.receiveShadow = true
    if (node instanceof T.SkinnedMesh) node.frustumCulled = false
    function resolve(material: T.Material) {
      let tuned = materials.get(material)
      if (!tuned) {
        tuned = tuneHeroMaterial(standardize(material), connect, name==='Roxie'||name==='Lyra')
        if(!selected) tailor(tuned,name)
        materials.set(material, tuned)
      }
      return tuned
    }
    node.material = Array.isArray(node.material) ? node.material.map(resolve) : resolve(node.material)
  })
  if (!skinBones.size || core.some(id => !skinBones.has(rig.get(id)?.bone ?? model)))
    throw Error('Character needs a skinned humanoid rig: ' + source)
  for (const joint of [...rig.values()].map(joint => joint.bone).concat([...sockets.values()])) {
    if (!joint.getWorldScale(new T.Vector3()).toArray().every(n => Number.isFinite(n) && Math.abs(n) > 1e-8))
      throw Error('Invalid character joint scale: ' + source)
  }

  relaxArms(rig)
  const takes = new Map<State, Take>()
  const rejected: string[] = []
  // Serial I/O prevents a full 10-clip wardrobe from spiking memory.
  for (const state of states) {
    const key = `animations/${state}.glb`
    if (files.has(key)) try {
      const animation = await sharedClip(assets, key)
      const clip = selectedClip(animation.animations, state, true)
      if (!clip) throw Error('No named or single animation take')
      takes.set(state, { clip, rig: animation.rig })
      continue
    } catch {
      rejected.push(key)
    }
    const clip = selectedClip(gltf.animations, state, false)
    if (clip) takes.set(state, { clip, rig })
  }
  const motion = heroMotion(rig, takes)
  rejected.push(...motion.rejected)
  const secondary = secondaryMotion(model,rig,vrm)
  const face = facialMotion(model, vrm, name,secondary)
  return { skin, model, rig, source, external: !!selected, sockets, motion, rejected, face, secondary, vrmGaze:!!vrm?.lookAt }
}
