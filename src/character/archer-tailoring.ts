import * as T from 'three'

type XYZ=[number,number,number]
type Ring=[number,number,number,number?,number?,number?]
type Part=T.Object3D
type Cloth=T.MeshStandardMaterial
type Tools={
  group:(parent:Part,x?:number,y?:number,z?:number)=>T.Group
  loft:(parent:Part,m:Cloth,rings:Ring[],n?:number)=>T.Mesh
  surface:(parent:Part,m:Cloth,rows:XYZ[][])=>T.Mesh
  fillet:(parent:Part,m:Cloth,points:XYZ[],r?:number)=>void
  jewel:(parent:Part,x:number,y:number,z:number,w:number,h:number,m:Cloth)=>void
  plate:Cloth,edge:Cloth,black:Cloth,cloth:Cloth,dark:Cloth,glow:Cloth
  linen:Cloth,violet:Cloth,binding:Cloth,mantle:Cloth,lining:Cloth
}
type Arm={s:number,shoulder:T.Group,elbow:T.Group,hand:T.Group}
const seq=<V>(n:number,callback:(i:number)=>V)=>Array.from({length:n},(_,i)=>callback(i))
const V=(p:XYZ)=>new T.Vector3(...p)
const middle=(line:XYZ[],n:number)=>{
  const curve=new T.CatmullRomCurve3(line.map(V))
  return curve.getSpacedPoints(n).map(p=>p.toArray())
}

// Measured seams, in head space. A continuous brow and wide flared neck
// opening leave room for the separately sculpted face and fringe. The hem
// has its own return and embroidered binding, not a painted head texture.
export function hoodPattern(){
  const sections:XYZ[][]=[
    [[.113,-.041,.088],[.14,.007,.113],[.141,.078,.126],[.124,.148,.145],[.088,.207,.157],[.042,.249,.162],[0,.269,.164]],
    [[.127,-.048,.062],[.147,.012,.082],[.15,.081,.095],[.136,.159,.105],[.109,.224,.119],[.061,.257,.124],[0,.277,.127]],
    [[.145,-.055,.038],[.152,.007,.047],[.154,.096,.06],[.145,.17,.076],[.123,.226,.081],[.066,.263,.087],[0,.281,.082]],
    [[.153,-.065,-.022],[.159,.026,-.012],[.15,.107,-.001],[.148,.172,.003],[.116,.227,.016],[.063,.261,.017],[0,.276,.022]],
    [[.168,-.049,-.068],[.149,.012,-.064],[.154,.086,-.065],[.136,.16,-.059],[.111,.221,-.055],[.065,.253,-.047],[0,.264,-.042]],
    [[.146,-.049,-.122],[.15,.021,-.111],[.137,.082,-.108],[.122,.158,-.103],[.095,.203,-.097],[.057,.229,-.1],[0,.243,-.092]],
    [[.113,-.058,-.158],[.114,.01,-.151],[.105,.08,-.145],[.092,.147,-.141],[.064,.176,-.136],[.035,.195,-.137],[0,.203,-.133]],
    [[.068,-.071,-.181],[.065,-.022,-.178],[.061,.033,-.178],[.059,.091,-.168],[.046,.132,-.161],[.026,.149,-.158],[0,.16,-.157]],
  ]
  const shell=sections.map((a,j)=>{
    const full:XYZ[]=[...a.slice(0,-1).map(([x,y,z]):XYZ=>[-x,y,z]),...a.slice().reverse()]
    return middle(full,44).map(([x,y,z],i):XYZ=>{
      const seam=Math.exp(-Math.abs(i-22)*1.18)
      const tuck=j<2?0:Math.sin(1.49*i+.53*j)*.003*(1-Math.max(0,y)*2.2)
      const lip=Math.max(0,1-j*.32),brow=T.MathUtils.smoothstep(y,.065,.236)
      const offset=Math.sin(.37*i-.24*j)*.0026
      return [x*(1-.053-.078*lip)+Math.sign(x)*tuck+offset,
        y*.972+.0015*seam+Math.min(0,x)*.044-lip*(.021*brow+.006*Math.sin(.44*i+.9)),
        z+.0018*seam-lip*(.027*brow+.01*Math.sin(.31*i)+.003)]
    })
  })
  // Sew the last rear arch to a low centre pleat without a polar fan.
  const end=shell.at(-1)!
  const back=seq(12,j=>end.map(([x,y,z],i):XYZ=>{
    const u=j/11
    return [x*(1-u)+.069*(i/22-1)*u,y*(1-u)-u*(.083-.009*Math.cos(i*.34)),
      z-.025*Math.sin(Math.PI*u)*Math.sin(Math.PI*i/44)+u*(.003-.022*Math.sin(Math.PI*i/44))]
  }))
  return {shell,back}
}

