import { T, pi, cos, sin, type Kit, rock } from './kit.ts'

const bands = [
  [-.12, 1, 0], [.06, .91, .019], [.25, .86, .083], [.4, .72, .068],
  [.53, .76, .12], [.71, .59, .105], [.82, .44, .151], [.95, .22, .168], [1, .06, .15],
] as const

// Solid silhouettes from section lofts. Broad seams define sediment layers;
// later only surface normals/albedo carry the small fissures.
function stratified(seed: number) {
  const positions: number[] = [], triangles: number[] = []
  const perimeter = 13
  for (const [j,[y,r,shift]] of bands.entries()) {
    for (let i=0;i<perimeter;i++) {
      const a=2*pi*i/perimeter
      const ribs=1 + .118*cos(a*3+seed*2.2) + .083*sin(a*5+seed) + .034*sin(a*7+j*.41)
      const slope=sin(2*a+seed*.7)*.065*(.33+j*.08)
      positions.push(r*cos(a)*ribs+shift, y+slope, r*sin(a)*ribs)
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
const sections = [0.1, 1.67, 3.14, 5.67].map(stratified)
export function sculptStack(kit: Kit, x: number, z: number, w: number, h: number, d: number, color: number, seed: number) {
  kit.at(x,-11.85,z,seed*.87,() => kit.add(sections[seed % sections.length]!,0,0,0,w,h,d,color,rock))
}
