import * as T from 'three'

// The bounds are not the fire silhouette. Integrate incandescent gas along a
// camera ray inside each brazier, including when looking down or in a mirror.
// The flow is evaluated in world metres; there are no camera-facing planes.
const noise=`
  float h(vec3 p){
    p=fract(p*vec3(.1031,.103,.0973));
    p+=dot(p,p.yxz+33.33);
    return fract((p.x+p.y)*p.z);
  }
  float field(vec3 p){
    vec3 cell=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    vec3 x=vec3(1,0,0),y=vec3(0,1,0),z=vec3(0,0,1);
    return mix(mix(mix(h(cell),h(cell+x),f.x),mix(h(cell+y),h(cell+x+y),f.x),f.y),
      mix(mix(h(cell+z),h(cell+x+z),f.x),mix(h(cell+y+z),h(cell+x+y+z),f.x),f.y),f.z);
  }
`
const vertex=`
  varying vec3 eye,entry;
  varying float phase;
  varying vec4 pathZW;
  void main(){
    vec3 base=instanceMatrix[3].xyz;
    eye=cameraPosition-base;
    entry=position;
    phase=dot(base.xz,vec2(2.71,4.13));
    gl_Position=projectionMatrix*viewMatrix*vec4(position+base,1.);
    // The mirror projection has an oblique near plane: use the actual
    // projected ray, not a formula hard-coded to a perspective near/far.
    pathZW=vec4(gl_Position.zw,(projectionMatrix*vec4(0.,0.,0.,1.)).zw);
  }
`