function cowl(c:Tools,head:T.Group){
  const {surface,fillet,loft,jewel,dark,black,plate,edge,glow}=c
  const {shell,back}=hoodPattern()
  const outer=surface(head,dark,[...shell,...back.slice(1)])
  outer.name='Athy / bias-cut hood'
  // Recessed matte underside, with the turned edge stitched into the shell.
  // These faces carry no light of their own, even under a backlit portal.
  const inset=[...shell,...back.slice(1)].map(row=>row.map(([x,y,z]):XYZ=>[
    x*.972,y*.98,z*.981-.001,
  ]))
  surface(head,c.lining,inset)
  const face=shell[0]!
  const seam=(height:number,depth:number)=>face.map(([x,y,z]):XYZ=>[x*(1-height),y*(1-height),z+depth])
  surface(head,c.lining,[seam(.038,-.009),seam(.031,.001),seam(.019,.002),seam(0,0)])
  // Bind directly to the cut line. A zigzag floating between two sizes of
  // shell vanishes into the fabric at grazing angles, especially in profile.
  function parallel(f:number):XYZ[]{
    return face.map(([x,y,z],i)=>{
      const [a,b,c]=shell[1]![i]!
      return [T.MathUtils.lerp(x,a,f)*1.018,T.MathUtils.lerp(y,b,f)*1.013,T.MathUtils.lerp(z,c,f)+.002]
    })
  }
  fillet(head,black,parallel(.105),.00266)
  const near=parallel(.24),far=parallel(.41)
  fillet(head,edge,near.map((v,index)=>index%2?v:far[index]!),.00102)
  fillet(head,black,shell.map(row=>row[22]!),.0019)
  for(const s of [-1,1]) {
    const fold=shell.map(row=>row[22+12*s]!)
    fillet(head,black,fold,.003)
  }
  // A face-covering sable half mask, only for the fallback. No visor horns
  // or bright plate cap. Leave it out if a sculpted head is installed.
  const guard=c.group(head)
  guard.name='Athy / temporary mask'
  loft(guard,black,[[-.033,.072,.066],[.007,.072,.088,0,.015],[.063,.097,.112,0,.006],
    [.115,.109,.113],[.187,.113,.112],[.23,.071,.059],[.235,.018,.019]],24)
  const half=seq(5,j=>seq(23,i=>{
    const a=(i-11)/11*1.39,r=.092+.018*j/4
    return [Math.sin(a)*r,.002+.019*j+.017*Math.abs(a)+.006*Math.cos(4*a),.017+(.109+.006*j/4)*Math.cos(a)] as XYZ
  }))
  surface(guard,plate,half)
  fillet(guard,edge,half.at(-1)!, .002)
  for(const side of [-1,1]){
    const eye:XYZ[]=[[.017*side,.111,.117],[.043*side,.12,.109],[.073*side,.129,.09]]
    surface(guard,glow,[eye,eye.map(([x,y,z],i):XYZ=>[x,y-(i===1?.009:.002),z+.0008])])
    fillet(guard,black,[[.01*side,.123,.119],[.052*side,.14,.103],[.089*side,.137,.079]],.0061)
  }
  jewel(guard,0,.074,.133,.009,.015,edge)
}

