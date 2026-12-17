import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { alloy } from './finishes.ts'

export interface Course { x:number; y:number; z:number; width:number }

// The seated iron grille and raised bronze work are one mesh repeated on four
// faces of each fire bowl. Parts are defined on an actual 89 cm square pier.
function cisternGrille(){
  const parts:T.BufferGeometry[]=[]
  const brass=0x9d814e,bronze=0x8a6f42,verdigris=0x39756c,iron=0x343842,ironLight=0x636369
  function set(g:T.BufferGeometry,color:number){
    const geom=g.index?g.toNonIndexed():g
    const rgb=new T.Color(color)
    const a=new T.Float32BufferAttribute(new Float32Array(geom.attributes.position!.count*3),3)
    for(let i=0;i<a.count;i++)a.setXYZ(i,rgb.r,rgb.g,rgb.b)
    geom.setAttribute('color',a)
    parts.push(geom)
  }
  function plate(points:number[][],z:number,d:number,color:number){
    const path=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
    const g=new T.ExtrudeGeometry(path,{depth:d,bevelEnabled:true,bevelSegments:1,
      bevelSize:.0027,bevelThickness:.0027,curveSegments:1,steps:1})
    set(g.translate(0,0,z),color)
  }
  function draw(path:number[][],z:number,r:number,col:number){
    const curve=new T.CatmullRomCurve3(path.map(([x,y])=>new T.Vector3(x,y,z)))
    set(new T.TubeGeometry(curve,path.length*2,r,5,false),col)
  }
  plate([[-.434,.383],[-.433,.795],[.433,.795],[.434,.383]],.426,.068,iron)
  for(const sign of [-1,1]){
    for(const x of [0,.409*sign])draw([[x,.4],[x,.778]],.5,.008,bronze)
    for(const y of [.403,.773])draw([[0,y],[.422*sign,y]],.5,.006,brass)
    // Water follows the underside into the ash chute rather than dripping
    // onto the tile at unrelated points.
    for(const y of [.43,.748])plate([[.39*sign,y],[.365*sign,y-.017],[.344*sign,y],[.365*sign,y+.016]],.501,.009,bronze)
    const scroll=[[.032,.469],[.093,.53],[.192,.56],[.219,.632],[.207,.676],
      [.178,.7],[.131,.683],[.123,.649],[.145,.627],[.17,.643]]
    draw(scroll.map(([x,y])=>[x!*sign,y!]),.505,.009,bronze)
    draw([[.392*sign,.423],[.39*sign,.571],[.341*sign,.645],[.26*sign,.698],[.218*sign,.728]],.506,.01,brass)
    draw([[.255*sign,.466],[.291*sign,.534],[.342*sign,.542],[.328*sign,.502],[.305*sign,.502]],.503,.007,verdigris)
    plate([[.021*sign,.597],[.188*sign,.516],[.235*sign,.428],[.105*sign,.47]],.5,.012,ironLight)
    draw([[.159*sign,.443],[.1*sign,.53],[.105*sign,.622],[.064*sign,.692],[0,.764]],.518,.012,brass)
    plate([[0,.463],[.112*sign,.552],[.084*sign,.593],[0,.537]],.513,.026,bronze)
  }
  plate([[0,.507],[.054,.582],[0,.703],[-.054,.582]],.526,.037,brass)
  plate([[0,.533],[.032,.581],[0,.663],[-.032,.581]],.564,.014,verdigris)
  plate([[-.065,.418],[.065,.418],[.089,.478],[0,.518],[-.089,.478]],.53,.031,bronze)
  plate([[-.052,.434],[.052,.434],[.057,.462],[0,.482],[-.057,.462]],.562,.006,iron)
  const grille=mergeGeometries(parts)
  for(const p of parts)p.dispose()
  return grille
}

