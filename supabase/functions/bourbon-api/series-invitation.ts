import {seriesInsights,type InsightEdition} from './series-insights.ts';
export type InvitationHistory={title:string;year:number;winnerAward:string;swillAward:string;editions:InsightEdition[]};
const identity=(r:{profileId?:string;personId?:string})=>r.profileId ? `profile:${r.profileId}` : r.personId;
export function seriesInvitationCopy(history:InvitationHistory,profileId?:string){
 const editions=history.editions.filter(e=>e.revealed&&e.year<history.year&&e.entries?.length).sort((a,b)=>a.year-b.year);
 const stats=seriesInsights(editions);
 const appearances=profileId?editions.flatMap(e=>{const own=e.entries!.find(r=>r.profileId===profileId);return own?[{year:e.year,entry:own,size:e.entries!.length}]:[];}):[];
 const ranks=appearances.flatMap(a=>{const n=Number(a.entry.place);return Number.isInteger(n)&&n>0&&n<=a.size?[n]:[];});
 const lastEdition=editions.at(-1),last=appearances.find(a=>a.year===lastEdition?.year);
 const winners=editions.map(e=>({year:e.year,winner:e.entries!.find(r=>Number(r.place)===1)}));
 const noRepeat=winners.length>=2&&winners.every((w,i)=>i===0||(!w.winner||!winners[i-1].winner?false:!!identity(w.winner)&&!!identity(winners[i-1].winner!)&&identity(w.winner)!==identity(winners[i-1].winner!)));
 const paragraphs=[`Your seat at ${history.title} ${history.year} is reserved. The invitation list is short. You’re on it.`];
 if(appearances.length){
  paragraphs.push(`YOUR ${history.title.toUpperCase()} RECORD\n- ${appearances.length} recorded appearance${appearances.length===1?'':'s'}\n- Years: ${appearances.map(a=>a.year).join(', ')}${ranks.length?`\n- Average bottle finish: ${(ranks.reduce((a,b)=>a+b,0)/ranks.length).toFixed(1)}${ranks.length<appearances.length?` across ${ranks.length} ranked entries`:''}`:''}.`);
  if(last){const place=Number(last.entry.place);const placement=Number.isInteger(place)&&place>0&&place<=last.size?` finished ${place===1?'1st':place===2?'2nd':place===3?'3rd':`${place}th`} of ${last.size}`:'';
   paragraphs.push(`In ${last.year}, your ${last.entry.bottle}${placement}.`);
   if(last.entry.award==='winner'||place===1)paragraphs.push(`Congratulations again on ${history.winnerAward}. ${noRepeat?'Nobody in our recorded history has won consecutive editions. You’ll need a strong submission to become the first.':'Your title defense awaits. The table will be coming for that trophy.'} No pressure.`);
   else if(last.entry.award==='swill'||place===last.size)paragraphs.push(`Last year brought you ${history.swillAward}. Keep your chin up—the comeback starts with one bottle. Please wear your Swill medal proudly from the start of the event to the finish, until a new Swill recipient is crowned. It’s a responsibility. It’s an honor. It’s mostly a responsibility.`);
   else paragraphs.push('You know the table. You know the stakes. Perhaps this is the year you clear some shelf space for the trophy.');
  }else paragraphs.push('Welcome back to the table. A new year means a fresh shot at the trophy.');
 }else paragraphs.push(`Welcome to the table. A small field, a blind tasting, and a remarkably serious competition among people who will insist they aren’t taking it seriously. ${history.winnerAward} goes to the winner; ${history.swillAward} gives last place something memorable to wear home.`);
 if(stats.years){
 const facts=[`${stats.yearsLabel}: ${stats.years} recorded editions and ${stats.bottles} bottles.`];
 if(stats.winnerProof!==null)facts.push(`Winning bottles averaged ${stats.winnerProof.toFixed(1)} proof (${stats.winnerProofCount} recorded winning proofs).`);
 if(stats.mostSubmitted)facts.push(`Most-submitted distiller: ${stats.mostSubmitted.name}, with ${stats.mostSubmitted.count} entries.`);
 if(stats.mostSuccessful)facts.push(`Strongest average finish distiller: ${stats.mostSuccessful.name}, finishing ahead of ${stats.mostSuccessful.finish!.toFixed(1)}% of the field on average across ${stats.mostSuccessful.ranked} ranked entries.`);
 paragraphs.push(`YOUR SCOUTING REPORT\n${facts.map(fact=>'- '+fact).join('\n')}\nHistorical patterns, not shopping instructions. A famous label won’t help once it’s hidden.`);
 }
 paragraphs.push('BlindCap will guide the tasting, handle the scoring, and keep your bottle, results and awards with the series history. Your selections will help build your personal tasting profile over time.');
 return paragraphs.join('\n\n');
}