function doublet(c:Tools,body:T.Group,limbs:Arm[]){
  const {loft,group,surface,fillet,jewel,black,linen,edge,cloth,plate}=c
  // Close-fitted waxed leather over a loose linen undershirt. The throat
  // opening, crossed cords and shoulder strap stay with the breathing chest.
  loft(body,linen,[[.283,.163,.123],[.4,.169,.118],[.466,.181,.108],[.531,.118,.093],
    [.541,.079,.074],[.563,.079,.061],[.578,.059,.058]],24)
  loft(body,black,[[-.063,.21,.137],[.018,.195,.142],[.102,.158,.12],[.177,.145,.118],
    [.267,.161,.141],[.341,.186,.159],[.41,.199,.15],[.448,.197,.14,0,0,.057]],30)
  // The dark underlayer closes at the neck. Two thin overlapping bias
  // panels run obliquely into the brooch instead of forming a rigid ring.
  loft(body,c.lining,[[.472,.121,.103],[.511,.099,.088],[.535,.076,.068],
    [.551,.068,.06],[.566,.056,.055],[.574,.05,.05]],25)
  for(let k=0;k<2;k++){
    const fold=seq(5,j=>seq(29,i=>{
      const u=i/28,a=(u-.45)*Math.PI*1.23+(k?.71:-.92)
      const t=j/4,r=.095+.018*Math.sin(Math.PI*t)-.017*t
      return [r*Math.sin(a),.504+.023*k+.035*t+.015*Math.sin(a+.62*k)+.013*(u-.5),
        Math.cos(a)*(r+.008)+.011] as XYZ
    }))
    surface(body,k?c.dark:black,fold)
    fillet(body,c.lining,fold.at(-1)!, .0026)
  }
  const drapes:(()=>void)[]=[]
  for(const s of [-1,1]){
    const rim:XYZ[]=[[.033*s,.101,.122],[.029*s,.181,.119],[.032*s,.27,.141],[.042*s,.337,.159],[.054*s,.405,.154]]
    fillet(body,plate,rim,.009)
    fillet(body,edge,[[.102*s,.084,.096],[.09*s,.182,.093],[.098*s,.269,.119],[.125*s,.349,.124],[.139*s,.407,.113]],.0021)
    for(let j=0;j<5;j++){
      const a=rim[j]!, b=rim[Math.min(j+1,4)]!
      jewel(body,a[0],a[1],a[2]+.01,.007,.007,edge)
      if(j<4)fillet(body,linen,[[a[0],a[1],a[2]+.011],[0,(a[1]+b[1])/2,(a[2]+b[2])/2+.016],
        [-b[0],b[1],b[2]+.011]],.0026)
    }
    // Short capelets drape over, rather than intersect, the lifted sleeve.
    const mantle=seq(14,j=>seq(35,i=>{
      const t=j/13,a=-.036+Math.PI*1.025*i/34
      const k=Math.sin(a),lip=s>0?1:.39
      const crease=.008*Math.sin(9*a+s*1.37)*Math.sin(Math.PI*t*.86)
      const width=.103+.217*t+.066*Math.sin(Math.PI*t)+crease
      const length=.127+.081*k*lip+.0065*Math.cos(a*6+.2*s)*t+.025*Math.cos(a+.14)*s
      return [k*width*s,.55-length*t+.009*Math.sin(6*a+.4*s)*t+.007*Math.sin(a*5.+1.3*s),
        Math.cos(a)*(.106+.079*t+.013*Math.sin(Math.PI*t))+.01*Math.sin(4*a+s)*t+crease] as XYZ
    }))
    const protective=surface(body,c.binding,mantle)
    protective.frustumCulled=false
    protective.name='Athy / shoulder drape '+s
    const pos=protective.geometry.attributes.position!
    const rest=pos.clone()
    const arm=limbs.find(o=>o.s===s)!
    const tip=new T.Vector3(),point=new T.Vector3(),delta=new T.Vector3()
    // Roll the hem over the sleeve at every lift. The grip may cross the
    // body in under 100ms, so solve this contact after the arm's IK pass.
    drapes.push(()=>{
      tip.copy(arm.elbow.position).applyQuaternion(arm.shoulder.quaternion)
      const anchor=arm.shoulder.position
      const inverse=1/tip.lengthSq()
      for(let i=0;i<pos.count;i++){
        point.fromBufferAttribute(rest,i)
        delta.subVectors(point,anchor)
        const f=T.MathUtils.clamp(delta.dot(tip)*inverse,0,1)
        delta.addScaledVector(tip,-f)
        const d=delta.length(),r=.102+.007*f
        if(d<r&&d>1e-6)point.addScaledVector(delta,(r-d)/d)
        pos.setXYZ(i,point.x,point.y,point.z)
      }
      pos.needsUpdate=true
      protective.geometry.computeVertexNormals()
    })
  }
  const cross:XYZ[]=[[-.179,.121,.013],[-.125,.212,.084],[-.053,.3,.16],
    [.015,.371,.19],[.101,.454,.178],[.16,.487,.137],[.22,.492,.054],
    [.236,.486,-.014],[.209,.458,-.113],[.152,.437,-.165],[.073,.389,-.186]]
  const strips=[-.019,.019].map(delta=>cross.map(([x,y,z]):XYZ=>[x+delta*.81,y-delta*.55,z+.006]))
  surface(body,black,strips)
  for(const side of strips)fillet(body,plate,side,.0033)
  for(const [i,p] of cross.entries())if(i%2)jewel(body,p[0],p[1],p[2]+(p[2]>0?.011:-.011),.006,.007,edge)
  const pin=group(body,.099,.457,.193)
  pin.rotation.y=.39;pin.rotation.z=-.58
  const crescent:XYZ[]=[[-.033,.021,.004],[-.023,.036,.007],[.015,.043,.007],
    [.033,.011,.007],[.013,-.031,.007],[-.022,-.02,.008],[-.008,.017,.007],[.018,.008,.006]]
  fillet(pin,edge,crescent,.0044)
  fillet(pin,edge,[[.028,.029,.014],[.018,.008,.012],[-.015,-.035,.011],[-.016,-.063,.017]],.0027)
  jewel(pin,0,0,.008,.019,.028,plate)
  jewel(pin,0,0,.017,.012,.018,cloth)
  loft(body,cloth,[[.015,.201,.15],[.032,.207,.153],[.047,.2,.147],[.079,.186,.139],[.107,.161,.122]],30)
  const belt=group(body,0,.024)
  belt.rotation.z=.11
  loft(belt,black,[[-.038,.212,.152],[-.028,.219,.159],[.023,.21,.158],[.034,.203,.149]],30)
  for(const y of [-.024,.021])loft(belt,plate,[[y,.216,.16],[y+.004,.215,.161]],30)
  fillet(belt,edge,[[-.042,-.023,.165],[-.035,.024,.167],[.044,.021,.165],[.044,-.024,.166],[-.042,-.023,.165]],.005)
  fillet(belt,edge,[[.037,0,.174],[.016,.002,.175],[-.012,.002,.173]],.0034)
  const purse=group(belt,-.194,-.048,.066)
  purse.rotation.y=-1.03;purse.rotation.z=-.1
  loft(purse,black,[[-.098,.063,.03],[-.084,.074,.043],[.007,.071,.04],[.027,.06,.029]],16)
  const flap:XYZ[][]=[[[-.063,.032,.032],[0,.037,.042],[.063,.032,.032]],
    [[-.073,-.025,.033],[0,-.055,.048],[.073,-.025,.033]]]
  surface(purse,black,flap)
  fillet(purse,edge,flap.at(-1)!, .0022)
  jewel(purse,0,-.039,.049,.008,.009,edge)
  return ()=>{for(const drape of drapes)drape()}
}

