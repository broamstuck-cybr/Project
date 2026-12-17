import {Kit,landmark,plan,animate,pi,cos,sin,circle,C,G,D,I,L,B,A,glass,light,bronze,rock,rand,green,lights,type P} from './kit.ts'
export function crystal(k:Kit,p:P,h:number){
 animate(k,p,b=>{
 for(const s of [-1,1]){
 b.at(0,0,0,0,()=>{b.cyl(0,h*.13,0,h*.17,h*.26,0x237b9b,bronze,6,.78)
 b.cyl(0,h*.375,0,h*.134,h*.25,0x38bdda,light,6,.015)
 for(let i=-1;i<2;i++)b.beam([0,0,h*.15],[i*h*.11,h*.2,h*.125],.03,.032,A,light)
 },s<0?pi:0)
 }
 b.band(0,0,0,h*.19,.042,.06,G,bronze,-pi,pi,12)
 },(g,t)=>{g.position.y=p[1]+.095*sin(t*1.4+p[0]);g.rotation.y=.42*t})
}
function astrolabe(k:Kit,p:P,r:number,tilt:number,orrery=false){
 for(const s of [-1,1])animate(k,p,b=>{
 b.band(0,0,0,r,.26,.18,0x976434,bronze)
 for(const y of [-.13,.13])b.band(0,y,0,r,.06,.23,0xffcd7c,bronze)
 circle(24,(a,i)=>b.at(0,0,0,a,()=>{
 if(i%8===0)b.ball(0,0,r,orrery?.48:.26,orrery?.48:.26,orrery?.48:.26,G,bronze)
 else b.box(0,.01,r,.052,.29,.22,0xffe1a7,bronze)
 }))
 },(g,t)=>g.rotation.set((orrery?.31:tilt)*s,.13*s*t,s*(orrery?.4:.58),'YXZ'))
}
export function rift(){
 const k=landmark('rift'),u=plan.rift,r=u.diameter/2,h=u.deck,run=h/Math.tan(u.slope*pi/180)
 k.cyl(0,h/2,0,r,h,C,0,48)
 k.cyl(0,h-.2,0,r+.2,.4,I,0,48)
 k.path(0,h,0,9.3,9.3)
 k.band(0,h+.01,0,5.9,.04,.1,G,bronze)
 k.at(0,0,5.3+run,0,()=>{k.stairs(u.width,run,h);k.beam([0,-.7,0],[0,h-.72,-run],u.width,1.36,C,0)})
 k.path(0,h,5,7.5,1.3)
 for(const s of [-1,1]){
 for(let i=0;i<32;i++){
 const a=rand()*pi*2,x=7*s+cos(a)*rand()*3,z=2+sin(a)*rand()*2.6
 k.ball(x,1.5,z,1.4+rand(),3.6+rand()*1.1,1.65,0x786b62,rock)
 if(i%3===0) k.ball(x,5.02,z,1.45,.62,1.3,0x6b8444,green)
 }
 k.box(s*4.65,h+.45,0,2.5,.9,2.4,C)
 k.box(s*4.65,h+1,0,2.8,.22,2.65,I)
 const from=s>0?.26:-2.7,to=s>0?2.7:-.26
 for(const [rad,w,d,c,mat] of [[5.81,.9,1.38,C,0],[6.26,.13,1.49,G,bronze],[5.4,.17,1.5,I,0],[4.87,.74,1.1,D,0],[4.42,.12,1.27,G,bronze],[4.1,.21,.7,I,0]] as const)
 k.arch(0,11,0,rad,w,d,c,mat,from,to,38)
 for(let j=0;j<23;j++){
 const a=.36+j*.097
 k.at(0,11,0,0,()=>{
 k.box(0,5.8,.71,.05,.68,.09,D)
 k.at(0,4.87,.568,0,()=>{
 for(const m of [-1,1])k.beam([-.11,0,0],[.06,m*.2,0],.045,.05,A,light)
 if(j%3)k.box(.09,0,0,.05,.26,.05,A,light)
 })
 },0,-a*s)
 }
 crystal(k,[s*8.02,7.72,3.4],3.76)
 crystal(k,[s*4.38,6.54,4.28],1.86)
 for(const x of [4.38,8.02]){k.cyl(s*x,5.28,x<5?4.28:3.4,.66,.29,G,bronze);k.cyl(s*x,5.45,x<5?4.28:3.4,.53,.05,A,light)}
 k.cyl(s*7,.07,5.38,3.14,.27,C)
 k.cyl(s*7,.22,5.38,2.92,.05,0x499daa,glass)
 k.path(s*7,0,4,5.9,8,0,5.2)
 }
 k.path(0,5.2,0,10,1.6,0,10)
 crystal(k,[0,u.height-1.68,0],3.18)
 astrolabe(k,[0,11,0],7.22,u.inclination*pi/180)
 k.finish('rift')
}
function glazing(k:Kit,r:number,y:number,h:number,w:number){
 const spring=y+h-w*.5
 k.box(0,y+(h-w*.5)/2,r,w,h-w*.5,.16,0xea994e,light)
 k.arch(0,spring,r,w*.25,w*.5,.14,0xf4b866,light,-pi/2,pi/2,14)
 k.arch(0,spring,r+.13,w*.52,.18,.28,I,0,-pi/2,pi/2,14)
 for(const x of [-.5,-.23,0,.23,.5])k.box(w*x,y+(h-w*.5)/2,r+.11,.08,h-w*.5,.1,B,bronze)
 for(const h1 of [y+.8,spring-1.45,spring])k.box(0,h1,r+.11,w,.075,.1,B,bronze)
 for(const a of [-1,-.52,0,.52,1])k.beam([0,spring,r+.11],[w*.5*sin(a),spring+w*.5*cos(a),r+.11],.066,.056,D,bronze)
}
export function spire(){
 const k=landmark('spire'),u=plan.spire,h=u.terrace,d=u.dome
 k.cyl(0,4,0,8,8,D,rock,16,.94)
 circle(31,(a)=>{k.ball(7.3*sin(a),-3,7.3*cos(a),2.2,11+rand()*2.65,2.25,0x777274,rock)})
 k.cyl(0,10.5,0,5.68,6.9,C,0,36)
 k.cyl(0,(d+h)/2,0,4.85,d-h,0x876d57,0,36)
 for(const [y,r,w] of [[7.1,7.6,.54],[7.48,7.45,.24],[13.55,7.3,.44],[13.84,7.63,.2],[14.07,7.6,.26],[14.5,5.42,.46],[22.25,5.4,.48],[22.67,5.63,.26]] as const){
 k.cyl(0,y,0,r,w,I,0,48);k.cyl(0,y-.5*w,0,r+.03,.075,G,bronze,48)
 }
 circle(u.columns,a=>k.at(0,0,0,a,()=>{
 k.column(0,7.6,6.74,5.8,.81)
 k.column(0,h,5.01,d-h-.7,.52)
 k.at(0,0,0,pi/12,()=>{glazing(k,4.83,14.96,6.42,1.96);glazing(k,5.69,8.13,4.65,1.64)})
 }))
 k.balustrade(7.36,h,-1.65,3.99,34)
 for(const s of [-1,1]) k.at(0,h,0,s*1.07,()=>{
 circle(3,a=>k.beam([.49*sin(a),0,6.38+.49*cos(a)],[0,1.31,6.38],.075,.075,G,bronze))
 k.beam([0,1.04,5.62],[0,1.85,7.22],.29,.29,G,bronze,true)
 k.beam([0,1.75,7.02],[0,1.88,7.28],.33,.33,D,bronze,true)
 })
 // Latitude hoops and meridians follow a hemisphere of glass.
 circle(18,a=>k.at(0,0,0,a,()=>k.arch(0,d,0,5.13,.118,.102,G,bronze,0,pi/2,15)))
 for(let j=0;j<12;j++){
 const a=pi/2*j/12,b=pi/2*(j+1)/12
 k.cyl(0,d+5.08*(sin(a)+sin(b))/2,0,5.08*cos(a),5.08*(sin(b)-sin(a)),0x8dbbd0,glass,36,cos(b)/cos(a))
 if(j%3===0)k.band(0,d+5.08*sin(a),0,5.13*cos(a),.086,.12,G,bronze,-pi,pi,36)
 }
 k.cyl(0,25.3,0,1.05,5,L,light,16,.24)
 k.cyl(0,28,0,.99,.5,G,bronze,12,.68)
 k.ball(0,28.65,0,.63,.78,.63,G,bronze)
 k.cyl(0,31.45,0,.26,u.height-28.4,G,bronze,10,.01)
 astrolabe(k,[0,25.2,0],6.78,.42,true)
 circle(18,a=>k.at(0,0,0,a,()=>k.path(0,h,6.31,2.63,2.31)))
 const route=new Kit()
 u.approach.forEach((e,i)=>{
 const [x,z,y]=e as P
 route.cyl(x,y-.24,z,2.28,.48,C)
 route.path(x,y,z,3.5,3.5)
 const next=u.approach[i+1]
 if(!next)return
 const [nx,nz,ny]=next as P,len=Math.hypot(nx-x,nz-z),slope=ny-y
 route.at(x,y,z,Math.atan2(x-nx,z-nz),()=>{
 route.stairs(3.04,len,slope)
 route.beam([0,-.4,0],[0,slope-.4,-len],3.48,.62,C,0)
 for(const t of [.3,.79]){
 const top=y+slope*t-.43
 route.box(0,top/2-y,-len*t,3.02,top,.88,C)
 }
 })
 })
 route.finish('causeway');k.finish('spire')
}
export function lamp(k:Kit,x:number,y:number,z:number,post=false){
 if(post){k.mod('Foot',x,y,z,.44,.46,D,bronze,1);k.cyl(x,y+1.47,z,.072,2.9,B,bronze,7);y+=2.86}
 k.mod('Lantern',x,y,z,.48,.73,L,light,1)
 for(const dy of [.085,.56])k.cyl(x,y+dy,z,.26,.086,G,bronze,6,.72)
 k.cyl(x,y+.696,z,.25,.23,B,bronze,6,.14)
 lights.push(k.point(x,y+.27,z))
}
export {glazing}
