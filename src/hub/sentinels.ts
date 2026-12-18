import { T, Kit, bronze, light, pi, tau, sin, cos, type P } from './kit.ts'

const facet = new T.OctahedronGeometry(1)
function armour() {
  const material = new T.MeshStandardMaterial({ vertexColors: true, metalness: .38, roughness: .44 })
  const stride = new T.Vector2()
  material.userData.stride = stride
  material.onBeforeCompile = shader => {
    shader.uniforms.stride = { value:stride }
    shader.vertexShader = 'uniform vec2 stride;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      float influence = 1.-smoothstep(.02,.59,position.y);
      transformed.y += influence * max(0., stride.y * sign(position.x));
      transformed.z += influence * stride.x * sign(position.x);
    `)
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
    float rim = pow(1.-clamp(dot(normal, normalize(vViewPosition)),0.,1.), 2.4);
    vec3 lamp = mix(vec3(.28,.34,.51),vec3(.66,.52,.38),smoothstep(-.55,.83,normal.y));
    outgoingLight += diffuseColor.rgb * lamp * (.63 + .95*rim);
    outgoingLight += vec3(.12,.2,.33) * rim * .53;
    #include <opaque_fragment>
    `)
  }
  return material
}

function suit(astral: boolean, ritual: boolean, boss: boolean) {
  const k = new Kit()
  const edge = astral ? 0xc3ecff : 0xffc36a
  const plate = astral ? 0x657da2 : 0x9d6654
  const coat = astral ? 0x203568 : 0x792939
  const dark = 0x23304a
  const glow = astral ? 0x6ce8ff : 0xff842b
  const gem = (x: number, y: number, z: number, r: number, h: number) => {
    k.add(facet, x, y, z, r, h, r * .62, edge, bronze)
    k.add(facet, x, y, z + r * .37, r * .67, h * .73, r * .45, glow, light)
  }
  k.cyl(0, 1.11, 0, .179, .5, dark, bronze, 9, 1.57)
  k.cyl(0, 1.31, 0, .32, .19, plate, bronze, 9, .76)
  k.cyl(0, 1.43, 0, .23, .092, coat, bronze, 12, 1.36)
  k.cyl(0, 1.48, 0, .315, .027, edge, bronze, 12)
  k.cyl(0, .91, 0, .211, .144, dark, bronze, 12)
  for (const y of [.85,.97]) k.cyl(0, y, 0, .219, .024, edge, bronze, 12)
  const hem = ritual ? .22 : .61
  k.cyl(0, (.85 + hem) / 2, 0, .34, .85 - hem, coat, bronze, 10, .6)
  k.cyl(0, hem, 0, .343, .037, edge, bronze, 10)
  k.add(facet, 0, 1.19, .271, .196, .222, .087, plate, bronze)
  gem(0, 1.19, .354, .102, .148)
  gem(0, .91, .219, .081, .083)

  k.cyl(0, 1.695, 0, .195, .39, dark, bronze, 10, 1.14)
  k.cyl(0, 1.92, 0, .246, .166, plate, bronze, 10, .38)
  k.cyl(0, 1.836, 0, .25, .04, edge, bronze, 10, .98)
  k.add(facet, 0, 1.621, .201, .129, .16, .088, plate, bronze)
  gem(0, 1.863, .242, .053, boss ? .195 : .115)
  for (const side of [-1, 1]) {
    const p = (x: number, y: number, z: number): P => [x * side, y, z]
    k.beam(p(.026,1.704,.232),p(.168,1.755,.182),.038,.035,glow,light)
    k.beam(p(.015,1.747,.232),p(.21,1.833,.164),.044,.051,edge,bronze)
    k.beam(p(.184,1.804,.141),p(.142,1.52,.191),.068,.054,plate,bronze)
    const crown = ritual ? .19 : .035
    k.beam(p(.17,1.78,0),p(.34,1.972,0),.083,.092,edge,bronze)
    k.add(facet, ...p(.34,1.99+crown,0), .052, .139+crown, .069, edge, bronze)
    if (boss) k.add(facet, ...p(.255,2.06,-.08), .062,.21,.053, glow,light)

    k.beam(p(.078,1.046,.225),p(.327,1.381,.156),.037,.048,edge,bronze)
    k.beam(p(.115,.844,.171),p(.253,hem,.221),.027,.043,edge,bronze)
    k.beam(p(.29,1.306,0),p(.48,.968,.057),.156,.168,dark,bronze,true)
    for (let j=0; j<3; j++) {
      const x = .342 + .041*j, y = 1.416 - .083*j
      const radius = (boss ? .305 : ritual ? .175 : .232) - j * .026
      k.cyl(side*x,y,0,radius,.171, j===0 ? plate : dark,bronze,8,.49)
      k.cyl(side*x,y-.086,0,radius,.031,edge,bronze,8)
    }
    gem(side*.378,1.293,boss ? .275 : .211,.061,.103)
    if (boss || astral) {
      k.beam(p(.372,1.39,0),p(.706,1.62,-.17),.071,.122,edge,bronze)
      k.add(facet, ...p(.7,1.62,-.17),.061,.167,.081,glow,light)
    }
    const palm = p(.529,ritual ? 1.03 : .756,.316)
    k.beam(p(.48,.968,.057),palm,.203,.188,plate,bronze,true)
    k.ball(...palm,.111,.122,.099,dark,bronze)
    k.cyl(palm[0],palm[1]+.083,palm[2]-.058,.118,.044,edge,bronze,9)
    if (ritual) gem(palm[0],palm[1]+.25,palm[2],.095,.155)
    if (!ritual) {
      k.beam(p(.122,.7,0),p(.224,.34,.027),.172,.194,dark,bronze,true)
      k.cyl(side*.222,.255,.055,.097,.377,plate,bronze,8,1.19)
      k.cyl(side*.222,.417,.055,.126,.047,edge,bronze,8)
      k.ball(...p(.222,.063,.108),.12,.089,.192,dark,bronze)
    }
  }
  if (boss) for (const s of [-1,1]) {
    for (let i=0;i<4;i++) {
      const y = 1.54 - .178*i
      k.beam([s*.33,1.27,-.13],[s*(1.13-.099*i),y+.39,-.43],.103,.13,plate,bronze)
      k.beam([s*.44,1.26,-.065],[s*(1.13-.099*i),y+.39,-.35],.034,.06,edge,bronze)
    }
  }
  return k.finish('sentinel', new T.Group())
}

