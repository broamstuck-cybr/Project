import design from '../data/moonlit.json' with { type: 'json' }
import roster from '../data/roster.json' with { type: 'json' }

// This encounter uses the public two-character roster. All damage, reaches,
// timings and attack names below are an original balance pass for this plaza.
export const rules=design
export const party=design.party.map((kit,i)=>({...kit,...roster.heroes[i]!}))
export const HZ=60
export const bindings=['KeyJ','KeyQ','KeyE','KeyR','KeyT']
const {mechanics:m,arena}=rules
export type Point={x:number,z:number}
export type Pose=Point & {y:number,yaw:number}
export type Move=typeof design.party[number]['basic'][number]
export type Swing={owner:number,move:Move,slot:number,link:number,age:number,origin:Pose,aim:Point,yaw:number}
export type Mode='Idle'|'Chase'|'Telegraph'|'Attack'|'Recovery'|'Stagger'|'Ash'
export type Threat=Point & {
  slot:number,boss:boolean,max:number,hp:number,mode:Mode,left:number,duration:number,
  yaw:number,mark:Point,move:typeof rules.boss.moves[number],cycle:number,ready:number[],
  recoil:Point,flash:number,guard:number
}
export type Cue=
  | {kind:'strike',attack:Swing,at:Pose}
  | {kind:'hit',at:Point,amount:number,type:'skill'|'crit'|'basic'|'danger',heavy:boolean,high:boolean}
  | {kind:'blast',at:Point,radius:number}
  | {kind:'tag'|'dodge'|'perfect'|'ash',at:Point}
export type Intent={dash:boolean,face?:number,advance:number,stun:boolean,bounds:typeof arena,swing:Swing|null}
export type Outcome='fight'|'victory'|'defeat'

export const clamp=(x:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,x))
const length=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
const bearing=(a:Point,b:Point)=>Math.atan2(b.x-a.x,b.z-a.z)
const center=(p:Point)=>({x:p.x,z:p.z})
const countdown=(x:number)=>Math.max(0,x-1)
const bodies=(b:Threat)=>b.boss?.55:.33
function state(b:Threat,mode:Mode,duration:number){
  b.mode=mode;b.left=b.duration=duration
}

