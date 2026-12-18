import { T, pi, cos, sin, type Kit, rock } from './kit.ts'

const showTerraces = new URLSearchParams(globalThis.location?.search).get('shoreProfile') !== 'stock'
const bands = [
  [-.12, 1, 0], [.06, .91, .019], [.25, .86, .083], [.4, .72, .068],
  [.53, .76, .12], [.71, .59, .105], [.82, .44, .151], [.95, .22, .168], [1, .06, .15],
] as const

// Solid silhouettes from section lofts. Broad seams define sediment layers;
// later only surface normals/albedo carry the small fissures.
const terraces = [
  [-.12,1.01,0], [.06,1.02,0], [.22,.98,.035], [.31,.87,.057],
  [.43,.86,.083], [.54,.79,.11], [.61,.72,.11], [.72,.68,.13],
  [.76,.66,.14], [.84,.64,.149], [.91,.53,.162], [.95,.51,.18], [.98,.39,.2], [1,.24,.22],
] as const

function stratified(seed: number, perimeter=21, terrace=false) {
  const positions: number[] = [], triangles: number[] = []
  for (const [j,[y,r,shift]] of (terrace?terraces:bands).entries()) {
    for (let i=0;i<perimeter;i++) {
      const a=2*pi*i/perimeter
      const ribs=1 + .118*cos(a*3+seed*2.2) + .083*sin(a*5+seed) + .034*sin(a*7+j*.41)
      const cut=.12*sin(7*a+seed*1.3)+.057*cos(12*a+j*.49+seed)
      const ledge=1.+.14*cos(3*a+seed)+cut+.045*sin(j*2.31+seed)
      const upper=Math.max(0,(y-.30)/.70)
      const crownWidth=terrace ? r*(1.-upper*(.08+.09*cos(seed*1.49))) : r
      const slope=terrace
        ? r*(.082*sin(a+seed*.36)+upper*(.19*cos(a+seed*.42)+.084*sin(2*a+seed)))
          + upper*.028*cos(3*a+seed)
        : sin(2*a+seed*.7)*.1*(.33+j*.08)+.044*cos(6*a+seed)*r
      positions.push(crownWidth*cos(a)*ribs*ledge+shift*(1.+cos(seed)), y+slope, crownWidth*sin(a)*ribs*ledge)
    }
  }
  const bandCount=(terrace?terraces:bands).length
  for(let j=0;j<bandCount-1;j++) for(let i=0;i<perimeter;i++){
    const a=j*perimeter+i, b=j*perimeter+(i+1)%perimeter, c=a+perimeter, d=b+perimeter
    triangles.push(a,c,b,b,c,d)
  }
  const last=(bandCount-1)*perimeter
  if(terrace){
    const crownVertex=positions.length/3
    positions.push(terraces[terraces.length-1]![2]*(1.+cos(seed)),1.012,0)
    for(let i=0;i<perimeter;i++) triangles.push(crownVertex,last+(i+1)%perimeter,last+i)
  } else for(let i=1;i<perimeter-1;i++)triangles.push(last,last+i+1,last+i)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setIndex(triangles)
  g.computeVertexNormals()
  return g
}
const seeds=[0.1,1.67,3.14,5.67]
const sections=seeds.map(seed=>stratified(seed,showTerraces?27:21,showTerraces))
const spurs=seeds.map(seed=>stratified(seed,showTerraces?13:9,showTerraces))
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
    if(!showTerraces && h>8 && seed%4!==1)for(let i=0;i<13;i++){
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

// The headland uses moderately curved fracture planes, rather than a row of
// five-sided buttresses whose triangular faces turn white in low moonlight.
const ledgeBands=[
  [-.5,1.,-.04],[-.31,1.03,-.05],[-.19,.96,-.026],[-.15,.88,-.016],
  [.008,.87,.01],[.05,.81,.023],[.19,.80,.035],[.22,.73,.048],
  [.37,.70,.064],[.41,.66,.069],[.50,.57,.084],
] as const
function headlandButtress(seed:number){
  const count=16, positions:number[]=[], triangles:number[]=[]
  for(const [j,[y,r,off]] of ledgeBands.entries()){
    for(let i=0;i<count;i++){
      const a=2*pi*i/count
      const edge=(1.+.09*cos(3*a+seed)+.045*sin(5*a+seed*.87))
      const bend=off*cos(1.65*seed)+.018*sin(j*.71+seed)
      const cut=.02*cos(a*2.+seed)+.018*sin(4*a+seed)
      positions.push(cos(a)*r*edge+bend,y+cut,sin(a)*r*edge+off*.41)
    }
  }
  for(let j=0;j<ledgeBands.length-1;j++)for(let i=0;i<count;i++){
    const v=j*count+i,b=j*count+(i+1)%count,c=v+count,d=b+count
    triangles.push(v,c,b,b,c,d)
  }
  const last=(ledgeBands.length-1)*count
  const center=positions.length/3
  positions.push(0,.505,.037)
  for(let i=0;i<count;i++) triangles.push(center,last+(i+1)%count,last+i)
  const mesh=new T.BufferGeometry()
  mesh.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  mesh.setIndex(triangles)
  mesh.computeVertexNormals()
  return mesh
}
export const headlandButtresses=[.21,1.58,2.97,4.87].map(headlandButtress)