// The bow case and broadheads are not billboards. The rear carrier is also
// the collision frame for the mantle below. Every nock is visible in profile.
function quiver(c:Tools,body:T.Group){
  const {group,loft,fillet,surface,jewel,edge,plate,black,glow,violet}=c
  const q=group(body,-.173,.277,-.273)
  q.name='Athy / quiver'
  q.rotation.z=.406;q.rotation.x=-.043
  loft(q,black,[[-.306,.036,.036],[-.275,.057,.05],[.173,.067,.059],
    [.227,.075,.065],[.231,.067,.054],[.14,.062,.046]],24)
  for(const y of [-.253,.106,.187]){
    const r=.062+(y+.29)*.028
    loft(q,plate,[[y,r,r*.85],[y+.006,r+.004,r*.85+.004],[y+.024,r+.002,r*.85+.004]],20)
    loft(q,edge,[[y+.006,r+.005,r*.85+.005],[y+.009,r+.005,r*.85+.005]],20)
  }
  for(const side of [-1,1]){
    fillet(q,black,[[side*.051,-.13,.017],[side*.059,-.12,.106],[side*.047,-.09,.154]],.013)
    fillet(q,black,[[side*.059,.134,.017],[side*.061,.124,.11],[side*.037,.101,.16]],.013)
    fillet(q,edge,[[0,-.238,-.055],[side*.048,-.053,-.049],[0,.102,-.061]],.0036)
  }
  for(let j=0;j<6;j++){
    const a=j*Math.PI/3
    const arrow=group(q,.042*Math.sin(a),.165,.034*Math.cos(a))
    arrow.rotation.x=Math.cos(a)*.061;arrow.rotation.z=-.095*Math.sin(a)
    const tip=.29-.013*(j%3)+.007*Math.sin(j)
    loft(arrow,plate,[[0,.0045,.0045],[tip,.004,.004]],7)
    for(const f of [-1,1]){
      surface(arrow,violet,[[[0,tip-.139,0],[.002*f,tip-.125,0],[.003*f,tip-.012,0]],
        [[.009*f,tip-.126,.002],[.016*f,tip-.099,.002],[.013*f,tip-.025,.001]]])
    }
    jewel(arrow,0,tip,0,.0068,.019,glow)
  }
  return q
}

