import {T,pi,type P} from './kit.ts'
import type {Actor} from './cast.ts'
const curve=(points:P[])=>new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),false,'centripetal')
// Every row is a timed mark, not arc length. Ease the final crane so the menu has zero entry velocity.
const lens=curve([[16.8,1.85,15.37],[16.46,1.75,15.82],[16.12,1.88,16.16],[15.74,2.04,16.57],[15,2.17,16.77],[14,2.32,16.53],[12.5,2.51,15.65],[9.61,2.88,13.72],[4.82,2.76,12.31],[-1.3,2.15,11.38],[-6.2,2.12,9.04],[-6.74,2.04,4.12],[-4.45,1.66,5.75],[.15,1.81,6.46],[3.68,1.95,7.94],[2.25,1.64,10.57],[1.45,1.32,11.76],[0,1.68,12.32],[0,2.09,12.97],[0,2.29,13.54],[0,2.41,13.92]])
const focus=curve([[8,2.86,6],[8,2.94,6],[8,3.06,6],[7.4,3.18,5],[6.1,3.47,4],[4.9,5.34,3],[3,5.66,2],[0,5.8,0],[-9,4.01,4],[-16,3.1,6],[-19,2.43,1],[-15,3.91,-9],[-5,4.07,-17],[9.42,3.45,-7],[17,3.28,-.7],[10,3.55,-4],[0,3.57,-7],[0,4.26,-9],[0,5.21,-10],[0,5.9,-11],[0,5.43,-12]])
export function cinematic(t:number,cam:T.PerspectiveCamera,team:Actor[]){
 const u=T.MathUtils.clamp(t/20,0,1),s=u<.95?u:1-.05*(2*((1-u)*20)**2-((1-u)*20)**3)
 cam.position.copy(lens.getPoint(s))
 if(t>20)cam.position.x+=.3*(1-Math.cos((t-20)*.175))
 const target=focus.getPoint(s)
 cam.lookAt(target);cam.fov=49+T.MathUtils.smoothstep(t,3,9)*8-3*T.MathUtils.smoothstep(t,16,20);cam.updateProjectionMatrix()
 team.forEach((c,i)=>{
 c.root.visible=t<7?!i:t>=11.24
 if(!i&&t<8.35){c.root.position.set(15.02,.02,13.94);c.root.rotation.y=pi+.71}
 else{c.root.position.set(i?.86:-.86,0,9.24);c.root.rotation.y=pi+(i?.13:-.13)}
 })
}
