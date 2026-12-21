import test from 'node:test';
import assert from 'node:assert/strict';
import {seriesInvitationCopy,type InvitationHistory} from '../lib/series-invitation';
const history:InvitationHistory={title:'Yorktown Bourbon Night',year:2026,winnerAward:'The Yorktown Tumbler',swillAward:'The Swill Award',editions:[
 {year:2024,revealed:true,entries:[{name:'Alex',profileId:'a',bottle:'First',distillery:'Willett',proof:100,place:1,award:'winner'},{name:'Sam',profileId:'b',bottle:'Second',distillery:'Buffalo Trace',proof:90,place:2,award:'swill'}]},
 {year:2025,revealed:true,entries:[{name:'Sam',profileId:'b',bottle:'Champion',distillery:'Buffalo Trace',proof:110,place:1,award:'winner'},{name:'Alex',profileId:'a',bottle:'Last',distillery:'Willett',proof:90,place:2,award:'swill'}]},
 {year:2026,revealed:true,entries:[{name:'Secret',profileId:'a',bottle:'Future',proof:200,place:1}]},
 {year:2023,revealed:false,entries:[{name:'Hidden',profileId:'a',bottle:'Never share',proof:200,place:1}]},
]};
test('reigning winner receives linked record, last result and conditional title-defense joke',()=>{
 const text=seriesInvitationCopy(history,'b');
 assert.match(text,/Years: 2024, 2025/);assert.match(text,/Average bottle finish: 1.5/);assert.match(text,/Champion finished 1st of 2/);assert.match(text,/Nobody.*consecutive editions/);assert.match(text,/105.0 proof/);assert.doesNotMatch(text,/Future|Never share/);
});
test('last edition Swill recipient receives medal instructions',()=>{
 const text=seriesInvitationCopy(history,'a');assert.match(text,/Last finished 2nd of 2/);assert.match(text,/Swill medal proudly from the start.*finish/);assert.doesNotMatch(text,/Congratulations again/);
});
test('unknown profile is welcomed without borrowing history from matching names',()=>{
 const text=seriesInvitationCopy(history,'unknown');assert.match(text,/Welcome to the table/);assert.doesNotMatch(text,/YOUR YORKTOWN.*RECORD|Average bottle finish/);assert.match(text,/4 bottles/);
});
test('returning participant who skipped latest edition is not called reigning winner',()=>{
 const copy=structuredClone(history);copy.editions[1].entries![0].profileId='c';
 const text=seriesInvitationCopy(copy,'b');assert.match(text,/Welcome back/);assert.doesNotMatch(text,/Congratulations again|Last year brought/);
});
test('repeat winner and incomplete identities suppress no-repeat claim',()=>{
 const copy=structuredClone(history);copy.editions[1].entries![0].profileId='a';
 assert.doesNotMatch(seriesInvitationCopy(copy,'a'),/Nobody.*consecutive/);
 delete copy.editions[0].entries![0].profileId;
 assert.doesNotMatch(seriesInvitationCopy(copy,'a'),/Nobody.*consecutive/);
});
test('new series has no invented historical statistics',()=>{
 const text=seriesInvitationCopy({...history,editions:[]},'a');assert.match(text,/Welcome to the table/);assert.doesNotMatch(text,/SCOUTING REPORT|averaged|consecutive/);
});
test('website and backend use identical invitation and series calculations',async()=>{
 const {readFile}=await import('node:fs/promises');
 for(const name of ['series-invitation','series-insights']){
 const client=await readFile(`lib/${name}.ts`,'utf8');const edge=await readFile(`supabase/functions/bourbon-api/${name}.ts`,'utf8');
 assert.equal(edge.replaceAll('./series-insights.ts','./series-insights').replaceAll('./round-timing.ts','./round-timing'),client);
 }
});
test('future email copy recalculates from remaining editions after deletion and series removal',()=>{
 const copy=structuredClone(history);copy.editions=copy.editions.filter(e=>e.year!==2025);
 const text=seriesInvitationCopy(copy,'b');assert.match(text,/1 recorded appearance/);assert.match(text,/100.0 proof/);assert.doesNotMatch(text,/Champion|105.0|2024, 2025/);
 assert.doesNotMatch(seriesInvitationCopy({...copy,editions:[]},'b'),/SCOUTING REPORT|recorded appearance/);
});
