import test from 'node:test';import assert from 'node:assert/strict';import {tasteProfile,type TasteHistory} from '../lib/taste-profile';
function event(id='one'):TasteHistory{return {id,participating:true,results:[{bottleId:'a',bottleName:'Favorite',distillery:'Wilett',proof:120},{bottleId:'b',bottleName:'Second',distillery:'Buffalo Trace',proof:90},{bottleId:'c',bottleName:'Last',distillery:'Willett',proof:80}],ballots:[{stage:'final',entries:[{bottleId:'a',rank:1},{bottleId:'b',rank:2},{bottleId:'c',rank:3}]}]};}
test('preferred proof weights personal finalist ranks and gives each event equal influence',()=>{const first=event();const second=event('two');second.ballots![0].entries=second.ballots![0].entries.slice(0,2);second.results[0].proof=100;const p=tasteProfile([first,second]);assert.equal(p.tastings,2);assert.equal(p.proof,105);assert.equal(p.bottles[0].name,'Favorite');assert.equal(p.bottles[0].firsts,2);assert.equal(p.bottles[0].appearances,2);});
test('opening decisions, runoffs, nonparticipants and repeated events cannot skew preferences',()=>{const first=event();first.ballots!.unshift({stage:'opening',entries:[{bottleId:'c',rank:1}]},{stage:'final',runoff:true,entries:[{bottleId:'c',rank:1},{bottleId:'a',rank:2}]});const p=tasteProfile([first,first,{...event('host'),participating:false}]);assert.equal(p.tastings,1);assert.equal(p.bottles[0].name,'Favorite');assert.equal(p.proof,110);assert.equal(tasteProfile([{...event(),ballots:[]}]).tastings,0);});
test('missing proof does not become zero proof; missing producers remain unknown',()=>{const e=event();e.results=e.results.map(r=>({...r,proof:undefined,distillery:undefined}));const p=tasteProfile([e]);assert.equal(p.proof,null);assert.equal(p.proofEvents,0);assert.equal(p.producers.length,0);assert.equal(p.bottles[0].name,'Favorite');});
test('duplicate ranks or unknown bottles exclude an invalid personal ballot',()=>{const e=event();e.ballots![0].entries[1].rank=1;assert.equal(tasteProfile([e]).tastings,0);e.ballots![0].entries[1].rank=2;e.results=[];assert.equal(tasteProfile([e]).tastings,0);});
test('Round 1 decisions and profile ratings include eliminated bottles without requiring unique ranks',()=>{
 const e=event();e.ballots=[{stage:'opening',entries:[
 {bottleId:'a',rank:0,anotherRound:false,aroma:1,flavor:1,smoothness:1,enjoyment:1},
 {bottleId:'b',rank:0,anotherRound:true,aroma:5,flavor:5,smoothness:5,enjoyment:5},
 {bottleId:'c',rank:0,anotherRound:true,aroma:4,flavor:4,smoothness:4,enjoyment:4}]}];
 const p=tasteProfile([e]);assert.equal(p.tastings,1);assert.equal(p.rounds,1);assert.equal(p.bottles[0].name,'Second');assert.equal(p.bottles.length,3);assert.ok(p.proof!<100);
});
test('all regular rounds contribute while repeat pours do not multiply bottle influence',()=>{
 const e=event();e.ballots=[{stage:'opening',entries:[{bottleId:'a',rank:1},{bottleId:'b',rank:2},{bottleId:'c',rank:3}]},{stage:'semifinal',entries:[{bottleId:'a',rank:1},{bottleId:'b',rank:2},{bottleId:'c',rank:3}]},...e.ballots!];
 const p=tasteProfile([e]);assert.equal(p.rounds,3);assert.equal(p.proof,110);assert.equal(p.bottles[0].appearances,1);assert.equal(p.bottles[0].observations,3);
 e.ballots![0].entries=[{bottleId:'a',rank:3},{bottleId:'b',rank:1},{bottleId:'c',rank:2}];
 assert.ok(tasteProfile([e]).proof!<p.proof!);
});
test('all Pass decisions with valid profiles remain usable and a malformed Round 1 ballot is excluded',()=>{
 const e=event();e.ballots=[{stage:'opening',entries:e.results.map(r=>({bottleId:r.bottleId,rank:0,anotherRound:false,aroma:5,flavor:5,smoothness:5,enjoyment:5}))}];
 assert.equal(tasteProfile([e]).tastings,1);assert.ok(Math.abs(tasteProfile([e]).proof!-290/3)<1e-9);
 e.ballots[0].entries[0].aroma=10;assert.equal(tasteProfile([e]).tastings,0);
});
test('equal calculated preferences use personal championship order before group order or alphabetical names',()=>{
 const e=event();e.results=e.results.map((r,i)=>({...r,bottleName:['Zulu','Alpha','Middle'][i],distillery:['Zulu distiller','Alpha distiller','Middle distiller'][i],place:[3,1,2][i]}));
 e.ballots=[{stage:'opening',entries:[{bottleId:'a',rank:3},{bottleId:'b',rank:1},{bottleId:'c',rank:2}]},{stage:'final',entries:[{bottleId:'a',rank:1},{bottleId:'b',rank:3},{bottleId:'c',rank:2}]}];
 const p=tasteProfile([e]);assert.ok(p.bottles.every(b=>b.average===.5));assert.deepEqual(p.bottles.map(b=>b.name),['Zulu','Middle','Alpha']);assert.equal(p.producers[0].name,'Zulu distiller');assert.equal(p.favoriteBottles.length,1);
});
test('when tied bottles have no championship ranks, group finishing order breaks the tie for every taster',()=>{
 const e=event();e.results=e.results.map((r,i)=>({...r,bottleName:['Alpha','Zulu','Middle'][i],distillery:['Alpha distiller','Zulu distiller','Middle distiller'][i],place:[2,1,3][i]}));
 e.ballots=[{stage:'opening',entries:e.results.map(r=>({bottleId:r.bottleId,rank:0,anotherRound:true,aroma:4,flavor:4,smoothness:4,enjoyment:4}))}];
 const p=tasteProfile([e]);assert.equal(p.bottles[0].name,'Zulu');assert.equal(p.producers[0].name,'Zulu distiller');assert.equal(p.favoriteProducers.length,1);
 const noFinish={...e,results:e.results.map(({place,...r})=>r)};const unresolved=tasteProfile([noFinish]);assert.equal(unresolved.favoriteBottles.length,3);assert.equal(unresolved.favoriteProducers.length,3);
 assert.equal(p.proof,unresolved.proof);assert.equal(p.tastings,unresolved.tastings);assert.equal(p.rounds,unresolved.rounds);
});
test('a better group placement never overrides a higher calculated personal preference; historical group results alone add none',()=>{
 const e=event();e.results=e.results.map((r,i)=>({...r,place:[3,1,2][i]}));e.ballots=[{stage:'opening',entries:e.results.map((r,i)=>({bottleId:r.bottleId,rank:0,anotherRound:true,aroma:i?4:5,flavor:i?4:5,smoothness:i?4:5,enjoyment:i?4:5}))}];
 assert.equal(tasteProfile([e]).bottles[0].name,'Favorite');assert.equal(tasteProfile([{...e,ballots:[]}]).tastings,0);
});
