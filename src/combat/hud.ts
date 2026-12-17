import * as T from 'three'
import type { Encounter,Point } from './encounter'
import { bindings,HZ,party,rules } from './encounter'
import './hud.css'

const crest=`<svg class="medallion" viewBox="0 0 64 64" aria-hidden="true">
  <path d="M32 2 40 19 58 24 44 40 49 59 32 50 15 59 20 40 6 24 24 19Z"/>
  <path d="M32 8 47 32 32 55 17 32Z M28 33 32 21 36 33 32 41Z"/>
</svg>`
const gauge=`<span class="gauge"><i></i><b></b></span>`
function fill(node:HTMLElement,value:number){
  node.style.setProperty('--hp',String(Math.max(0,value)))
}
const ordinal=(i:number)=>String(i+1).padStart(2,'0')
const text=(n:Element,s:string)=>{if(n.textContent!==s)n.textContent=s}

function dial(i:number){
  const c=bindings[i+1]!.slice(-1)
  return `<button type="button" class="dial" data-act="Key${c}">
    <img alt="" />
    <svg viewBox="0 0 72 72" aria-hidden="true">
      <circle cx="36" cy="36" r="31"/>
      <path d="M36 0 41 5 36 9 31 5Z M4 29 8 36 4 43 1 36Z M68 29 64 36 68 43 71 36Z"/>
      <circle class="sweep" pathLength="100" cx="36" cy="36" r="15.5"/>
    </svg>
    <strong></strong><span>${c}</span>
  </button>`
}
type Pop=Point&{y:number,stamp:number,el:HTMLElement}
export function hud(icons:string[][],send:(code:string)=>void){
  const layer=document.createElement('section')
  layer.id='trial'
  layer.setAttribute('aria-label','Moonlit Pass combat')
  const rows=party.map((h,i)=>`<button type="button" class="member" data-act="Digit${i+1}" aria-label="Select ${h.displayName}">
    <img src="${icons[i]![0]}" alt="" />
    <span class="identity"><span class="vitals">${h.displayName}<small></small></span>${gauge}</span>
  </button>`).join('')
  layer.innerHTML=`
    <div class="party">${rows}</div>
    <div class="round"><small></small><b></b><div></div></div>
    <div class="chief"><small></small>${gauge}<em></em></div>
    <div class="readout"><b></b><span></span></div>
    <div class="dock">${[0,1,2,3].map(dial).join('')}</div>
    <div class="hints">
      <button data-act="KeyJ"><b>J</b> Strike</button><button data-act="ShiftLeft"><b>Shift</b> Evade</button>
      <button data-act="Tab"><b>Tab</b> Tag</button><button data-act="KeyP"><b>P</b> Pause</button>
    </div>
    <div class="banner" role="status"></div>
    <div class="endcard">${crest}<small>${rules.title}</small><h2></h2><p></p>
      <button data-act="Enter"></button><button data-act="KeyB">Explore <b>B</b></button>
    </div>`
  layer.hidden=true
  const invite=document.createElement('button')
  invite.id='trial-invite'
  invite.type='button';invite.dataset.act='Enter'
  invite.innerHTML=crest+'<span>Enter trial</span><b>Enter</b>'
  invite.hidden=true
  document.body.append(layer,invite)
  const get=(q:string)=>layer.querySelector<HTMLElement>(q)!
  const members=Array.from(layer.querySelectorAll<HTMLButtonElement>('.member'))
  const dials=Array.from(layer.querySelectorAll<HTMLButtonElement>('.dial'))
  const chief=get('.chief'),round=get('.round'),end=get('.endcard'),readout=get('.readout'),banner=get('.banner')
  const evade=get('button[data-act="ShiftLeft"]')
  const wavePips=rules.waveSizes.map(()=>{
    const pip=document.createElement('i');round.lastElementChild!.append(pip);return pip
  })
  const pops:Pop[]=[]
  let message='',until=0,actor=-1
  for(const el of [invite,...layer.querySelectorAll<HTMLButtonElement>('button')]){
    el.addEventListener('pointerdown',e=>e.preventDefault())
    el.addEventListener('click',()=>{el.blur();send(el.dataset.act!)})
  }
  const loc=new T.Vector3()
  function locate(p:Point,y:number,el:HTMLElement,camera:T.PerspectiveCamera){
    loc.set(p.x,y,p.z).project(camera)
    const visible=loc.z<1&&loc.z>-1&&Math.abs(loc.x)<.98&&Math.abs(loc.y)<.92
    el.hidden=!visible
    if(visible)el.style.transform='translate(-50%,-50%) translate('+((loc.x+1)*innerWidth*.5)+'px,'+((1-loc.y)*innerHeight*.5)+'px)'
  }
  const badges=Array.from({length:Math.max(...rules.waveSizes)},()=>{
    const el=document.createElement('div');el.className='foe'
    el.innerHTML=gauge
    layer.append(el);return el
  })
  function clear(){
    pops.splice(0).forEach(p=>p.el.remove());message='';until=0;actor=-1
    for(const b of badges)b.hidden=true
    layer.hidden=true
  }
  function watch(battle:Encounter){
    for(const cue of battle.cues){
      if(cue.kind==='hit'){
        const el=document.createElement('span')
        el.className='pop '+cue.type
        el.textContent=(cue.type==='danger'?'−':'')+cue.amount
        layer.append(el)
        pops.push({...cue.at,y:cue.high?2.33:1.42,stamp:battle.step,el})
      }else if(cue.kind==='perfect'){
        message='Perfect evade';until=battle.step+41
      }else if(cue.kind==='tag'){
        message=party[battle.active]!.displayName+'   /   Tag';until=battle.step+24
      }
    }
    while(pops.length&&battle.step-pops[0]!.stamp>=44)pops.shift()!.el.remove()
  }
  function paint(b:Encounter,camera:T.PerspectiveCamera,paused:boolean){
    layer.hidden=false;invite.hidden=true
    const kit=party[b.active]!,swap=actor!==b.active
    actor=b.active
    evade.style.setProperty('--ready',String(1-b.dashCool/rules.mechanics.dashCooldown))
    members.forEach((node,i)=>{
      const hp=b.hp[i]!,max=party[i]!.hp
      node.classList.toggle('current',i===actor)
      node.disabled=!hp
      node.style.order=i===actor?'0':'1'
      text(node.querySelector('small')!,i===actor?hp+' / '+max:hp?b.tagCool?'…':'Tab':'KO')
      fill(node,hp/max)
    })
    dials.forEach((d,i)=>{
      const skill=kit.skills[i]!,frames=b.timers[actor]![i]!
      if(swap){
        d.querySelector('img')!.src=icons[actor]![i+1]!
        d.setAttribute('aria-label',skill.name+' · '+bindings[i+1]!.slice(-1))
        d.title=skill.name
      }
      d.classList.toggle('cooling',frames>0)
      d.classList.toggle('casting',b.cast?.slot===i+1)
      d.querySelector<SVGCircleElement>('.sweep')!.style.strokeDasharray=(100*frames/(HZ*skill.cooldown))+' 100'
      text(d.querySelector('strong')!,frames?(frames>HZ?Math.ceil(frames/HZ).toString():(frames/HZ).toFixed(1)):'')
    })
    text(round.querySelector('small')!,rules.title)
    text(round.querySelector('b')!,'Wave '+ordinal(b.wave)+' / '+ordinal(rules.waveSizes.length-1))
    wavePips.forEach((pip,i)=>pip.classList.toggle('lit',i<=b.wave))
    const boss=b.foes.find(f=>f.boss)
    chief.hidden=!boss
    if(boss){
      text(chief.querySelector('small')!,'Solar Warden   ·   '+rules.boss.id)
      text(chief.querySelector('em')!,boss.mode==='Telegraph'?boss.move.name+'   /   '+(boss.left/HZ).toFixed(1)+'s':'')
      fill(chief,boss.hp/boss.max)
    }
    readout.hidden=b.hits===0
    text(readout.querySelector('b')!,String(b.hits))
    text(readout.querySelector('span')!,b.hits===1?'Hit':'Hits')
    const label=b.wait?b.wave===rules.waveSizes.length-1?'Pass secured':'Wave cleared':b.step<until?message:''
    text(banner,label);banner.hidden=!label
    badges.forEach((node,i)=>{
      const f=b.foes[i]
      if(!f||f.boss||!f.hp||f.hp===f.max&&f.mode!=='Telegraph'){node.hidden=true;return}
      fill(node,f.hp/f.max)
      node.classList.toggle('danger',f.mode==='Telegraph')
      locate(f,1.97,node,camera)
    })
    for(const pop of pops){
      const t=(b.step-pop.stamp)/44
      locate(pop,pop.y+t*.67,pop.el,camera)
      pop.el.style.opacity=String(Math.min(1,(1-t)*2.6))
    }
    end.hidden=!paused&&b.result==='fight'
    layer.classList.toggle('covered',!end.hidden)
    if(!end.hidden){
      text(end.querySelector('h2')!,paused?'Paused':b.result==='victory'?'Pass secured':'Party fallen')
      text(end.querySelector('p')!,b.defeated+' defeated   ·   '+b.dodges+' perfect evade'+(b.dodges===1?'':'s'))
      text(end.querySelector('button')!,paused?'Resume   ·   Enter':'Retry   ·   Enter')
    }
  }
  return {invite,layer,clear,paint,watch}
}
