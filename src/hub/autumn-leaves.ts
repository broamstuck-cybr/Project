import * as T from 'three'

const autumnPigments=new Set([0xffb241,0xe66b39,0xff9837])
export const isAutumnPigment = (rgb: T.Color) => autumnPigments.has(rgb.getHex())

// Real folded leaf blades. Use a stratified spherical crown so a tuft has
// openings from every side, instead of the same flat cluster from every angle.
export function slenderAutumnTuft() {
  const position: number[] = [], color: number[] = []
  const leafCount = 38
  for (let i=0; i<leafCount; i++) {
    const y = 1 - 2 * (i + .5) / leafCount
    const r = Math.sqrt(1-y*y), a = i * 2.39996323
    const ray = new T.Vector3(r*Math.cos(a), y, r*Math.sin(a))
    const side = new T.Vector3(-Math.sin(a),0,Math.cos(a))
    const normal = new T.Vector3().crossVectors(ray,side)
    const base = ray.clone().multiplyScalar(.22+.09*Math.sin(i*5.131))
    const length = .66+.20*Math.sin(i*2.137+.42)
    const width = length*(.20+.04*Math.cos(i*3.17))
    const v = (t:number,w:number,fold:number) => base.clone()
      .addScaledVector(ray,length*t).addScaledVector(side,width*w)
      .addScaledVector(normal,length*fold)
    const p0=v(0,0,0), p1=v(.42,0,.065), p2=v(.72,0,.105), tip=v(1,0,.06)
    const left=[v(.35,-.85,-.025),v(.62,-.65,.02)]
    const right=[v(.35,.85,-.025),v(.62,.65,.02)]
    const emit=(p:T.Vector3,light:number)=>{
      position.push(p.x,p.y,p.z)
      color.push(light,light,light)
    }
    const tri=(a:T.Vector3,b:T.Vector3,c:T.Vector3,gloss:number)=>{
      emit(a,gloss*.84);emit(b,gloss);emit(c,gloss*.92)
    }
    for (const [j,s] of [left,right].entries()) {
      const shade = (j ? .86 : .98) * (.84+.12*Math.sin(i*1.618))
      const t=(a:T.Vector3,b:T.Vector3,c:T.Vector3)=> j ? tri(a,c,b,shade) : tri(a,b,c,shade)
      t(p0,s[0]!,p1);t(p1,s[0]!,s[1]!);t(p1,s[1]!,p2);t(p2,s[1]!,tip)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('color',new T.Float32BufferAttribute(color,3))
  g.setAttribute('uv1',new T.Float32BufferAttribute(new Float32Array(position.length/3*2).fill(-1),2))
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}