function cloak(c:Tools,body:T.Group,q:T.Group){
  const {surface,cloth}=c
  q.updateMatrix()
  const toQuiver=q.matrix.clone().invert(), probe=new T.Vector3()
  // Rear gores are pinned through the two baldric buckles; the hem has
  // unequal lappets. Age, tension and gusts propagate away from the collar.
  const rowCount=24,colCount=40
  const rests=seq(rowCount+1,j=>seq(colCount+1,i=>{
    const t=j/rowCount,u=i/colCount*2-1
    const tooth=({4:.05,10:.097,12:.025,15:.035,16:.095,18:.048,24:.025,26:.113,31:.027,35:.056,36:.103}[i]??0)
    const length=1.197-.187*u*u-.164*u+.057*Math.cos(u*7.5)+.04*Math.sin(16*u+.34)
    const crease=18*u-.88*t+1.3*Math.sin(5*u+2*t)
    const fold=Math.sin(crease)+.41*Math.sin(37*u+.46*t)+.19*Math.sin(29*u-3*t)
    const gather=Math.max(0,1-t*4)
    return [u*(.21+.123*t+.035*Math.sin(Math.PI*t)),.453-t*length+tooth*t**7,
      -.19+.088*u*u-.035*t-.248*t*t+(.013+.019*t)*fold+.043*gather] as XYZ
  }))
  const mesh=surface(body,c.mantle,rests)
  mesh.name='Athy / wind mantle';mesh.frustumCulled=false
  const pos=mesh.geometry.getAttribute('position')
  const ribbon=seq(21,j=>seq(6,i=>{
    const t=j/20,u=i/5-.5
    return [.033+.018*t+(.097+.029*t)*u,-.001-.598*t+.065*t*Math.sin(u*4)*t**5,
      .161+.042*t+.018*Math.sin(i*1.23+2*t)] as XYZ
  }))
  const tail=surface(body,cloth,ribbon)
  tail.name='Athy / knot';tail.frustumCulled=false
  const strip=tail.geometry.getAttribute('position')
  let sway=0,lag=0
  function update(dt:number,t:number,speed:number,reset:boolean){
    const wind=Math.min(1,speed/6.6)
    if(reset){sway=0;lag=0}
    sway=T.MathUtils.damp(sway,wind,9,dt)
    lag=T.MathUtils.damp(lag,sway,6,dt)
    for(let j=0;j<=rowCount;j++){
      const f=j/rowCount,lower=T.MathUtils.smoothstep(f,.27,1)
      for(let i=0;i<=colCount;i++){
        const u=i/colCount*2-1
        const [x,y,z]=rests[j]![i]!
        const gust=2.55*t-5.91*f+.74*u
        const shift=(.055*Math.sin(gust)+.043*Math.sin(gust*1.43)+.058)*lower
        probe.set(x+shift,
          y+lower*(.23*lag+.035*Math.cos(gust+u)),
          z-(.285*lag+.18*sway+.07*Math.sin(gust))*lower)
        probe.applyMatrix4(toQuiver)
        if(probe.y>-.334&&probe.y<.253&&Math.abs(probe.x)<.13){
          const pin=T.MathUtils.smoothstep(probe.y,-.334,-.302)*(1-T.MathUtils.smoothstep(Math.abs(probe.x),.084,.13))
          probe.z+=pin*Math.max(0,.087-probe.z)
        }
        probe.applyMatrix4(q.matrix)
        pos.setXYZ(j*(colCount+1)+i,probe.x,probe.y,probe.z)
      }
    }
    for(let j=0;j<ribbon.length;j++){
      const f=j/20
      for(let i=0;i<6;i++){
        const [x,y,z]=ribbon[j]![i]!
        strip.setXYZ(j*6+i,x+f*.042*Math.sin(2.34*t-4*f),
          y+.068*f*lag,z+f*(.029+.023*Math.cos(2.34*t-4*f)+.18*sway))
      }
    }
    pos.needsUpdate=strip.needsUpdate=true
    mesh.geometry.computeVertexNormals();tail.geometry.computeVertexNormals()
  }
  return update
}

function sleeves(c:Tools,{s,shoulder,elbow}:Arm){
  const {loft,fillet,jewel,linen,black,edge,plate}=c
  const gathers:Ring[]=[[-.345,.048,.053,s*.079],[-.321,.069,.067,s*.077],
    [-.312,.075,.074,s*.075],[-.302,.071,.075,s*.073],[-.281,.076,.076,s*.072],
    [-.266,.089,.086,s*.067],[-.251,.087,.087,s*.063],[-.228,.077,.079,s*.06],
    [-.207,.083,.088,s*.048],[-.157,.081,.083,s*.041],[-.116,.081,.079,s*.028],
    [-.052,.082,.09,s*.017],[.018,.072,.079],[.032,.066,.065],[.046,.049,.041],[.053,.009,.009]]
  c.surface(shoulder,linen,gathers.map(([y,w,d,x=0],j)=>seq(29,i=>{
    const a=i*.5*Math.PI/7
    const puff=(1-Math.abs((j-6)/10))*(j<13?1:.18)
    const fold=(.0049*Math.sin(6*a+2*y)+.0038*Math.cos(10*a-4*y)+.002*Math.sin(11*a+.54*j))*puff
    return [x+(w+fold)*Math.sin(a),y+.013*Math.sin(a+.34*j+.6*s)*puff,(d+fold)*Math.cos(a)] as XYZ
  })))
  loft(shoulder,black,[[-.24,.089,.091,s*.065],[-.212,.087,.087,s*.056]],18)
  loft(shoulder,plate,[[-.231,.09,.092,s*.065],[-.222,.09,.092,s*.062]],18)
  // A long bow guard on the left arm, padded leather on the string hand.
  loft(elbow,black,[[-.324,.046,.047,s*.075,.05],[-.278,.049,.055,s*.068,.044],
    [-.223,.054,.064,s*.054,.038],[-.125,.066,.072,s*.032,.02],[-.054,.068,.075,s*.01,.012],
    [-.031,.073,.075,s*.007,.009],[.027,.057,.061]],16)
  for(const t of [.18,.63,.86]){
    const y=-.3+t*.27,x=s*.075*(1-t),w=.053+.022*t,z=.046*(1-t)
    loft(elbow,plate,[[y,w,w+.005,x,z],[y+.019,w+.003,w+.008,x,z]],14)
    loft(elbow,edge,[[y+.012,w+.003,w+.008,x,z],[y+.016,w+.004,w+.009,x,z]],14)
  }
  const blade:XYZ[]=[[s*.076,-.29,.101],[s*.116,-.213,.087],[s*.09,-.13,.071],[s*.08,-.054,.06]]
  fillet(elbow,edge,blade,.0032)
  jewel(elbow,s*.079,-.143,.081,.013,.034,edge)
}

