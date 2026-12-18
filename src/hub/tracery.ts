import { T, G, bronze, type Kit } from './kit.ts'

type Knot = [x:number, y:number, halfWidth?:number]

// WHY: A convex raised section catches raking light along both edges of the inlay.
export function relief(k:Kit, z:number, side=1) {
  return (knots:Knot[], color=G, material=bronze, radius=.035, lift=0) => {
    const curve=new T.CatmullRomCurve3(knots.map(([x,y])=>new T.Vector3(side*x,y,0)))
    const steps=(knots.length-1)*5
    const p:number[]=[], indices:number[]=[]
    const tangent=new T.Vector3()
    for(let i=0;i<=steps;i++){
      const t=i/steps
      const a=Math.min(knots.length-2,Math.floor(i/5))
      const w=T.MathUtils.lerp(knots[a]![2]??radius,knots[a+1]![2]??radius,i/5-a)
      const d=Math.min(radius,w*.8)
      const v=curve.getPoint(t)
      curve.getTangent(t,tangent)
      const dx=-w*tangent.y, dy=w*tangent.x
      const depth=z+lift
      p.push(v.x+dx,v.y+dy,depth, v.x,v.y,depth+d, v.x-dx,v.y-dy,depth, v.x,v.y,depth-d)
      if(!i)continue
      for(let j=0;j<4;j++){
        const u=4*i+j,b=4*i+(j+1)%4
        indices.push(u-4,b-4,b, u-4,b,u)
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setIndex(indices)
    g.computeVertexNormals()
    k.add(g,0,0,0,1,1,1,color,material)
  }
}
