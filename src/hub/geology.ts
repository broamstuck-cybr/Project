import { T, pi, cos, sin, type Kit, rock } from './kit.ts'

const bands = [
  [-.12, 1, 0], [.06, .91, .019], [.25, .86, .083], [.4, .72, .068],
  [.53, .76, .12], [.71, .59, .105], [.82, .44, .151], [.95, .22, .168], [1, .06, .15],
] as const

// Solid silhouettes from section lofts. Broad seams define sediment layers;
// later only surface normals/albedo carry the small fissures.
function stratified(seed: number, perimeter=21) {
  const positions: number[] = [], triangles: number[] = []
  for (const [j,[y,r,shift]] of bands.entries()) {
    for (let i=0;i<perimeter;i++) {
      const a=2*pi*i/perimeter
      const ribs=1 + .118*cos(a*3+seed*2.2) + .083*sin(a*5+seed) + .034*sin(a*7+j*.41)
      const cut=.12*sin(7*a+seed*1.3)+.057*cos(12*a+j*.49+seed)
      const ledge=1.+.14*cos(3*a+seed)+cut+.045*sin(j*2.31+seed)
      const slope=sin(2*a+seed*.7)*.1*(.33+j*.08)+.044*cos(6*a+seed)*r
      positions.push(r*cos(a)*ribs*ledge+shift*(1.+cos(seed)), y+slope, r*sin(a)*ribs*ledge)
    }
  }
  for(let j=0;j<bands.length-1;j++) for(let i=0;i<perimeter;i++){
    const a=j*perimeter+i, b=j*perimeter+(i+1)%perimeter, c=a+perimeter, d=b+perimeter
    triangles.push(a,c,b,b,c,d)
  }
  const last=(bands.length-1)*perimeter
  for(let i=1;i<perimeter-1;i++)triangles.push(last,last+i+1,last+i)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setIndex(triangles)
  g.computeVertexNormals()
  return g
}
const seeds=[0.1,1.67,3.14,5.67]
const sections=seeds.map(seed=>stratified(seed))
const spurs=seeds.map(seed=>stratified(seed,9))
const crown=new T.OctahedronGeometry(1)
export function sculptStack(kit: Kit, x: number, z: number, w: number, h: number, d: number, color: number, seed: number) {
  const g=sections[seed % sections.length]!
  const spur=spurs[seed % spurs.length]!
  kit.at(x,-11.85,z,seed*.87,() => {
    kit.add(g,0,0,0,w,h,d,color,rock)
    // Parallel fracture planes, leaning spurs and wind-pruned crowns. The
    // islands are outside the local transport grid and share one sector bin.
    for(let i=0;i<2;i++) {
      const sign=i===1?-1:1
      const scale=.52+.18*cos(seed+3.61*i)
      kit.at(w*sign*(.27+.23*i),0,d*.44*sin(seed+i),seed*.36+i,
        ()=>kit.add(spur,0,0,0,w*scale,h*(.68+.23*sin(seed*.61+i*4)),d*.45,color,rock),
        sin(seed+i)*.14,sign*.15)
    }
    if(h>8 && seed%4!==1)for(let i=0;i<13;i++){
      const x0=(.12+.18*cos(seed)+.22*sin(i*3.41))*w
      const z0=.204*cos(i*2.41)*d
      const base=h*(.75-.043*sin(i))
      const height=h*(.25+.115*sin(seed+4.22*i))
      for(let j=0;j<3;j++){
        const r=(.89+.27*sin(i))*(1.-.223*j)*Math.min(w*.1,1.1)
        kit.add(crown,x0+.14*j,base+height*(.5+.23*j),z0,r,height*.36,r*.89,j===2?0x405454:0x2f4343,rock)
      }
    }
  })
}