function gaiter(c:Tools,s:number,hip:T.Group,knee:T.Group,foot:T.Group){
  const {loft,fillet,jewel,black,plate,edge,dark}=c
  // Wraps are fitted to the original two-link IK, including the level sole.
  loft(hip,dark,[[-.496,.066,.074,.045*s],[-.452,.074,.085,.047*s],[-.36,.081,.091,.04*s],
    [-.331,.087,.101,.037*s],[-.217,.096,.107,.027*s],[-.1,.101,.112,.017*s],[.022,.101,.108]],18)
  if(s<0)for(const y of [-.301,-.224]){
    loft(hip,black,[[y,.102,.112,s*.031],[y+.031,.103,.114,s*.031]],18)
    jewel(hip,s*.078,y+.017,.104,.012,.022,edge)
  }
  loft(knee,black,[[-.42,.063,.07,s*.061],[-.374,.06,.069,s*.056],[-.35,.067,.074,s*.052],
    [-.329,.061,.071,s*.05],[-.271,.065,.075,s*.04],[-.194,.074,.087,s*.033],
    [-.119,.081,.093,s*.022],[-.053,.073,.091,s*.012],[.016,.065,.079]],18)
  loft(knee,black,[[-.158,.08,.092,s*.021,0,.027],[-.11,.084,.096,s*.019,0,.017],
    [-.068,.089,.098,s*.013,0,.041],[-.042,.091,.099,s*.012,0,.051]],18)
  loft(knee,plate,[[-.065,.091,.101,s*.013,0,.045],[-.057,.092,.102,s*.012,0,.045]],18)
  for(let i=0;i<5;i++){
    const y=-.343+.043*i
    for(const d of [-1,1])fillet(knee,d===1?c.linen:black,
      [[s*.051-.027*d,y,.068+i*.0044],[s*.045,y+.018,.074+i*.0044],[s*.041+.028*d,y+.037,.069+i*.0044]],.0025)
  }
  loft(foot,black,[[-.109,.064,.143,0,.052],[-.096,.067,.147,0,.056],[-.067,.068,.148,0,.055],
    [-.034,.067,.119,0,.036],[.014,.064,.079],[.046,.068,.078]],20)
  loft(foot,plate,[[-.105,.066,.146,0,.056],[-.097,.068,.149,0,.056]],20)
  loft(foot,black,[[.009,.069,.095,0,.012],[.035,.072,.092,0,.008]],18)
  jewel(foot,.071*s,.019,.027,.012,.016,edge)
}

