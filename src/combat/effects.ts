import * as T from 'three'
import type { SelectiveBloomEffect } from 'postprocessing'
import type { Encounter, Point, Swing, Pose } from './encounter'
import { rules } from './encounter.ts'

type V=[number,number,number]
const tau=Math.PI*2
const ice=new T.Color(.18,2.4,4.4),silver=new T.Color(1.32,1.8,4.2)
const fire=new T.Color(4.1,.48,.055),gold=new T.Color(4.3,2.3,.55)
function strips(count:number,segments:number,sample:(i:number,t:number,side:number)=>V){
  const p:number[]=[],uv:number[]=[],idx:number[]=[]
  for(let i=0;i<count;i++)for(let j=0;j<=segments;j++)for(const s of [0,1]){
    const t=j/segments
    p.push(...sample(i,t,s));uv.push(t,s)
    const k=p.length/3-1
    if(j*s)idx.push(k-3,k-2,k,k-3,k,k-1)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx)
  return g
}
const trailVertex=`
varying vec2 u;
void main(){
  u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const trailFragment=`
uniform float phase;
uniform float intensity;
uniform vec3 hue;
varying vec2 u;
void main(){
  float lane=u.y+.033*sin(47.*u.x+12.*phase)*sin(u.y*3.14159);
  float edge=pow(max(0.,1.-abs(lane-.81)*5.),2.);
  float glint=pow(max(0.,1.-abs(lane-.31)*22.),2.);
  float taper=smoothstep(0.,.13,u.x)*(1.-smoothstep(.78,1.,u.x));
  float body=smoothstep(.0,.84,lane)*(1.-smoothstep(.82,1.,lane));
  float fade=(1.-smoothstep(.06,1.,phase))*taper;
  vec3 ink=hue*(body*.54+glint*.24+edge)+vec3(1.4)*edge;
  gl_FragColor=vec4(ink,fade*intensity);
}`
const markFragment=`
uniform float fill;
uniform sampler2D sigil;
varying vec2 u;
void main(){
  vec2 p=2.*u-1.;
  float r=length(p);
  if(r>1.)discard;
  float s=sin(fill*18.),a=atan(p.y,p.x)+fill*.56;
  vec2 q=vec2(cos(a),sin(a))*r;
  vec4 seal=texture2D(sigil,q*.473+.5);
  float reach=.05+fill*.94;
  float feather=max(fwidth(r)*1.3,.009);
  float edge=1.-smoothstep(.008,.008+feather,abs(r-.977));
  float timer=1.-smoothstep(.006,.029+feather,abs(r-reach));
  float heat=(1.-smoothstep(.0,.04,r-reach))*(.16+.11*fill);
  float ticks=smoothstep(.95,1.,cos(a*24.))*smoothstep(.85,.89,r);
  vec3 c=vec3(1.,.028,.016)*(.14+heat)+seal.rgb*seal.a*(1.65+.22*s)
    +vec3(1.92,.168,.022)*(edge+timer*.74+ticks*.5);
  gl_FragColor=vec4(c,.87);
}`
const flat:T.BufferGeometry=new T.PlaneGeometry(2,2)

// Merge the posed silhouette once per hero, rather than resubmitting all the
// joint ornaments for each of the three short-lived dodge echoes.
function imprint(root:T.Object3D){
  root.updateWorldMatrix(true,true)
  const inv=root.matrixWorld.clone().invert(),v=new T.Vector3()
  const p:number[]=[],ix:number[]=[]
  root.traverseVisible(o=>{
    if(!(o instanceof T.Mesh))return
    const g=o.geometry,b=g.getAttribute('position'),first=p.length/3
    const x=new T.Matrix4().multiplyMatrices(inv,o.matrixWorld)
    // Match the current skin and morph pose rather than its bind-pose T shape.
    for(let i=0;i<b.count;i++){o.getVertexPosition(i,v).applyMatrix4(x);p.push(v.x,v.y,v.z)}
    for(let k=0;k<(g.index?.count??b.count);k++)ix.push(first+(g.index?.getX(k)??k))
  })
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals()
  return g
}

export function effects(stage:T.Group,selection:SelectiveBloomEffect['selection'],texture:T.Texture){
  const flash=new T.PointLight(0x92efff,0,4.5,2)
  stage.add(flash)
  // A fine broken brass inlay makes the Rapier trial limits legible. It
  // disappears with the encounter; the full terrace is still explorable.
  const {north,south,halfWidth}=rules.arena
  const extent=new T.Vector2(halfWidth*2,south-north)
  const field=new T.Mesh(flat,new T.ShaderMaterial({
    vertexShader:trailVertex,uniforms:{extent:{value:extent},pressure:{value:0}},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    fragmentShader:`
      varying vec2 u;uniform vec2 extent;uniform float pressure;
      void main(){
        vec2 r=(.5-abs(u-.5))*extent;
        float edge=min(r.x,r.y),p=r.x<r.y?r.y:r.x;
        float notch=abs(fract(p/.55)-.5);
        float mark=abs((edge-.061))+abs(notch-.44)*.55;
        float line=1.-smoothstep(.012,.024,edge);
        float fillet=(1.-smoothstep(.004,.014,abs(edge-.042)))*step(.15,notch);
        float jewel=1.-smoothstep(.028,.043,mark);
        float a=(line*.74+fillet*.58+jewel)*(.35+.54*pressure);
        if(a<.015)discard;
        gl_FragColor=vec4(vec3(.69,.46,.19),a);
      }`}))
  field.rotation.x=-Math.PI/2;field.scale.set(halfWidth,extent.y*.5,1)
  field.position.set(0,.037,(north+south)*.5);field.renderOrder=4;stage.add(field)
  const marks=Array.from({length:Math.max(...rules.waveSizes)},()=>{
    const mat=new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,
      uniforms:{fill:{value:0},sigil:{value:texture}},vertexShader:trailVertex,fragmentShader:markFragment})
    const mesh=new T.Mesh(flat,mat)
    mesh.rotation.x=-Math.PI/2;mesh.visible=false;mesh.renderOrder=5
    stage.add(mesh);selection.add(mesh)
    return mesh
  })
  const geometries={
    arc:strips(1,72,(_,t,s)=>{
      const a=(t-.5)*3.47,w=Math.sin(Math.PI*t)**.65
      const r=.94-(1-s)*.225*w
      return [Math.sin(a)*r,(s-.5)*.1*w,Math.cos(a)*r]
    }),
    coil:strips(3,108,(i,t,s)=>{
      const a=i*tau/3+t*7.5,r=(1-.4*t)-.052*(1-s)
      return [r*Math.sin(a),t*2.4+s*.17*Math.sin(t*Math.PI),r*Math.cos(a)]
    }),
    ring:strips(1,108,(_,t,s)=>{
      const a=t*tau,r=.912+.088*s
      return [Math.sin(a)*r,.064*s,Math.cos(a)*r]
    }),
    cracks:strips(14,17,(i,t,s)=>{
      const a=i*tau/14+.064*Math.sin(51*t+i),r=(.09+.91*t)*(.88+.12*Math.cos(i*5))
      const w=.019*(s-.5)
      return [Math.sin(a)*r+Math.cos(a)*w,.016,Math.cos(a)*r-Math.sin(a)*w]
    }),
    spires:strips(10,12,(i,t,s)=>{
      const a=i*tau/10,r=.26+t*.65
      return [Math.sin(a)*r+Math.cos(a)*(s-.5)*.13*(1-t),t*(.55+Math.cos(i*3)*.17),Math.cos(a)*r-Math.sin(a)*(s-.5)*.13*(1-t)]
    }),
    ray:strips(2,10,(i,t,s)=>{
      const w=(s-.5)*.18*Math.sin(t*Math.PI)**.24
      return [i?w:0,i?0:w,t]
    }),
    sparks:strips(23,5,(i,t,s)=>{
      const a=i*2.4,r=(.09+.18*t)*(.76+(i%7)*.18)
      return [Math.cos(a)*r,.06+r*Math.sin(a)+.017*(s-.5),Math.sin(i*3.6)*r+.025*(s-.5)]
    })
  }
  type Style=keyof typeof geometries
  type Instance={mesh:T.Mesh<T.BufferGeometry,T.ShaderMaterial>,mode:Style,life:number,age:number,scale:V,y:number}
  const trails:Instance[]=[]
  const silhouettes=new Map<number,T.BufferGeometry>()
  const echoes=Array.from({length:3},()=>{
    const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      uniforms:{fade:{value:0}},vertexShader:`
        varying float rim;
        void main(){vec4 p=modelViewMatrix*vec4(position,1.);
          rim=pow(max(0.,1.-abs(dot(normalize(normalMatrix*normal),normalize(p.xyz)))),1.7);
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader:`varying float rim;uniform float fade;
        void main(){gl_FragColor=vec4(vec3(.12,.7,1.42)*(.08+rim),fade);}`})
    const mesh=new T.Mesh(flat,mat)
    mesh.renderOrder=7;mesh.visible=false;stage.add(mesh);selection.add(mesh)
    return {mesh,age:0}
  })
  function draw(mode:Style,hue:T.Color,p:Point,y:number,yaw:number,tilt:number,scale:V,life=20,bank=0){
    let entry=trails.find(t=>!t.mesh.visible)
    if(!entry){
      const material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
        blending:T.AdditiveBlending,vertexShader:trailVertex,fragmentShader:trailFragment,
        uniforms:{phase:{value:0},hue:{value:hue},intensity:{value:1}}})
      material.forceSinglePass=true
      const mesh=new T.Mesh(geometries[mode],material)
      mesh.renderOrder=8;stage.add(mesh);selection.add(mesh)
      entry={mesh,mode,life,age:0,scale,y};trails.push(entry)
    }
    Object.assign(entry,{mode,life,age:0,scale,y})
    const {mesh}=entry
    mesh.material.uniforms.phase!.value=0;mesh.material.uniforms.hue!.value=hue
    mesh.material.uniforms.intensity!.value=mode==='coil'?.52:mode==='ring'?.67:1
    mesh.geometry=geometries[mode]
    mesh.position.set(p.x,y,p.z);mesh.rotation.set(tilt,yaw,bank,'YXZ')
    mesh.scale.set(...scale);mesh.visible=true
  }
  function flare(at:Point,color:T.Color,power:number){
    flash.position.set(at.x,1.14,at.z)
    flash.color.copy(color).multiplyScalar(.24);flash.intensity=power
  }
  const arrowOrigin=new T.Vector3()
  function strike(a:Swing,at:Pose,root:T.Group){
    const {move,yaw}=a
    const y=at.y+1.04,r=move.reach
    // A visual muzzle is optional on imported rigs. On the articulated bow,
    // draw the opening ray from its moving grip to the same combat endpoint.
    const origin=a.owner===1?root.getObjectByName('Athy / arrow rest')?.getWorldPosition(arrowOrigin):null
    function ray(angle:number,width:number,len:number,life=17){
      if(!origin)return draw('ray',silver,at,y,angle,0,[width,width,len],life)
      const dx=at.x+Math.sin(angle)*len-origin.x,dz=at.z+Math.cos(angle)*len-origin.z
      const drop=origin.y-y
      draw('ray',silver,origin,origin.y,Math.atan2(dx,dz),Math.atan2(drop,Math.hypot(dx,dz)),
        [width,width,Math.hypot(dx,dz,drop)],life)
    }
    switch(move.style){
      case 'cut':case 'return':case 'sunder':
        draw('arc',ice,at,y,yaw,0,[r,1,r],16,[.31,-.47,.88][a.link]!)
        if(a.link===2)draw('ring',gold,at,.048,yaw,0,[r*.72,1,r*.72],14)
        break
      case 'crescents':
        for(const i of [-1,0,1])draw('arc',i?ice:gold,at,y+i*.26,yaw+.13*i,0,
          [2.02+.25*i,1,2.65+.29*i],19+i*3,.17+i*.168)
        break
      case 'rush':
        for(const i of [-1,0,1])draw('ray',i?ice:gold,at,y+i*.18,yaw+.045*i,0,[1.4,2,r],17)
        draw('arc',ice,{x:at.x+Math.sin(yaw)*2.2,z:at.z+Math.cos(yaw)*2.2},y,yaw,0,[1.68,1,1.9],14,-.72)
        break
      case 'vortex':
        draw('coil',ice,at,.07,yaw,0,[r*.83,1,r*.83],31)
        draw('ring',silver,at,.04,yaw,0,[r,1,r],22)
        break
      case 'fracture':
        draw('cracks',gold,at,.049,yaw,0,[r,1,r],39)
        draw('spires',ice,at,.07,yaw,0,[r,3.12,r],26)
        draw('ring',ice,at,.053,yaw,0,[r,1,r],29)
        draw('ray',gold,at,.04,yaw,-Math.PI/2,[4.3,4.3,6.7],17)
        break
      case 'bolt':
        ray(yaw,1.05,r,12)
        draw('arc',silver,at,y,yaw,0,[.75,1,.98],13,[.73,-.73,.24][a.link]!)
        break
      case 'pierce':
        ray(yaw,1.64,r)
        draw('arc',ice,at,y,yaw,Math.PI/2,[1.28,1,1.28],19,.52)
        break
      case 'fan':
        for(let i=-3;i<=3;i++)ray(yaw+i*.31,.8,r,.4*Math.abs(i)+16)
        break
      case 'volley':
        if(origin)draw('ray',silver,origin,origin.y,yaw,-.29,[.91,.91,3.45],12)
        draw('ring',silver,a.aim,.052,0,0,[move.spread,1,move.spread],28)
        for(let i=0;i<13;i++){
          const x=a.aim.x+Math.cos(2.4*i)*Math.sqrt(i)*.57,z=a.aim.z+Math.sin(2.4*i)*Math.sqrt(i)*.57
          draw('ray',i%3?silver:ice,{x,z},.083,yaw,-1.29,[.93,.93,3.26+.25*(i%6)],20+i%5)
        }
        break
      case 'rail':
        ray(yaw,4.4,r,24)
        for(const d of [1.16,3.58,5.96]){
          const p={x:at.x+Math.sin(yaw)*d,z:at.z+Math.cos(yaw)*d}
          draw('ring',ice,p,y,yaw,Math.PI/2,[1.17,1,1.17],24)
        }
    }
    flare(at,a.owner?silver:ice,a.slot?11:5)
  }
  function step(battle:Encounter,root:T.Group){
    const p=root.position
    const border=Math.min(halfWidth-Math.abs(p.x),p.z-north,south-p.z)
    field.material.uniforms.pressure!.value=1-T.MathUtils.smoothstep(border,.04,.7)
    for(const x of trails){
      if(!x.mesh.visible)continue
      const t=++x.age/x.life,{mode,mesh,scale}=x
      if(t>=1){mesh.visible=false;continue}
      mesh.material.uniforms.phase!.value=t
      if(mode==='sparks'){
        mesh.scale.setScalar(.42+t*3.46);mesh.position.y=x.y+.45*t-.64*t*t
      }else if(mode==='ring'||mode==='arc'||mode==='spires'){
        const fade=1-(mode==='ring'?.6:.19)*(1-t)**3
        mesh.scale.set(scale[0]*fade,scale[1]*(mode==='spires'?Math.sin(Math.PI*t):1),scale[2]*fade)
      }else if(mode==='coil')mesh.rotation.y+=.125
    }
    for(const e of echoes)if(e.mesh.visible){
      e.mesh.material.uniforms.fade!.value=.43*(1-++e.age/16)
      if(e.age>=16)e.mesh.visible=false
    }
    if([11,7,3].includes(battle.dash)){
      const echo=echoes[(11-battle.dash)/4]!
      if(!silhouettes.has(battle.active))silhouettes.set(battle.active,imprint(root))
      echo.mesh.geometry=silhouettes.get(battle.active)!
      echo.mesh.position.copy(root.position);echo.mesh.quaternion.copy(root.quaternion)
      echo.age=0;echo.mesh.material.uniforms.fade!.value=.43;echo.mesh.visible=true
    }
    flash.intensity*=.72
    for(const c of battle.cues){
      if(c.kind==='strike')strike(c.attack,c.at,root)
      if(c.kind==='hit'||c.kind==='ash'){
        draw('sparks',c.kind==='ash'||c.kind==='hit'&&c.type==='danger'?fire:gold,c.at,c.kind==='hit'&&c.high?1.75:1.11,0,0,[1,1,1],c.kind==='hit'?16:36)
      }else if(c.kind==='blast'){
        const r=c.radius
        draw('cracks',fire,c.at,.055,0,0,[r,1,r],20)
        draw('ring',fire,c.at,.057,0,0,[r,1,r],18)
        draw('spires',fire,c.at,.062,0,0,[r,r*.72,r],19)
        flare(c.at,fire,15)
      }else if(c.kind==='tag'||c.kind==='perfect'){
        draw('coil',c.kind==='perfect'?gold:ice,c.at,.064,0,0,[.81,.84,.81],21)
      }
    }
  }
  function pose(battle:Encounter){
    marks.forEach((mesh,i)=>{
      const foe=battle.foes[i]
      mesh.visible=!!foe&&foe.mode==='Telegraph'
      if(!mesh.visible||!foe)return
      mesh.position.set(foe.mark.x,.048+.003*i,foe.mark.z)
      mesh.scale.setScalar(foe.move.radius)
      mesh.material.uniforms.fill!.value=1-foe.left/foe.duration
    })
  }
  function clear(){
    for(const t of [...trails,...echoes])t.mesh.visible=false
    for(const mesh of marks)mesh.visible=false
    flash.intensity=0
    field.material.uniforms.pressure!.value=0
  }
  const stats=()=>({effects:trails.filter(x=>x.mesh.visible).map(x=>x.mode),
    marks:marks.filter(x=>x.visible).map(x=>[x.position.x,x.position.z,x.scale.x]),
    echoes:echoes.filter(x=>x.mesh.visible).length})
  return {clear,step,pose,stats}
}