function crest(astral: boolean) {
  const k = new Kit()
  const glow = astral ? 0x8ae8ff : 0xff9b3d
  const count = astral ? 8 : 6
  k.arch(0, 0, 0, .63, .055, .08, 0xffcb78, bronze, -pi, pi, 36)
  k.arch(0, 0, .043, .625, .019, .01, glow, light, -pi, pi, 36)
  for (let i = 0; i < count; i++) {
    const angle = i * tau / count
    k.at(.64 * sin(angle), .64 * cos(angle), 0, 0, () => {
      const length = i % 2 === 0 ? .43 : .22
      k.cyl(0, length / 2, 0, .081, length, 0xffcb78, bronze, 5, .03)
      k.ball(0, .04, .06, .04, .11, .05, glow, light)
    }, 0, -angle)
  }
  return k.finish('crown', new T.Group())
}

const templates = new Map<string, T.Group>()
export function dressSentinel(foe: T.Group, astral: boolean, caster: boolean, boss: boolean) {
  const key = [astral, caster, boss].join('-')
  let prototype = templates.get(key)
  if (!prototype) {
    prototype = suit(astral, caster, boss)
    if (boss) {
      const halo = crest(astral)
      halo.position.set(0,1.64,-.26)
      prototype.add(halo)
    }
    templates.set(key, prototype)
  }
  if (foe.userData.suit !== key) {
    foe.userData.suit = key
    const copy = prototype.clone()
    const metal = foe.userData.metal ??= armour()
    for (const part of copy.children) if (part instanceof T.Mesh && part.userData.kind === bronze) part.material = metal
    foe.clear()
    foe.add(copy)
  }
  foe.userData.caster = caster
  foe.userData.metal.userData.stride.set(0,0)
}

export function animateSentinel(foe: T.Group, t: number, moving: boolean) {
  const stride = foe.userData.metal.userData.stride as T.Vector2
  if (foe.userData.caster) {
    foe.position.y = .16 + .06 * sin(t * 3)
  } else {
    const phase = t * 9
    const step = moving ? .2 : 0
    stride.set(step * sin(phase), step * .52 * cos(phase))
    foe.position.y = .028 + step * .11 * Math.abs(cos(phase))
  }
}