// A recurved strip cut to a changing cross-section. The shaft, tiller and
// both tips are real surfaces; only the nocks glow. Drawstring follows the
// rider's free hand and springs home on the encounter impact frame.
function longbow(c:Tools,body:T.Group){
  const {group,loft,fillet,surface,jewel,plate,edge,black,glow,violet}=c
  const bow=group(body)
  bow.name='Athy / moon recurve'
  const stringRest=new T.Vector3(-.18,0,0)
  const rest=group(bow,0,.058,0)
  rest.name='Athy / arrow rest'
  for(const sign of [-1,1]){
    const knots:XYZ[]=[[0,.026,0],[.002,.093,0],[.023,.157,0],[.029,.201,0],[.01,.283,0],
      [-.032,.358,0],[-.092,.424,0],[-.142,.5,0],[-.182,.608,0],[-.195,.686,0],[-.184,.731,0],
      [-.161,.764,0],[-.153,.78,0],[-.164,.79,0],[-.177,.783,0],[-.18,.766,0]]
    const profile=middle(knots,58)
    const sections=profile.map(([x,y,z],i)=>{
      const d=i/58
      const r=.012+.014*Math.exp(-((d-.22)**2)/.009)+.01*Math.exp(-((d-.47)**2)/.0018)-.007*d
      return seq(9,k=>[x+r*Math.cos(k*Math.PI/4),sign*y,z+.72*r*Math.sin(k*Math.PI/4)] as XYZ)
    })
    surface(bow,plate,sections)
    fillet(bow,edge,sections.map(row=>row[0]!),.003)
    for(const side of [-1,1]){
      const accent=(i:number):XYZ=>{
        const [x,y,z]=sections[i]![side===1?2:6]!
        return [x,y,z+side*.002]
      }
      const fluke=[accent(8),accent(12),accent(14),accent(17),accent(24)]
      fluke[1]![0]+=.023;fluke[2]![0]+=.017;fluke[3]![0]-=.027
      fillet(bow,edge,fluke,.004)
      fillet(bow,edge,[accent(21),accent(24),accent(27),accent(35)],.0025)
      jewel(bow,.029,.196*sign,.016*side,.009,.022,edge)
      jewel(bow,-.176,.766*sign,.003*side,.005,.008,glow)
    }
  }
  loft(bow,black,[[-.107,.021,.02],[.105,.021,.02]],12)
  for(const y of [-.102,-.086,.08,.096])loft(bow,edge,[[y,.022,.022],[y+.007,.022,.023]],10)
  const string=surface(bow,edge,seq(3,i=>[[-.18,.766*(i-1),-.0013],[-.18,.766*(i-1),.0013]]))
  string.frustumCulled=false
  string.name='Athy / bowstring'
  const p=string.geometry.getAttribute('position')
  const arrow=group(body)
  arrow.name='Athy / nocked arrow'
  loft(arrow,plate,[[-.042,.004,.004],[.728,.004,.004]],7)
  for(const s of [-1,1])surface(arrow,violet,[[[0,-.022,0],[0,.104,0]],[[s*.014,-.006,0],[s*.019,.076,0]]])
  jewel(arrow,0,.738,0,.01,.045,edge)
  jewel(arrow,0,.739,.004,.005,.024,glow)
  const local=new T.Vector3(),direction=new T.Vector3(),up=new T.Vector3(0,1,0)
  function draw(left:T.Vector3,right:T.Vector3,amount:number,released:number,hide:boolean){
    bow.position.copy(left)
    // Follow the arrow's yaw as it swings from the low carry into aim.
    // The Y cant closes on release; the grip is one thumb below the shaft.
    direction.subVectors(left,right)
    bow.rotation.set(-.055-.012*amount,-Math.atan2(direction.z,direction.x),-.70+.67*amount,'YXZ')
    bow.updateMatrix()
    local.copy(right).sub(left).applyQuaternion(bow.quaternion.clone().invert())
    local.lerp(stringRest,released)
    p.setXYZ(2,local.x,local.y,local.z-.0013)
    p.setXYZ(3,local.x,local.y,local.z+.0013)
    p.needsUpdate=true;string.geometry.computeVertexNormals()
    arrow.visible=!hide
    arrow.position.copy(right)
    direction.copy(rest.position).applyMatrix4(bow.matrix).sub(right).normalize()
    arrow.quaternion.setFromUnitVectors(up,direction)
  }
  return {bow,arrow,draw}
}

// Solve the two arm links directly against the bow and nock in torso space.
// The wrist and string share one target, so cross-fading a draw cannot leave
// an arrow hanging in mid-air. The elbow pole remains outside the ribs.
function solveArm({s,shoulder,elbow,hand}:Arm,goal:T.Vector3,bend:T.Vector3,handPose:T.Quaternion){
  const a=elbow.position.length(),b=hand.position.length()
  const target=goal.clone().sub(new T.Vector3(0,-.084,0).applyQuaternion(handPose))
  const line=target.sub(shoulder.position)
  const d=T.MathUtils.clamp(line.length(),Math.abs(a-b)+.001,a+b-.0001)
  line.normalize()
  const axial=(d*d+a*a-b*b)/(2*d)
  const outward=Math.sqrt(Math.max(0,a*a-axial*axial))
  const pole=bend.addScaledVector(line,-line.dot(bend)).normalize()
  const hinge=line.clone().multiplyScalar(axial).addScaledVector(pole,outward)
  shoulder.quaternion.setFromUnitVectors(elbow.position.clone().normalize(),hinge.clone().normalize())
  const local=line.multiplyScalar(d).sub(hinge).normalize().applyQuaternion(shoulder.quaternion.clone().invert())
  elbow.quaternion.setFromUnitVectors(hand.position.clone().normalize(),local)
  hand.quaternion.copy(shoulder.quaternion).multiply(elbow.quaternion).invert().multiply(handPose)
  const real=new T.Vector3(0,-.084,0).applyQuaternion(hand.quaternion).add(hand.position)
    .applyQuaternion(elbow.quaternion).add(elbow.position).applyQuaternion(shoulder.quaternion).add(shoulder.position)
  if(!Number.isFinite(real.x))throw Error('Invalid archer hand '+s)
  return real
}