export function hearth(scene:T.Scene,clock:T.IUniform<number>,centres:T.Vector3[],embers:number[],atlas?:T.Texture){
  const fire=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,premultipliedAlpha:true,
    uniforms:{time:clock,emberAtlas:{value:atlas??null}},vertexShader:vertex,
    fragmentShader:noise+`
      uniform float time;
      uniform sampler2D emberAtlas;
      varying vec3 eye,entry;
      varying float phase;
      varying vec4 pathZW;
      float emberMask(vec2 p,float frame){
        vec2 cell=vec2(mod(frame,2.),floor(mod(frame,4.)*.5));
        vec4 sampleFire=texture2D(emberAtlas,.5*(cell+clamp(p,.024,.976)));
        return sampleFire.a*sampleFire.r;
      }
      void main(){
        vec3 ray=normalize(entry-eye);
        vec3 bounds=vec3(ray.x>0.?.91:-.91,ray.y>0.?1.63:0.,ray.z>0.?.91:-.91);
        vec3 farEdge=(bounds-entry)/(ray+vec3(1.e-7));
        float lengthOfRay=max(0.,min(min(farEdge.x,farEdge.y),farEdge.z));
        float t=time+phase;
        const int samples=16;
        float ds=lengthOfRay/float(samples);
        float integral=0.,peak=0.,corona=0.,first=lengthOfRay;
        vec3 hottest=vec3(0.);
        for(int i=0;i<samples;i++){
          vec3 p=entry+ray*(float(i)+.5)*ds;
          float y=p.y;
          vec2 drift=vec2(.137*y+.093*sin(7.*y-4.9*t),.044*cos(8.*y-4.*t))*y;
          p.xz-=drift;
          float r=length(p.xz);
          float radial=1.-smoothstep(.37,.66,r);
          float vertical=1.-smoothstep(.85,1.38,y);
          corona+=ds*exp(-5.8*(r*r+y*y*.64))*radial;
          if(r>.66||y>1.38)continue;
          vec3 uv=p*vec3(4.7,2.3,4.7)+vec3(phase+t*.16,-3.19*t,phase*.13);
          float swirl=field(uv);
          float tongue=.63*swirl+.25*field(uv*2.21+swirl*1.44)+.12*field(uv*4.21);
          float heat=.551-1.54*r-.591*y+(tongue-.46)*1.46;
          float gas=smoothstep(-.07,.075,heat)*radial*vertical;
          integral+=ds*gas;
          if(gas>.10)first=min(first,(float(i)+.5)*ds);
          float intensity=gas*clamp(.11+heat*1.63-y*.09,0.,1.);
          if(intensity>peak){peak=intensity;hottest=p;}
        }
        float burn=1.-exp(-3.47*integral);
        vec3 colour=mix(vec3(2.63,.32,.015),vec3(3.3,1.26,.132),smoothstep(.03,.52,peak));
        colour=mix(colour,vec3(3.57,2.73,1.32),smoothstep(.52,1.,peak));
        // The sheet modulates the hottest gas inside the volume. No plane,
        // billboard, screen coordinates or camera-relative projection.
        vec2 axis=vec2(sin(phase),cos(phase));
        vec2 fieldUV=vec2(.51+.68*dot(hottest.xz,axis),.179+.61*hottest.y);
        float frame=t*4.6;
        float lick=mix(emberMask(fieldUV,floor(frame)),emberMask(fieldUV,floor(frame)+1.),
          smoothstep(.04,.96,fract(frame)));
        vec3 emission=burn*colour*(.965+.17*lick)+vec3(.53,.11,.018)*corona;
        // The bounding box is in front of the ironwork, but hot gas is not.
        // Depth-test (never depth-write) the first luminous sample instead.
        vec2 zw=pathZW.xy+(pathZW.xy-pathZW.zw)*first/max(.0001,length(entry-eye));
        #ifdef USE_REVERSED_DEPTH_BUFFER
          gl_FragDepth=zw.x/zw.y;
        #else
          gl_FragDepth=.5+.5*zw.x/zw.y;
        #endif
        gl_FragColor=vec4(emission,0.);
      }`,
  })
  const smoke=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{time:clock},vertexShader:vertex,
    fragmentShader:noise+`
      uniform float time;
      varying vec3 eye,entry;
      varying float phase;
      void main(){
        vec3 ray=normalize(entry-eye);
        vec3 bounds=vec3(ray.x>0.?1.27:-.93,ray.y>0.?2.86:.31,ray.z>0.?1.1:-1.1);
        vec3 d=(bounds-entry)/(ray+vec3(1.e-7));
        float ds=max(0.,min(min(d.x,d.y),d.z))/7.;
        float t=time*.61+phase;
        float density=0.;
        for(int i=0;i<7;i++){
          vec3 p=entry+ray*((float(i)+.5)*ds);
          float y=p.y;
          p.x-=.16*y+.13*sin(4.*y-2.*t);
          float plume=(1.-smoothstep(.12,.44+.12*y,length(p.xz)))*
            smoothstep(.34,1.05,y)*(1.-smoothstep(1.1,2.78,y));
          float eddy=field(p*vec3(3.4,2.,3.4)+vec3(phase,-2.17*t,0.));
          density+=ds*plume*smoothstep(.28,.76,eddy);
        }
        vec3 colour=mix(vec3(.045,.051,.066),vec3(.279,.15,.083),exp(-entry.y));
        gl_FragColor=vec4(colour,min(.28,density*.39));
      }`,
  })
  function volume(name:string,g:T.BufferGeometry,m:T.ShaderMaterial,order:number){
    const mesh=new T.InstancedMesh(g,m,centres.length)
    centres.forEach((p,i)=>mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(p)))
    mesh.name=name;mesh.renderOrder=order
    scene.add(mesh)
  }
  volume('Hearth / smoke',new T.BoxGeometry(2.2,2.55,2.2).translate(.17,1.585,0),smoke,2)
  volume('Hearth / flame',new T.BoxGeometry(1.82,1.63,1.82).translate(0,.815,0),fire,3)
  const sparkGeo=new T.OctahedronGeometry(1,0)
  const sparkMat=new T.ShaderMaterial({
    uniforms:{time:clock},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float time;
      varying float fire;
      void main(){
        vec3 base=instanceMatrix[3].xyz;
        float phase=dot(base,vec3(.87,1.83,2.589));
        float t=fract(phase+time*(.36+.39*fract(phase*23.46)));
        float scale=.46+.52*fract(phase*57.12);
        fire=(1.-smoothstep(.44,.99,t))*smoothstep(.0,.13,t)*scale;
        vec3 p=base+vec3(.31*t+.13*sin(phase*13.+6.*t),2.41*t,.16*sin(phase*21.+4.*t));
        p+=vec3(position.x*.012+position.y*.008,position.y*.037,position.z*.012)*scale;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying float fire;void main(){gl_FragColor=vec4(4.,1.71,.35,fire);}`,
  })
  const sparks=new T.InstancedMesh(sparkGeo,sparkMat,embers.length/3)
  for(let i=0;i<embers.length;i+=3)sparks.setMatrixAt(i/3,new T.Matrix4().makeTranslation(embers[i]!,embers[i+1]!,embers[i+2]!))
  sparks.name='Hearth / rising sparks';sparks.renderOrder=4
  scene.add(sparks)
}
