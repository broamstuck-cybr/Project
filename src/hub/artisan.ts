import { relief } from './tracery.ts'
import { harborDetails } from './harbor-details.ts'
import { Kit, T, bronze, circle, cos, sin, pi, plan, G, I } from './kit.ts'
import { siteFrame, type Site } from './landmarkLayout.ts'

const patterns=['compass','telescope','ivy','wisteria','autumn','stems','glaze','tea','stall'] as const
type Pattern=typeof patterns[number]
export type District=Site|'plaza'
type Recipe={site:District,seed:number,patterns:[Pattern,number,number,number,number,number][]}
function makeSmoothFold() {
  const pts: number[] = [], norms: number[] = [], uvs: number[] = [], idx: number[] = []
  const rows = 4, cols = 3
  for (let r = 0; r <= rows; r++) {
    const v = r / rows
    const width = Math.sin(v * pi)
    const curl = Math.sin(v * pi) * 0.25 - v * v * 0.14
    for (let c = 0; c < cols; c++) {
      const u = (c - 1) * width
      const cup = Math.abs(c - 1) * 0.08
      pts.push(u, curl + cup, v * 2 - 1)
      norms.push(u * 0.35, 1, 0.1)
      uvs.push(c / 2, v)
    }
  }
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols - 1; c++) {
    const a = r * cols + c, b = a + 1, d = a + cols, e = d + 1
    idx.push(a, d, b, b, d, e)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(norms, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
const fold=makeSmoothFold()
const pot=new T.SphereGeometry(1,16,10)
const handle=new T.TorusGeometry(1,.14,8,20)
const blossoms=[0xffb5a0,0xf4727f,0xffc7cc,0xf48b78]
const leaves=[0x717841,0x5a7235,0x55602c,0x94a845,0x406146]
const porcelain=[0x3e7f87,0xacc3b2,0xe7c490,0x445678,0xb8523e]

// These are optional, non-colliding miniatures. Each recipe owns a random
// sequence so entering from another direction cannot shuffle the objects.
export function artisan(recipe:Recipe,target:T.Object3D) {
  const k=new Kit()
  const id=recipe.site
  if(id!=='plaza')k.frame.copy(siteFrame(id))
  let seed=recipe.seed
  const next=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  const choose=(palette:number[])=>palette[Math.floor(next()*palette.length)]!
  if(!Number.isInteger(seed)||!recipe.patterns?.length||recipe.patterns.length>24)throw Error('Invalid detail recipe')
  function leaf(x:number,y:number,z:number,scale:number,color:number,wilt:number){
    k.at(x,y,z,next()*2*pi,()=>k.add(fold,0,0,0,.047*scale,.012*scale,.102*scale,color),wilt,next()*.65)
  }
  function wreath(lilac:boolean) {
    const total=lilac?72:43
    for(let j=0;j<total;j++){
      const a=2*j/(total-1)-1
      const length=.19+next()**2*.93+.17*cos(13*a)
      const chain=()=>{
        const x=lilac?0:4.8*a,z=lilac?4.44:0
        const lean=(next()-.5)*.34
        k.beam([x,0,z],[x+lean,-length,z+.05],.015,.015,0x524127,0)
        for(let i=0;i<9;i++){
          const t=i/9
          leaf(x+lean*t+.06*sin(3*i),-length*t,z+.04,1.38-t,choose(leaves),.23+.69*t)
        }
        if(lilac&&next()<.84){
          const purple=next()<.71
          for(let i=0;i<16;i++){
            const t=i/16,r=.079*(1.-.66*t)
            const color=purple?(i>9?0xe2b8ec:choose([0xc093df,0xb06ebf,0x985cab])):choose(blossoms)
            k.ball(x+lean+r*cos(i*2.4),-length-t*.49,z+r*sin(i*2.4),r,.088,r,color)
          }
        }
      }
      k.at(0,0,0,lilac?a*1.476:0,chain)
    }
  }
  function flowers(){
    circle(4,t=>{for(const a of [t+.38,t+1.19])k.at(0,0,0,a,()=>{
      for(let j=0;j<30;j++){
        const x=(next()-.5)*1.56,z=plan.plaza.basin+.01+next()*.42
        const y=1.2+next()*.37
        k.beam([x,.92,z],[x+.07,y,z-.13],.017,.017,0x4a632e,0)
        leaf(x,1.18,z-.14,.97,choose(leaves),-.53)
        const c=choose(blossoms)
        circle(5,a=>k.at(x+.07,y,z-.13,a,()=>k.add(fold,0,.009,.055,.046,.022,.061,c),-.36))
        k.ball(x+.07,y+.034,z-.13,.029,.023,.029,0xefa635)
      }
    })})
  }
  function starChart(){
    const stars:[number,number][]=[[-.51,5.86],[-.32,6.12],[-.041,6.19],[.23,5.91],[.54,6.09],[.66,6.32]]
    for(let section=0;section<6;section++)k.at(0,.038,0,section*pi/3,()=>{
      let previous:[number,number,number]|undefined
      for(const [angle,r] of stars){
        const d=r+.26*sin(angle*9.71+section*2.146)
        const here:[number,number,number]=[sin(angle*.73)*d,0,cos(angle*.73)*d]
        if(previous)k.beam(previous,here,.018,.019,G,bronze)
        k.add(fold,...here,.082,.024,.081,section%2?I:0x7ac9d2,bronze)
        previous=here
      }
    })
  }

  function lilyPads(){
    for(const [a,size] of [[.52,.81],[2.83,.62],[4.34,1],[5.12,.57]] as const)k.at(0,.019,0,a,()=>{
      k.at(0,0,10.3,0,()=>{
        k.frame.scale(new T.Vector3(size,size,size))
        for(const s of [-1,1]){
          const pad=relief(k,0,s)
          pad([[0,-.22,.009],[.37,-.005,.064],[.634,.049,.018]],0x5e8877,bronze,.008)
          pad([[0,-.214,.01],[.203,.103,.091],[.359,.31,.006]],G,bronze,.01)
        }
        relief(k,0)([[0,-.23,.019],[0,.063,.135],[0,.43,.008]],I,bronze,.012)
      },-pi/2)
    })
  }
  function bottle(x:number,y:number,z:number,color:number) {
    k.at(x,y,z,0,()=>{
      k.add(pot,0,.142,0,.097,.138,.097,color)
      k.cyl(0,.028,0,.063,.046,color)
      k.cyl(0,.284,0,.052,.116,color,0,12,.73)
      k.cyl(0,.34,0,.051,.02,G,bronze)
      for(const h of [.119,.166])k.cyl(0,h,0,.098,.009,I)
    })
  }
  function service() {
    k.box(0,.024,0,.64,.042,.37,0x743822)
    for(const s of [-1,1])k.box(0,.053,.176*s,.65,.026,.012,G,bronze)
    k.add(pot,-.084,.147,0,.128,.112,.121,0x307982)
    k.cyl(-.084,.239,0,.081,.038,0xe6d3ae,0,18,.77)
    k.ball(-.084,.268,0,.026,.022,.026,G,bronze)
    k.add(handle,-.209,.152,0,.083,.091,.051,G,bronze)
    k.beam([-.006,.135,0],[.11,.208,0],.051,.043,0xe6d3ae,0,true)
    for(const s of [-1,1]) {
      k.cyl(.185,.054,.082*s,.077,.014,0xf7e7c2)
      k.cyl(.185,.107,.082*s,.035,.088,0xe8deb5,0,14,1.48)
      k.cyl(.185,.151,.082*s,.053,.008,G,bronze)
      k.cyl(.185,.156,.082*s,.046,.002,0x6c3017)
    }
  }
  function stock(){
    for(const s of [-1,1]){
      const x=.64*s
      for(let j=0;j<5;j++)k.cyl(x,.018+.032*j,0,.219+j*.014,.028,j%2?0x9b5633:0xcca256)
      for(let j=0;j<19;j++){
        const r=.195*Math.sqrt(j/19),a=2.4*j
        const px=x+r*sin(a),pz=r*cos(a)
        k.add(pot,px,.286-.134*j/19,pz,.064,.057,.068,s>0?0xd9522c:0xe6971c)
        if(j%2===0)leaf(px,.332-.134*j/19,pz,.42,choose(leaves),-.32)
      }
    }
    for(let i=0;i<3;i++)bottle(.23*(i-1),0,.081*cos(i*3),choose(porcelain))
    for(const x of [-1.12,1.12]){
      for(let j=0;j<4;j++)k.at(x,.043+.076*j,0,next()*.27,()=>{
        k.box(0,0,0,.31,.069,.288,I)
        k.box(0,0,.143,.33,.079,.021,j%2?0x903631:0x225169)
        k.box(0,0,.156,.124,.015,.006,G,bronze)
      })
    }
  }
  for(const [type,x,y,z,yaw,scale] of recipe.patterns) {
    if(!patterns.includes(type)||![x,y,z,yaw,scale].every(Number.isFinite)||scale<=0||scale>2)throw Error('Unknown ornament')
    k.at(x,y,z,yaw,()=>{
      k.frame.scale(new T.Vector3(scale,scale,scale))
      switch(type){
        case 'wisteria': return wreath(true)
        case 'ivy': return wreath(false)
        case 'stems':return flowers()
        case 'compass':return lilyPads()
        case 'telescope':return starChart()
        case 'tea':return service()
        case 'stall':return stock()
        case 'glaze':for(let i=-7;i<=7;i++)bottle(i*.272,0,.06*sin(i),choose(porcelain));break
        case 'autumn':for(let i=0;i<47;i++){
          const a=next()*2*pi,r=next()**1.4
          leaf(r*1.63*cos(a),.021+.006*next(),.88*r*sin(a),.39+next()*.39,
            choose([0x9d4722,0xd68a31,0xc1352d,0xe2a363,0xbf7763]),.025)
        }
      }
    })
  }
  harborDetails(k,id)
  const group=k.finish('Artisan '+id,target)
  for(const m of group.children)m.castShadow=false
  return group
}
