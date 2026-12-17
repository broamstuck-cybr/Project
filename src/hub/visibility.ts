import * as T from 'three'

// A maximum depth pyramid. Empty samples (depth one) keep a tile visible.
// A rejected cluster has to be entirely behind the farthest occluder.
export function reduceDepth(samples:Float32Array,width:number,height:number) {
  const levels=[{samples,width,height}]
  while(width>1||height>1){
    const w=Math.ceil(width/2),h=Math.ceil(height/2)
    const data=new Float32Array(w*h)
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const i=(y>>1)*w+(x>>1)
      data[i]=Math.max(data[i]!,samples[y*width+x]!)
    }
    levels.push({samples:data,width:w,height:h})
    samples=data;width=w;height=h
  }
  return levels
}
export function behind(pyramid:ReturnType<typeof reduceDepth>,rect:T.Box3) {
  const {min,max}=rect
  if(min.x<0||min.y<0||max.x>=1||max.y>=1||min.z<0||max.z>1)return false
  const first=pyramid[0]!
  const coverage=Math.max((max.x-min.x)*first.width,(max.y-min.y)*first.height)
  const level=Math.min(pyramid.length-1,Math.max(0,Math.floor(Math.log2(coverage/3))))
  const lod=pyramid[level]!,sx=first.width/(2**level),sy=first.height/(2**level)
  for(let y=Math.floor(min.y*sy);y<=Math.floor(max.y*sy);y++)
    for(let x=Math.floor(min.x*sx);x<=Math.floor(max.x*sx);x++)
      if((lod.samples[y*lod.width+x]??1)>=min.z-.000035)return false
  return true
}

export class HarborVisibility {
  private lens:T.PerspectiveCamera
  private capture=new T.Matrix4()
  private prevPose=new T.Matrix4()
  private view=new T.Matrix4()
  private levels:ReturnType<typeof reduceDepth>=[]
  private camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
  private node=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{image:{value:null}},depthWrite:false,depthTest:false,
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`uniform sampler2D image;
    void main(){
      ivec2 origin=ivec2(gl_FragCoord.xy)*8, size=textureSize(image,0);
      float z=0.;
      for(int j=0;j<8;j++)for(int i=0;i<8;i++){
        ivec2 p=origin+ivec2(i,j);
        if(any(greaterThanEqual(p,size)))z=1.;
        else z=max(z,texelFetch(image,p,0).r);
      }
      float code=ceil(z*16777215.);
      gl_FragColor=vec4(mod(code,256.),mod(floor(code/256.),256.),floor(code/65536.),255.)/255.;
    }`
  }))
  private target=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
  private pending=false
  private age=0
  private failed=false
  private root=new T.Scene()
  reads=0
  constructor(lens:T.PerspectiveCamera){
    this.lens=lens
    this.root.add(this.node)
    this.node.frustumCulled=false
  }
  update(renderer:T.WebGLRenderer,depth:T.Texture) {
    if(this.failed||this.pending||this.age++%7!==0)return
    const size=depth.image as {width:number;height:number}
    const w=Math.ceil(size.width/8),h=Math.ceil(size.height/8)
    const rt=renderer.getRenderTarget()
    this.target.setSize(w,h)
    this.node.material.uniforms.image!.value=depth
    this.capture.multiplyMatrices(this.lens.projectionMatrix,this.lens.matrixWorldInverse)
    renderer.setRenderTarget(this.target)
    renderer.render(this.root,this.camera)
    renderer.setRenderTarget(rt)
    this.pending=true
    // PBO transfer: never block draw submission for a CPU depth query.
    renderer.readRenderTargetPixelsAsync(this.target,0,0,w,h,new Uint8Array(w*h*4)).then(bytes=>{
      const pix=new Float32Array(w*h)
      for(let i=0;i<pix.length;i++)pix[i]=(bytes[4*i]!+bytes[4*i+1]!*256+bytes[4*i+2]!*65536)/16777215
      this.levels=reduceDepth(pix,w,h)
      this.prevPose.copy(this.capture)
      this.reads++
    }).catch(()=>{this.levels=[];this.failed=true}).finally(()=>{this.pending=false})
  }
  private corner=new T.Vector3()
  private rect=new T.Box3()
  hidden(box:T.Box3) {
    if(!this.levels.length)return false
    this.view.multiplyMatrices(this.lens.projectionMatrix,this.lens.matrixWorldInverse)
    // A cut, resize or even a modest pan invalidates the prior depth query.
    if(!this.prevPose.equals(this.view))return false
    this.rect.makeEmpty()
    for(let i=0;i<8;i++){
      const p=this.corner.set(i&1?box.max.x:box.min.x,i&2?box.max.y:box.min.y,i&4?box.max.z:box.min.z)
      p.applyMatrix4(this.view)
      if(p.z<0||p.z>=1)return false
      this.rect.expandByPoint(p.multiplyScalar(.5).addScalar(.5))
    }
    return behind(this.levels,this.rect)
  }
  dispose(){this.target.dispose();this.node.material.dispose();this.node.geometry.dispose()}
}
