import { COMBOS, ABILITY_REQUIREMENTS, type Combo, type Ability } from '../game/combos.ts'
const inputs:Record<string,string>={J:'J / L Fist',K:'K / R Fist',Q:'Q / L Foot',E:'E / R Foot',H:'Space / Head'}
const names:Record<Ability,string>={MOMENTUM:'Momentum',CROWD_BREAKER:'Crowd Breaker',BIG_FINALE:'Big Finale'}
const effect:Record<Ability,string>={MOMENTUM:'20% shorter ending recovery.',CROWD_BREAKER:'A little extra push (up to 45 cm) on one surviving eligible non-boss fighter.',BIG_FINALE:'Up to 8 extra damage, no more than 20%, on the primary target.'}
const make=<K extends keyof HTMLElementTagNameMap>(tag:K,text?:string)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e}
export function renderComboBook(parent:HTMLElement,practice:(combo:Combo,drill:'duel'|'relay',trial:boolean)=>void){
 parent.replaceChildren()
 const basics=make('section');basics.append(make('h3','How combos work'),make('p','Tap the moves in order. Let each move land before the next. Follow up within 0.7 seconds of the last hit. Hold for ordinary attacks; repeated hits of the same limb become weaker. Mix your moves! You can continue after your own knockout by hitting the next fighter in the same wave.'))
 const abilities=make('section');abilities.append(make('h3','Abilities'))
 for(const a of Object.keys(names) as Ability[]){const r=ABILITY_REQUIREMENTS[a];abilities.append(make('p',`${names[a]}: ${r.kills} KOs + hit with ${r.limbs} different limbs. ${effect[a]} 3-second cooldown after a successful effect.`))}
 parent.append(basics)
 for(const size of [2,3,4]){const section=make('section');section.append(make('h3',`${size}-hit combos`))
  for(const row of COMBOS.filter(r=>r.seq.length===size)){
   const card=make('article');card.className='combo-card';card.dataset.recipe=row.id
   card.append(make('h4',`${row.id} · ${row.name}`),make('p',[...row.seq].map(x=>inputs[x]).join(' → ')))
   if(row.effect!=='NONE')card.append(make('small',names[row.effect]))
   const controls=make('div');controls.className='combo-actions'
   for(const drill of ['duel','relay'] as const){const b=make('button',drill==='duel'?'Practice duel':'KO relay');b.type='button';b.setAttribute('aria-label',`${row.name}: ${b.textContent}`);b.onclick=()=>practice(row,drill,false);controls.append(b)}
   if(row.effect!=='NONE'){const b=make('button','Ability trial');b.type='button';b.setAttribute('aria-label',`${row.name}: ability trial`);b.onclick=()=>practice(row,'duel',true);controls.append(b)}
   card.append(controls);section.append(card)
  }
  parent.append(section)
 }
 parent.append(abilities)
}
export const comboName=(id:string|null)=>COMBOS.find(x=>x.id===id)?.name??''
