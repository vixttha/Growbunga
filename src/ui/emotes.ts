/** Only owner-locked shared emote role IDs; labels match the animation registry. */
export const emotes = [
 ['E01','Friendly wave','Greet'],['E02','Proud salute','Greet'],['E03','Courteous bow','Greet'],['E04','Fist-to-chest thanks','Greet'],
 ['E05','Exaggerated shrug','Comedy'],['E06','Boxing-glove facepalm','Comedy'],['E07','Confused double-take','Comedy'],['E08','Awkward slow clap','Comedy'],
 ['E09','Double fist cheer','Celebrate'],['E10','Bicep flex','Celebrate'],['E11','Heel-toe shuffle','Dance'],['E12','Shoulder shimmy','Dance'],
 ['E13','Tiny robot routine','Dance'],['E14','Freeze-and-peek','Comedy'],['E15','Impatient toe tap','Comedy'],['E16','Hands-up surprise','Reaction'],
 ['E17','Relieved exhale','Reaction'],['E18','Wobbly knees','Reaction'],['E19','Theatrical disbelief','Reaction'],['E20','Air drumroll','Performance'],
 ['E21','Windmill arms','Performance'],['E22','Invisible box mime','Performance'],['E23','March-in-place','Performance'],['E24','Grand stage flourish','Performance'],
 ['E25','Gentle handshake offer','Greet'],['E26','Overdramatic faint mime','Comedy'],['E27','One-legged balance pose','Performance'],['E28','Slow-motion air high five','Celebrate'],
 ['E29','Polite applause','Celebrate'],['E30','Pretend invisible umbrella','Performance'],['E31','Air sketch','Performance'],['E32','Tiny parade turn','Dance'],
 ['E33','Disco point original routine','Dance'],['E34','Air guitar mime without music','Performance'],['E35','Dramatic detective look','Comedy'],['E36','Quiet meditation pose','Reaction'],
] as const
export const frankEmotes = [
 ['FRK05','Mustard Mix-Up','Frank signatures'],['FRK06','Glove Check','Frank signatures'],['FRK07','Bun Hug','Frank signatures'],['FRK08','Sauce Dilemma','Frank signatures'],
 ['FRK09','Sneaker Inspection','Frank signatures'],['FRK10','Grill Sizzle','Frank signatures'],['FRK11','Tiny Trophy Flex','Frank signatures'],['FRK12','Snack Break Mime','Frank signatures'],
 ['FRK17', 'Sneaker Lace Mime', 'Frank signatures'],['FRK18', 'Heavyweight Weighing', 'Frank signatures'],['FRK19', 'Glove Polishing', 'Frank signatures'],['FRK20', 'Hotdog Stretch', 'Frank signatures'],['FRK21', 'Condiment Conveyor', 'Frank signatures'],['FRK22', 'Bun Side Shuffle', 'Frank signatures'],['FRK23', 'Trophy Inspection', 'Frank signatures'],
 ['FRK24', 'Snack Stand Salute', 'Frank signatures'],['FRK25', 'Grill Master Bow', 'Frank signatures'],['FRK26', 'Overcooked Surprise', 'Frank signatures'],['FRK27', 'Festival Footwork', 'Frank signatures'],['FRK28', 'Perfect Toast Pose', 'Frank signatures'],['FRK29', 'Picnic Parade', 'Frank signatures'],['FRK30', 'Champion Reflection', 'Frank signatures'],
] as const
const quick = new Set(['E01','E03','E05','E09','E11','E13','E16','E24'])
export function renderEmotes(favorites:HTMLElement,list:HTMLElement,query:string,select:(id:string)=>void,frank=false){
 favorites.replaceChildren();list.replaceChildren()
 const rowButton=(entry:typeof emotes[number]|typeof frankEmotes[number])=>{const b=document.createElement('button');b.type='button';b.textContent=entry[1];b.dataset.emote=entry[0];b.onclick=()=>select(entry[0]);return b}
 for(const entry of emotes)if(quick.has(entry[0]))favorites.append(rowButton(entry))
 const q=query.trim().toLowerCase().slice(0,64)
 const matches=(frank?[...emotes,...frankEmotes]:emotes).filter(row=>row.some(v=>v.toLowerCase().includes(q)))
 for(const category of new Set(matches.map(r=>r[2]))){const h=document.createElement('h3');h.textContent=category;list.append(h);for(const row of matches.filter(r=>r[2]===category))list.append(rowButton(row))}
 if(!matches.length){const p=document.createElement('p');p.textContent='No matching emotes.';list.append(p)}
}
