import * as T from 'three'

// The bounding sphere of a 10 m wide stair tread still intersects the camera
// frustum when the whole strip is behind the eye. Clip its four corners in
// homogeneous space. Dividing before the near clip would jump at grazing angles.
export function mirrorFootprint(plane:T.PlaneGeometry){
  const {width,height}=plane.parameters
  const corners=[[1,1],[-1,1],[-1,-1],[1,-1]].map(
    ([x,y])=>new T.Vector4(x!*width*.5,y!*height*.5,0,1))
  const clip=new T.Matrix4()
  const a=Array.from({length:12},()=>new T.Vector4())
  const b=a.map(()=>new T.Vector4())
  return (camera:T.Camera,world:T.Matrix4,target:T.WebGLRenderTarget)=>{
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(world)
    let prev=a,next=b,n=4
    for(let i=0;i<n;i++)prev[i]!.copy(corners[i]!).applyMatrix4(clip)
    for(const k of [2,0,1])for(const sign of [1,-1]){
      let end=0
      let p=prev[n-1]!,d=p.w+sign*p.getComponent(k)
      for(let j=0;j<n;j++){
        const q=prev[j]!,e=q.w+sign*q.getComponent(k)
        if((d<0)!==(e<0))next[end++]!.lerpVectors(p,q,d/(d-e))
        if(e>=0)next[end++]!.copy(q)
        p=q;d=e
      }
      if(end<3)return false
      const tmp=prev;prev=next;next=tmp;n=end
    }
    let l=1,r=0,t=0,bottom=1
    for(let j=0;j<n;j++){
      const p=prev[j]!
      // The reflected camera reverses X. The unchanged texture matrix still
      // projects the complete plane, including in an oblique or rolled view.
      const x=.5-.5*p.x/p.w,y=.5+.5*p.y/p.w
      l=Math.min(l,x);r=Math.max(r,x);t=Math.max(t,y);bottom=Math.min(bottom,y)
    }
    const {width:w,height:h}=target
    // Guard the original water shader's refraction/ripple and bilinear footprint.
    const margin=Math.ceil(.004*Math.max(w,h))+2
    const x=Math.max(0,Math.floor(l*w)-margin),y=Math.max(0,Math.floor(bottom*h)-margin)
    const x1=Math.min(w,Math.ceil(r*w)+margin),y1=Math.min(h,Math.ceil(t*h)+margin)
    target.scissor.set(x,y,x1-x,y1-y)
    target.scissorTest=true
    return x1>x&&y1>y
  }
}