// Time is measured in integer 60 Hz ticks except for the explicit real-time
// hitstop and slow-motion gates. Neither is quantized to the display refresh.
export class Encounter {
  step=0
  wave=0
  wait=0
  active=0
  result:Outcome='fight'
  hp=party.map(h=>h.hp)
  timers=party.map(h=>h.skills.map(()=>0))
  foes:Threat[]=[]
  cues:Cue[]=[]
  cast:Swing|null=null
  chain=0
  chainLeft=0
  hits=0
  hitsLeft=0
  dodges=0
  defeated=0
  stop=0
  slow=0
  shake=0
  dash=0
  dashCool=0
  tagCool=0
  invulnerable=0
  stun=0
  private buffer:{slot:number,owner:number,until:number}|null=null
  private switchTo=-1
  private evade=false
  private bank=0
  constructor(active=0){
    this.active=active
    this.spawn({x:0,z:0})
  }
  private spawn(p:Point){
    const size=rules.waveSizes[this.wave]!
    const sign=p.z<(arena.north+arena.south)/2?1:-1
    this.foes=Array.from({length:size},(_,i):Threat=>{
      const boss=this.wave===rules.waveSizes.length-1&&i===size-1
      const [x,z]=rules.formations[i]!
      const kit=boss?rules.boss:rules.fiend
      const hp=kit.hp+(boss?0:rules.fiend.growth*this.wave)
      const pos={x:x!,z:p.z+sign*z!}
      const intro=boss?20:12+i*13
      return {...pos,slot:i,boss,max:hp,hp,mode:'Idle',left:intro,duration:intro,
        yaw:bearing(pos,p),mark:center(pos),move:kit.moves[0]!,cycle:boss?0:i%2,
        ready:kit.moves.map(()=>0),recoil:{x:0,z:0},flash:0,guard:0}
    })
  }
  input(code:string){
    if(this.result!=='fight')return
    const slot=bindings.indexOf(code)
    if(slot>=0){
      const owner=this.switchTo>=0?this.switchTo:this.active
      if(!slot||this.timers[owner]![slot-1]!<=m.buffer)
        this.buffer={slot,owner,until:this.step+m.buffer}
    }
    if(!this.tagCool&&(code==='Tab'||code==='Digit1'||code==='Digit2')){
      const index=code==='Tab'?1-this.active:Number(code.at(-1))-1
      this.switchTo=this.hp[index]!>0&&index!==this.active?index:-1
    }
    if(code==='ShiftLeft'||code==='ShiftRight')this.evade=true
  }
  clearInput(){
    this.buffer=null;this.evade=false;this.switchTo=-1
  }
  private tag(index:number,p:Pose){
    this.active=index;this.tagCool=m.tag
    this.switchTo=-1
    if(this.buffer&&this.buffer.owner!==index)this.buffer=null
    this.cues.push({kind:'tag',at:center(p)})
    // The outgoing move keeps ownership; a tag can link the next basic
    // immediately after its impact without using another hero's cooldown.
    if(this.cast&&this.cast.age>=this.cast.move.impact)this.cast=null
  }
  private act(p:Pose){
    // Commit ordered inputs to their owner. An outgoing cast must be posed
    // through its contact frame, even when Tab arrived before the next tick.
    const inFlight=this.cast&&this.cast.age<this.cast.move.impact
    const first=this.buffer?.owner===this.active&&!this.cast&&this.buffer.until>=this.step
    if(this.switchTo>=0&&!inFlight&&!first)
      this.tag(this.switchTo,p)
    if(this.evade&&!this.dashCool&&!this.stun){
      this.dash=m.dash;this.dashCool=m.dashCooldown;this.cast=null
      const perfect=this.foes.some(f=>f.mode==='Telegraph'&&f.left<=m.dodgeWindow&&length(p,f.mark)<=f.move.radius)
      if(perfect){this.slow=m.slowSeconds;this.dodges++}
      this.cues.push({kind:perfect?'perfect':'dodge',at:center(p)})
    }
    this.evade=false
    if(this.buffer&&this.step>this.buffer.until)this.buffer=null
    if(!this.buffer||this.buffer.owner!==this.active||this.dash||this.stun||this.cast||this.wait)return
    const {slot}=this.buffer,kit=party[this.active]!
    if(slot&&this.timers[this.active]![slot-1]!>0)return
    const link=slot?0:this.chain%3
    const move=slot?kit.skills[slot-1]!:kit.basic[link]!
    if(slot)this.timers[this.active]![slot-1]=Math.ceil(move.cooldown*HZ)
    else {this.chain=link+1;this.chainLeft=m.chain}
    const target=this.foes.filter(f=>f.hp>0&&length(p,f)<=move.reach+.45)
      .sort((a,b)=>length(a,p)-length(b,p))[0]
    const yaw=target?bearing(p,target):p.yaw
    const aim=target?center(target):{x:p.x+Math.sin(yaw)*move.reach,z:p.z+Math.cos(yaw)*move.reach}
    this.cast={slot,owner:this.active,link,move,age:0,origin:{...p},aim,yaw}
    this.buffer=null
  }
  private connect(a:Swing,p:Pose){
    const {move,yaw,slot}=a
    const source=move.style==='rush'?a.origin:p
    this.cues.push({kind:'strike',attack:{...a},at:{...source}})
    const heavy=a.link===2||slot===4||move.style==='vortex'
    for(const f of this.foes){
      if(!f.hp)continue
      const dx=f.x-source.x,dz=f.z-source.z,along=dx*Math.sin(yaw)+dz*Math.cos(yaw)
      const cross=Math.abs(dx*Math.cos(yaw)-dz*Math.sin(yaw))
      const inReach=length(f,source)<=move.reach+bodies(f)
      let contact=inReach&&(!move.spread||along>=length(f,source)*Math.cos(move.spread))
      if(['bolt','rail','pierce','rush'].includes(move.style))
        contact=along>=-.1&&along<=move.reach&&cross<=move.spread
      if(move.style==='volley')contact=length(f,a.aim)<=move.spread
      if(!contact)continue
      this.hits++;this.hitsLeft=HZ*2
      const crit=this.hits%5===0||a.link===2
      const amount=Math.round(move.power*(crit?1.32:1))
      const angle=bearing(source,f)
      f.hp=Math.max(0,f.hp-amount);f.flash=m.flash
      const push=f.boss?.025:heavy?.16:.068
      if(!f.hp){
        state(f,'Ash',29);this.defeated++
        this.cues.push({kind:'ash',at:center(f)})
      }else if(!f.boss||heavy&&f.guard<=0){
        state(f,'Stagger',f.boss?rules.boss.stagger:rules.fiend.stagger)
        f.guard=f.boss?140:0
        f.recoil={x:Math.sin(angle)*push,z:Math.cos(angle)*push}
      }
      if(heavy)this.stop=m.stopSeconds
      this.shake=Math.max(this.shake,heavy?1:slot?.65:.31)
      this.cues.push({kind:'hit',at:center(f),amount,type:crit?'crit':slot?'skill':'basic',high:f.boss,heavy})
      if(move.style==='bolt')break
    }
  }
  private blast(f:Threat,p:Pose){
    state(f,'Attack',13)
    this.cues.push({kind:'blast',at:center(f.mark),radius:f.move.radius})
    if(this.invulnerable||this.dash||length(p,f.mark)>f.move.radius||p.y>1.05)return
    const amount=f.move.power
    this.cues.push({kind:'hit',at:center(p),type:'danger',amount,heavy:f.boss,high:false})
    this.hp[this.active]=Math.max(0,this.hp[this.active]!-amount)
    this.invulnerable=m.iframes;this.stun=m.stun;this.shake=f.boss?1:.53
    this.cast=null;this.chain=0;this.hits=0
    if(this.hp[this.active])return
    if(this.hp[1-this.active]!>0)this.tag(1-this.active,p)
    else {this.result='defeat';this.clearInput()}
  }
  private ai(f:Threat,p:Pose){
    const kit=f.boss?rules.boss:rules.fiend
    f.flash=countdown(f.flash);f.left=countdown(f.left);f.guard=countdown(f.guard)
    if(f.mode==='Ash')return
    if(f.mode==='Idle'||f.mode==='Recovery'){
      if(!f.left)state(f,'Chase',0)
    }else if(f.mode==='Chase'){
      f.yaw=bearing(f,p)
      const i=f.cycle%kit.moves.length
      const move=kit.moves[i]!
      const occupied=this.foes.filter(g=>g.mode==='Telegraph')
      const canTell=f.boss||(!occupied.some(g=>g.boss||g.duration-g.left<25)&&occupied.length<2)
      const d=length(p,f)
      if(d<=move.reach&&f.ready[i]!<=this.step&&canTell){
        f.move=move;f.mark=center(p);f.ready[i]=this.step+Math.ceil(move.cooldown*HZ)
        state(f,'Telegraph',move.windup);f.cycle++
      }else if(d>1.33){
        f.x+=Math.sin(f.yaw)*kit.pace/HZ;f.z+=Math.cos(f.yaw)*kit.pace/HZ
      }
    }else if(f.mode==='Telegraph'){
      if(!f.left)this.blast(f,p)
    }else if(f.mode==='Stagger'){
      f.x+=f.recoil.x;f.z+=f.recoil.z
      f.recoil.x*=.79;f.recoil.z*=.79
      if(!f.left)state(f,'Recovery',Math.floor(kit.recovery*.45))
    }else if(!f.left)state(f,'Recovery',kit.recovery)
    // The warning is a frozen world-space position. Only the actor moves.
    for(const other of [p,...this.foes]){
      if(other===f||'hp'in other&&!other.hp)continue
      const d=length(other,f),span=bodies(f)+('hp'in other?bodies(other):.37)
      if(d>=span)continue
      const a=bearing(other,f)
      f.x+=Math.sin(a)*(span-d)*.6;f.z+=Math.cos(a)*(span-d)*.6
    }
    f.x=clamp(f.x,-arena.halfWidth+.1,arena.halfWidth-.1)
    f.z=clamp(f.z,arena.north+.1,arena.south-.1)
  }