export function archerKit(c:Tools,body:T.Group,head:T.Group,limbs:(Arm&{hip:T.Group,knee:T.Group,foot:T.Group})[]){
  cowl(c,head)
  const shawl=doublet(c,body,limbs)
  const carrier=quiver(c,body)
  const mantle=cloak(c,body,carrier)
  const recurve=longbow(c,body)
  for(const limb of limbs){
    sleeves(c,limb)
    gaiter(c,limb.s,limb.hip,limb.knee,limb.foot)
    limb.shoulder.name=limb.s>0?'Athy / bow shoulder':'Athy / string shoulder'
    limb.hand.name=limb.s>0?'Athy / bow glove':'Athy / string glove'
  }
  // Two turned-over wool lappets and the hanging sash, not a ring of plates.
  const folds=limbs.map(({s})=>{
    const panel=c.group(body,0,-.002,0)
    const cut=seq(11,j=>seq(15,i=>{
      const f=j/10,a=.13+i/14*2.33+.41*f
      const r=.208+.086*f+.018*Math.cos(a*6+f)*f
      const y=f*(-.16-.329*i/14-.045*Math.cos(4*a))+f**8*(i%5===3?.033:0)
      return [s*Math.sin(a)*r,y,Math.cos(a)*(.145+.072*f)-.035*f*f] as XYZ
    }))
    c.surface(panel,c.binding,cut)
    c.fillet(panel,c.edge,cut.at(-1)!, .0024)
    c.fillet(panel,c.black,cut.map(row=>row[0]!), .006)
    return panel
  })
  const bowHand=limbs.find(l=>l.s>0)!,stringHand=limbs.find(l=>l.s<0)!
  const aim=new T.Quaternion(),loose=new T.Quaternion()
  const forward=new T.Vector3(),aimWrist=new T.Vector3()
  const inverseTorso=new T.Quaternion()
  function animate(dt:number,t:number,speed:number,reset:boolean,weight:number,release:number,phase:number,run:number,heading:number,volley:boolean){
    const breath=Math.sin(t*2.12+.82)
    const load=weight*(1-.105*T.MathUtils.smoothstep(release,.51,1))
    const looseArrow=T.MathUtils.smoothstep(release,.5,.91)*T.MathUtils.smoothstep(weight,.08,.23)
    const travel=run*Math.sin(phase)
    // Encounter yaw is world-space. Transform it back through the rotating
    // and breathing torso; never fire sideways while the combat ray goes
    // forward. The volley aims up; the fan keeps its central shaft level.
    forward.set(Math.sin(heading),volley?.295:0,Math.cos(heading))
      .applyQuaternion(inverseTorso.copy(body.quaternion).invert()).divide(body.scale).normalize()
    const right=new T.Vector3(.015-.036*travel,.171+.008*breath-.022*travel,.271+.024*travel)
      .lerp(aimWrist.set(-.134-.045*T.MathUtils.smoothstep(release,.5,1),.517,.174),load)
    const left=new T.Vector3(.459+.04*travel,.021+.009*breath+.034*travel,.423-.057*travel)
    aimWrist.copy(right).addScaledVector(forward,.552)
    aimWrist.y-=.058
    left.lerp(aimWrist,load)
    aim.setFromEuler(new T.Euler(.21+.55*load,-.41-.19*load,.58-.43*load))
    loose.setFromEuler(new T.Euler(-.18-1.09*load,-.6+.89*load,.804-.44*load))
    const a=solveArm(bowHand,left,new T.Vector3(.55,-.78,-.48),aim)
    const b=solveArm(stringHand,right,new T.Vector3(-.78,.02-.76*load,-.55),loose)
    recurve.draw(a,b,load,looseArrow,release>=.5&&weight>.08)
    shawl()
    mantle(dt,t,speed,reset)
    folds.forEach((p,i)=>{
      p.rotation.x=.08*Math.sin(t*2.3+i)+.19*run
      p.rotation.z=(i?1:-1)*(.05+.22*run+.043*Math.sin(t*1.68+i))
    })
  }
  return {animate,joints:[...folds,carrier,recurve.bow,recurve.arrow,bowHand.hand,stringHand.hand]}
}
