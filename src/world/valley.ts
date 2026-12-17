import * as T from 'three'

// A small number of ledges with distinct silhouettes. The north face opens
// down the centre so the moon, distant peaks and haze don't collapse together.
const skyline=[
  [.066,.094,.112,.061,.027,.097,.136,.115,.057,.035,.094,.063,.034,.048,.052,.018,.004,.025,.074,.064,.051,.112,.142,.098,.046,.119,.09,.068,.083,.037,.061,.038],
  [.173,.126,.181,.094,.061,.15,.109,.135,.126,.091,.062,.076,.134,.162,.108,.073,.049,.062,.12,.092,.166,.156,.112,.122,.149,.091,.068,.078,.101,.091,.116,.141]
]
export function ledge(tier:number,u:number,base:number){
  const knots=skyline[tier]
  if(!knots)return base
  const t=u*knots.length, k=Math.floor(t)
  return T.MathUtils.lerp(knots[k%knots.length]!,knots[(k+1)%knots.length]!,t-k)+base*.117
}

// World-space bands of low vapour sit on the slopes. Shared by the tree
// line and the stone, so a trunk doesn't turn into a black decal on mist.
export const aerial=`
vec3 aerialPerspective(vec3 light,vec3 point,float density){
  float dist=length(point-cameraPosition);
  float height=point.y/max(1.,length(point.xz));
  float drift=.55+.23*sin(.16*point.x+.08*point.z)+.16*sin(.11*point.x-.17*point.z);
  float low=1.-smoothstep(-.14,.123+drift*.087,height);
  float altitude=exp(-max(height,0.)*6.1);
  float scatter=density*dist*(.21+low*(.49+.24*drift));
  float mist=1.-exp(-scatter);
  vec3 vapour=mix(vec3(.027,.069,.131),vec3(.112,.222,.336),low*altitude*(.58+.42*drift));
  return mix(light,vapour,min(.963,mist));
}
`

export function pineLine(scene:T.Scene,tier:number,top:T.Vector3[]){
  let n=91471+tier
  const rnd=()=>((n=n*16807%2147483647)/2147483647)
  const xyz:number[]=[],color:number[]=[]
  for(let j=0;j<5;j++){
    const y=.018+j*.174,r=.185-.028*j
    for(let k=0;k<4;k++){
      const a=k*Math.PI/2+j*1.91,b=a+1.612
      const f=r*(.74+.44*rnd())
      xyz.push(-.006,y+.34,0,r*Math.cos(a),y+rnd()*.09,r*Math.sin(a),
        f*Math.cos(b),y+rnd()*.12,f*Math.sin(b))
      const c=1+.33*rnd()
      color.push(c,c,c,.65,.73,.86,.74,.83,.83)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(color,3))
  const trees=new T.InstancedMesh(geo,new T.ShaderMaterial({
    side:T.DoubleSide,vertexColors:true,fog:true,uniforms:T.UniformsUtils.clone(T.UniformsLib.fog),
    vertexShader:`
      varying vec3 tint,point;
      void main(){
        vec4 p=instanceMatrix*vec4(position,1.);
        point=p.xyz;
        tint=color*mix(vec3(.008,.021,.036),vec3(.002,.009,.018),position.y);
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:aerial+`
      varying vec3 tint,point;
      #include <fog_pars_fragment>
      void main(){gl_FragColor=vec4(aerialPerspective(tint,point,fogDensity),1.);}
    `
  }),4*top.length)
  const d=new T.Object3D()
  let i=0
  for(let k=1;k<top.length;k++){
    const stand=Math.sin(k*.19+tier)+.65*Math.sin(k*.042)
    const count=(stand>-.18?4:stand>-.7?2:0)
    for(let j=0;j<count;j++){
      d.position.lerpVectors(top[k-1]!,top[k]!,rnd())
      const height=(.23+.68*rnd()**2)*(.88+Math.abs(stand)*.46)*(1+tier*.49)
      d.position.y-=height*.23
      d.scale.set(height*(.67+rnd()*.45),height,height*.81)
      d.rotation.y=6.28*rnd();d.rotation.z=(rnd()-.5)*.13;d.updateMatrix()
      trees.setMatrixAt(i++,d.matrix)
    }
  }
  trees.name='Firs / ledge '+tier
  trees.count=i
  scene.add(trees)
}

export function haze(material:T.MeshStandardMaterial){
  material.customProgramCacheKey=()=> 'ridge-mist:1'
  material.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 ridgePoint;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec4 ridgeLocal=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        ridgeLocal=instanceMatrix*ridgeLocal;
      #endif
      ridgePoint=(modelMatrix*ridgeLocal).xyz;
    `)
    s.fragmentShader=aerial+'varying vec3 ridgePoint;\n'+s.fragmentShader.replace('#include <fog_fragment>',`
      #ifdef FOG_EXP2
        gl_FragColor.rgb=aerialPerspective(gl_FragColor.rgb,ridgePoint,fogDensity);
      #endif`)
  }
}
export type Tower={x:number;z:number;h:number;d:number}
export function roofs(scene:T.Scene,keep:Tower[],stone:T.MeshStandardMaterial){
  // Folded eaves and a tapering roofline sit over each original stone keep.
  const bands=[[.59,.035],[.62,.062],[.48,.122],[.34,.31],[.26,.44],
    [.27,.465],[.24,.478],[.064,.737],[.047,.821],[.012,.96]] as const
  const roof=new T.BufferGeometry()
  const verts:number[]=[],tints:number[]=[],uv:number[]=[]
  for(let i=0;i<4;i++){
    const a=(i+.5)*Math.PI*.5,b=a+Math.PI*.5
    const push=(k:number,t:number,c:number)=>{
      const [r,h]=bands[k]!
      verts.push(Math.sin(t)*r*Math.SQRT2,h,Math.cos(t)*r*Math.SQRT2)
      const v=[1.1,.51,.71,.37][i]!*c
      tints.push(.38+v*.21,.42+v*.24,.49+v*.31)
      uv.push(t===a?.04:.96,h*1.41)
    }
    for(let k=1;k<bands.length;k++){
      const c=k===1||k===5?1.79:1
      push(k-1,a,c);push(k-1,b,c);push(k,b,c)
      push(k-1,a,c);push(k,b,c);push(k,a,c)
    }
  }
  roof.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  roof.setAttribute('color',new T.Float32BufferAttribute(tints,3))
  roof.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  roof.computeVertexNormals()
  const mat=stone.clone()
  mat.side=T.DoubleSide;mat.vertexColors=true
  haze(mat)
  const mesh=new T.InstancedMesh(roof,mat,keep.length*5)
  const dummy=new T.Object3D()
  let i=0
  for(const {x,z,h,d} of keep){
    const crown=d*(.88+.48*Math.abs(Math.sin(x)))
    dummy.position.set(x,h+.04,z);dummy.scale.set(d,crown,d);dummy.updateMatrix()
    mesh.setMatrixAt(i++,dummy.matrix)
    for(const a of [-.412,.412])for(const b of [-.412,.412]){
      dummy.position.set(x+a*d,h+.665,z+b*d)
      dummy.scale.set(.26*d,.54*crown,.26*d);dummy.updateMatrix()
      mesh.setMatrixAt(i++,dummy.matrix)
    }
  }
  mesh.name='Watch roofs';scene.add(mesh)
}
