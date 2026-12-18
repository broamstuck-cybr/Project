import { T } from './kit.ts'

// WHY: A twig silhouette cut out of a bent surface casts leaf-shaped shadows from either side.
export function leafAtlas() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const pen = canvas.getContext('2d')!
  let seed = 173
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let variant = 0; variant < 4; variant++) {
    pen.save()
    pen.translate(256 + 512 * (variant % 2), 496 + 512 * (variant >> 1))
    pen.beginPath()
    pen.rect(-251,-490,502,501)
    pen.clip()
    const leaf = (x:number, y:number, a:number, size:number) => {
      pen.save()
      pen.translate(x,y)
      pen.rotate(a)
      const factor = variant === 3 ? .39 : .22 + .1 * rnd()
      pen.scale(size * factor, size)
      const shade = Math.floor(182 + rnd()*71)
      const tint = pen.createLinearGradient(0,0,0,-1)
      tint.addColorStop(0,`rgb(${shade*.66},${shade*.68},${shade*.62})`)
      tint.addColorStop(.68,`rgb(${shade},${shade},${shade*.93})`)
      tint.addColorStop(1,'#fffbd9')
      pen.fillStyle = tint
      pen.beginPath()
      const bend = (rnd()-.5)*.72
      pen.moveTo(0,0)
      pen.bezierCurveTo(-.98,-.18,-1.32,-.71,bend,-1)
      pen.bezierCurveTo(1.15,-.68,1.39,-.32,0,0)
      pen.fill()
      pen.fillStyle='rgba(62,41,33,.15)'
      pen.beginPath()
      pen.moveTo(0,0)
      pen.bezierCurveTo(-.24,-.26,.17,-.67,bend,-1)
      pen.bezierCurveTo(1.15,-.68,1.39,-.32,0,0)
      pen.fill()
      pen.fillStyle='rgba(255,251,217,.54)'
      pen.beginPath()
      pen.moveTo(-.05,0)
      pen.quadraticCurveTo(-.13,-.44,bend*.7,-.88)
      pen.quadraticCurveTo(.01,-.44,.05,0)
      pen.fill()
      pen.restore()
    }
    const line = (x:number, y:number, a:number, len:number, width:number) => {
      pen.beginPath()
      pen.moveTo(x,y)
      pen.lineTo(x+len*Math.sin(a), y-len*Math.cos(a))
      pen.strokeStyle='#684f3e'
      pen.lineWidth=width
      pen.lineCap='round'
      pen.stroke()
    }
    const garden = variant===3
    const pairs = garden ? 3 : 5
    const size = garden ? 147 : 96
    line(0,0,0,350,8)
    for(let i=0; i<pairs; i++) {
      const t=i/pairs
      for(const side of [-1,1]) {
        const angle = (1.47 - .8*t + .48*(rnd()-.5))*side
        const reach = (garden?89:125)*(1.-.46*t)
        const y = -45-t*312-rnd()*38
        line(0,y,angle,reach,5)
        for(let j=0;j<(garden?2:4);j++) {
          const s = (j+1)/(garden?2:4)
          leaf(reach*s*Math.sin(angle),y-reach*s*Math.cos(angle),angle+(s===1?0:(j%2?1:-1)*(.48+.62*rnd())),size*(.76+.51*rnd()))
        }
      }
    }
    leaf(0,-338,.16,140)
    pen.restore()
  }
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}

export function sprays(count:number, garden=false, detail=2) {
  const p:number[]=[], n:number[]=[], color:number[]=[], uv:number[]=[], indices:number[]=[]
  const down=new T.Vector3(0,-1,0)
  for(let i=0;i<count;i++){
    const a=i*2.399963, y=garden ? .2+.76*i/count : 1.-2.*(i+.5)/count
    const r=Math.sqrt(1-y*y)
    const axis=new T.Vector3(Math.cos(a)*r,y,Math.sin(a)*r)
    const width=new T.Vector3(-Math.sin(a),0,Math.cos(a))
      .applyAxisAngle(axis,.79*Math.cos(i*3.94))
    const normal=new T.Vector3().crossVectors(width,axis)
    const quadrant=garden?3:i%3
    const reach=(garden?1.24:.92)+.17*Math.sin(i*5.12)
    const span=garden ? .56 : .67+.14*Math.cos(i*6.83)
    const rows=detail===2?2:1
    const cols=detail===0?2:3
    for(let j=0;j<=rows;j++){
      const t=j/rows
      for(let column=0;column<cols;column++){
        const side=2*column/(cols-1)-1
        const pt=axis.clone().multiplyScalar(t*reach)
          .addScaledVector(width,side*span*(.7+.3*t))
          .addScaledVector(normal,.16*Math.sin(t*3.14)-.15*side*side)
          .addScaledVector(down,(garden ? .41 : .07)+.19*t*t)
        const m=normal.clone().addScaledVector(width,.46*side)
          .addScaledVector(axis,.62*t).normalize()
        p.push(...pt.toArray())
        n.push(...m.toArray())
        const v=(.72+.54*t)*(.96+.1*Math.cos(i*7)+.12*y)
        color.push(v,v,v*(1.04-.16*t))
        uv.push((.5+side*.5+quadrant%2)*.5,(t+1-(quadrant>>1))*.5)
        const k=p.length/3-1
        if(j && column) indices.push(k-cols-1,k-cols,k,k-cols-1,k,k-1)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setIndex(indices)
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(n,3))
  g.setAttribute('color',new T.Float32BufferAttribute(color,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('uv1',new T.Float32BufferAttribute(new Float32Array(p.length/3*2).fill(-1),2))
  return g
}