  tick(p:Pose,move:(intent:Intent)=>Pose){
    if(this.result!=='fight')return
    this.step++
    this.dash=countdown(this.dash);this.dashCool=countdown(this.dashCool)
    this.stun=countdown(this.stun);this.invulnerable=countdown(this.invulnerable)
    this.tagCool=countdown(this.tagCool);this.shake=Math.max(0,this.shake-.084)
    if(!(this.chainLeft=countdown(this.chainLeft)))this.chain=0
    if(!(this.hitsLeft=countdown(this.hitsLeft)))this.hits=0
    for(const bank of this.timers)for(let i=0;i<bank.length;i++)bank[i]=countdown(bank[i]!)
    this.act(p)
    const a=this.cast
    const advance=a&&a.age<a.move.impact?a.move.travel*HZ/a.move.impact:0
    const current=move({dash:this.dash>0,stun:this.stun>0,bounds:arena,face:a?.yaw,advance,swing:a?.owner===this.active?a:null})
    if(a){
      a.age++
      if(a.age===a.move.impact)this.connect(a,current)
      if(a.age>=a.move.total||a.owner!==this.active&&a.age>=a.move.impact)this.cast=null
    }
    for(const f of this.foes){
      this.ai(f,current)
      if(this.result!=='fight')return
    }
    if(this.wait){
      if(!--this.wait){
        if(this.wave+1===rules.waveSizes.length){this.result='victory';this.clearInput()}
        else {this.wave++;this.spawn(current)}
      }
    }else if(this.foes.every(f=>f.hp===0))this.wait=rules.intermission
  }
  advance(dt:number,update:()=>void){
    // Split display frames that straddle either time boundary. A heavy hit
    // always consumes exactly 45ms, independent of interpolation or refresh.
    let left=Math.min(dt,.12)
    while(left>1e-9&&this.result==='fight'){
      if(this.stop>0){
        const used=Math.min(left,this.stop);left-=used;this.stop-=used
        continue
      }
      const rate=this.slow>0?m.slowRate:1
      const used=Math.min(left,this.slow||Infinity,(1/HZ-this.bank)/rate)
      this.slow=Math.max(0,this.slow-used)
      this.bank+=used*rate;left-=used
      if(this.bank>=1/HZ-1e-9){this.bank=0;update()}
    }
  }
}