// Windblown grains settle along the actual cut runs, not uniformly on the field.
// These tiny meshes receive light from the probe grid, not the static atlas.
// The original collision and lightmap geometry stay byte-for-byte identical.
export function traces(scene:T.Scene,courses:Course[],metal:T.MeshStandardMaterial){
  let state=470659
  const rnd=()=>((state=state*16807%2147483647)/2147483647)
  const dummy=new T.Object3D()
  const finish=alloy(metal.clone(),0xffffff,.85,.38)
  finish.vertexColors=true
  const faces=new T.InstancedMesh(cisternGrille(),finish,16)
  faces.name='Chased bronze • ash vents'
  let face=0
  for(const x of [-3.57,3.57])for(const z of [-4.87,5.32])for(let k=0;k<4;k++){
    dummy.position.set(x,0,z);dummy.rotation.set(0,k*Math.PI/2,0)
    dummy.updateMatrix();faces.setMatrixAt(face++,dummy.matrix)
  }
  faces.castShadow=faces.receiveShadow=true
  scene.add(faces)
  const fixed=[faces]

  // Angular split slate with a low, pale fracture face. The stone is never
  // displaced in the shader, so contact points cannot swim across a joint.
  const splinter=new T.BufferGeometry()
  splinter.setAttribute('position',new T.Float32BufferAttribute([
    -.55,-.14,.31,.28,-.14,.45,.49,-.14,-.25,-.03,-.14,-.5,-.41,-.14,-.24,
    -.32,.52,.12,.17,.43,.23,.26,.74,-.15,-.13,.79,-.23
  ],3))
  splinter.setIndex([0,1,6,0,6,5,1,2,7,1,7,6,2,3,7,3,8,7,3,4,8,4,5,8,4,0,5,5,6,7,5,7,8,0,2,1,0,4,2,2,4,3])
  const grain=splinter.toNonIndexed();grain.computeVertexNormals()
  const mineral=new T.MeshStandardMaterial({roughness:.71,metalness:.06,side:T.DoubleSide})
  const sprig=new T.BufferGeometry()
  // Ribbed blades taper and lean away from a single root at the seam.
  const verts:number[]=[],idx:number[]=[]
  for(let k=0;k<7;k++){
    const theta=k*2.4,c=Math.cos(theta),s=Math.sin(theta),lean=.12+.51*rnd(),h=.43+rnd()*.73
    for(let y=0;y<=3;y++){
      const u=y/3,len=.044+u*u*lean
      for(let j=-1;j<=1;j++){
        const w=j*(.074-u*.068),r=len+(j?0:.019)
        verts.push(c*r-s*w,h*u*(1.2-.34*u),s*r+c*w)
        const v=verts.length/3-1
        if(y&&j>-1)idx.push(v-4,v-1,v,v-4,v,v-3)
      }
    }
  }
  sprig.setAttribute('position',new T.Float32BufferAttribute(verts,3));sprig.setIndex(idx);sprig.computeVertexNormals()
  const leaves=new T.MeshStandardMaterial({roughness:.8,side:T.DoubleSide})
  type Entry={mat:T.Matrix4,col:T.Color}
  const piles=new Map<number,[Entry[],Entry[]]>()
  function instance(kind:0|1,x:number,y:number,z:number,w:number,h:number,d:number,color:number,gain:number,heading:number){
    const bin=Math.floor(z/6)
    let lists=piles.get(bin)
    if(!lists){lists=[[],[]];piles.set(bin,lists)}
    // A fan centred on one tread can land on its neighbour after jitter.
    // Re-evaluate the destination instead of floating off the riser.
    const landing=z<6.725?Math.min(0,y):Math.min(9,1+Math.floor((z-6.725)/.55))*.157-(kind===1?.011:.002)
    dummy.position.set(x,landing,z)
    dummy.scale.set(w,h,d);dummy.rotation.set(0,heading,0);dummy.updateMatrix()
    lists[kind].push({mat:dummy.matrix.clone(),col:new T.Color(color).multiplyScalar(gain)})
  }
  const tones=[0x8a7155,0xb19569,0x626167,0x41434c,0x826c56,0xb8ac8e,0x4b4c42]
  function settle(x:number,y:number,z:number,along:boolean,amount:number,root:boolean){
    const scale=root?1.3:.82
    for(let i=0;i<amount;i++){
      const t=(rnd()-.5)*.55,u=(rnd()-.5)*(.028+.21*rnd()**3)
      const w=(.012+.034*rnd()**3)*scale
      instance(0,x+(along?t:u),y-.002,z+(along?u:t),w,w*(.32+rnd()*.61),w*(.43+rnd()*.7),
        tones[Math.floor(rnd()*tones.length)]!,1.02+rnd()*.71,rnd()*6.283)
    }
    if(!root)return
    const h=.057+rnd()**2*.22
    instance(1,x,y-.019,z,h*.74,h,h*.87,rnd()>.43?0x96a442:0x537447,1.2+rnd()*.8,rnd()*6.283)
    for(let k=0;k<3;k++){
      const w=.04+.122*rnd()
      instance(0,x+(rnd()-.5)*.31,y-.004,z+(rnd()-.5)*.29,w,w*.5,w*.84,
        k===0?0x46542b:0x4c4845,.74+rnd()*.53,rnd()*6.28)
    }
  }
  for(const p of courses){
    if(p.z< -14||Math.abs(p.x)<1.3||rnd()<.29)continue
    const along=rnd()<.68
    const x=p.x+(along?(rnd()-.5)*p.width*.67:p.width*.5)
    if(Math.abs(x)<1.49||Math.abs(x)>5.08)continue
    settle(x,p.y,p.z+(along?.494:(rnd()-.5)*.52),along,11+Math.floor(rnd()*19),Math.abs(x)>3.45&&rnd()<.67)
  }
  for(const x of [-3.57,3.57])for(const z of [-4.87,5.32])for(const side of [-1,1]){
    for(let i=0;i<5;i++){
      settle(x+.675*side,-.002,z+(rnd()-.5)*1.23,false,24,rnd()>.35)
      settle(x+(rnd()-.5)*1.4,-.002,z+.664*side,true,26,rnd()>.28)
    }
  }
  for(let j=0;j<9;j++)for(const side of [-1,1])for(let i=0;i<4;i++){
    settle(side*(3.18+1.67*rnd()),.157*(j+1),7+j*.55-.17,true,11,rnd()<.75)
  }
  // Fans form at pedestal corners and the foot of the walls. Keep every
  // strand off the playable centre and align its base to the local step.
  for(const side of [-1,1]){
    for(const [x,z,pad] of [[4.32,-12,.99],[5.05,-.14,1.02],[4.89,10,.74]] as const){
      for(let i=0;i<26;i++){
        const reach=pad+.032+rnd()**2*.29
        const edge=i%3===0
        const back=side*(x-(edge?rnd()*pad:reach))
        const along=z+(rnd()>.51?1:-1)*(edge?reach:rnd()*pad)
        const h=along<6.725?-.003:Math.min(9,1+Math.floor((along-6.725)/.55))*.157
        settle(back,h,along,edge,24+Math.floor(rnd()*8),i%6===2)
      }
    }
  }
  const cells:{mesh:T.InstancedMesh;z:number}[]=[]
  for(const [bin,pile] of piles)for(const k of [0,1] as const){
    const list=pile[k]
    if(!list.length)continue
    const mesh=new T.InstancedMesh(k===0?grain:sprig,k===0?mineral:leaves,list.length)
    mesh.name=k?'Sill ferns':'Sand seams'
    list.forEach(({mat,col},i)=>{mesh.setMatrixAt(i,mat);mesh.setColorAt(i,col)})
    if(k===0)fixed.push(mesh)
    mesh.receiveShadow=true;mesh.castShadow=k===1
    scene.add(mesh);cells.push({mesh,z:6*bin+3})
  }
  const authored=cells.reduce((n,c)=>n+(c.mesh.name==='Sand seams'?c.mesh.count:0),0)
  return {
    fixed,
    cull(z:number){
      for(const cell of cells){
        const limit=cell.mesh.visible?17:16
        cell.mesh.visible=(cell.z-z)**2<limit*limit
      }
    },
    stats:()=>({authored,active:cells.reduce((n,c)=>n+(c.mesh.visible&&c.mesh.name==='Sand seams'?c.mesh.count:0),0)})
  }
}
