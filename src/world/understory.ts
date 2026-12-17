import * as T from 'three'

// Ribbed cut blade, not a spike. Both sides of the strip taper to a
// slightly asymmetric tip; the root is pinned even in a gust of wind.
export function bankRush(clock:T.IUniform<number>){
  const positions:number[]=[],colors:number[]=[],indices:number[]=[]
  for(let k=0;k<=4;k++){
    const u=k*.25
    for(const sign of [-1,1]){
      positions.push(sign*.46*(1-.93*u*u)+u*u*2.9,u*.94-.13*u*u-0.014,1.61*u*u)
      colors.push(.29+.29*u,.32+.38*u,.16+.23*u)
    }
    if(k){
      const i=k*2
      indices.push(i-2,i-1,i,i+1,i,i-1)
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.setIndex(indices);geometry.computeVertexNormals()
  const finish=new T.MeshStandardMaterial({color:0x8b9a52,side:T.DoubleSide,vertexColors:true,roughness:.947})
  finish.onBeforeCompile=s=>{
    s.uniforms.flowTime=clock
    s.vertexShader='uniform float flowTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float u=max(0.,position.y);
      vec2 base=instanceMatrix[3].xz;
      float wind=sin(base.x*.79+base.y*1.71+flowTime*2.71);
      float bend=(1.7*wind+.39*sin(flowTime*4.93+u*3.17))*u*u;
      transformed.x+=bend;
      transformed.z+=.48*bend;
    `)
  }
  return {geometry,finish}
}

export function bankMoss(scene:T.Scene,rock:T.MeshStandardMaterial){
  const position=[0,.026,0],uv=[.5,.5],index:number[]=[]
  for(let i=0;i<13;i++){
    const t=i*Math.PI*2/13
    const r=.86+.14*Math.cos(7*t)+.11*Math.sin(5*t)
    const x=Math.cos(t)*r,z=Math.sin(t)*r
    position.push(x,-.004,z)
    uv.push(x*.5+.5,z*.5+.5)
    index.push(0,(i+1)%13+1,i+1)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index);g.computeVertexNormals()
  const m=rock.clone()
  m.color.setHex(0x627334);m.metalness=0;m.roughness=.92;m.normalScale.setScalar(1.28)
  m.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
      vec2 stain=(vMapUv-.5)*2.;
      float speck=texture2D(map,vMapUv*vec2(2.,3.)).g;
      if(length(stain)>.74+.92*(speck-.11))discard;
      diffuseColor.rgb*=texture2D(map,vMapUv).rgb*(.62+.83*speck);
    `)
  }
  const patches=new T.InstancedMesh(g,m,212)
  const dummy=new T.Object3D()
  let k=0
  for(const side of [-1,1]){
    for(let n=0;n<106;n++){
      const z=n*.204-15.284+.034*Math.cos(n)
      const x=side*(4.78+.28*Math.sin(n*2.19)+.14*Math.sin(n*1.14))
      dummy.position.set(x,-.003,z)
      dummy.scale.set(.262+.145*Math.sin(n*2.34),.71+.17*Math.sin(n*1.89),.37+.23*Math.cos(n*3.97))
      dummy.rotation.y=Math.sin(n*1.77)*.58
      dummy.updateMatrix()
      patches.setMatrixAt(k++,dummy.matrix)
    }
  }
  patches.name='Moss / attached to parapet foot'
  patches.receiveShadow=true
  scene.add(patches)
}
