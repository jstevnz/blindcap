import test from 'node:test';import assert from 'node:assert/strict';
import {seriesLeaderboardMetrics,rankedSeriesLeaderboard,publicSeriesLeaderboard,SERIES_LEADERBOARD_WEIGHTS} from '../lib/series-leaderboard';
const row=(id:string,place?:number,award?:string)=>({personId:id,name:id,place,award});
test('averages use only valid recorded finishes and adjust for each edition field size',()=>{
 const result=seriesLeaderboardMetrics([{year:2024,entries:[row('A',2),row('B',1,'winner')]},{year:2025,entries:[row('A',2),row('B',1,'winner'),row('C',3),row('D',4,'swill')]},{year:2026,revealed:false,entries:[row('A',1,'winner'),row('B',2)]}]);
 const a=result.rows.find(r=>r.personId==='A')!;assert.equal(a.averagePlace,2);assert.equal(a.averageFieldBeaten,100/3);assert.equal(a.participationCount,2);assert.equal(result.recordedYears,2);assert.equal(result.rows.find(r=>r.personId==='B')!.wins,2);
});
test('linked profiles merge renamed historical entries and duplicate years do not double count',()=>{
 const result=seriesLeaderboardMetrics([{year:2024,entries:[{...row('old',1,'winner'),profileId:'profile',name:'Old Name'},row('B',2)]},{year:2025,entries:[{...row('new',2),profileId:'profile',name:'New Name'},row('B',1,'winner')]},{year:2025,entries:[{...row('again',1,'winner'),profileId:'profile',name:'New Name'},row('B',2)]}]);
 const p=result.rows.find(r=>r.profileId==='profile')!;assert.equal(p.name,'New Name');assert.equal(p.wins,1);assert.deepEqual(p.years,[2024,2025]);assert.equal(p.averagePlace,1.5);
});
test('missing placements preserve participation and awards without inventing average finishes',()=>{
 const r=seriesLeaderboardMetrics([{year:2025,entries:[row('A',undefined,'winner'),row('B',undefined,'swill')]}]).rows;
 assert.equal(r[0].averagePlace,null);assert.equal(r[0].averageFieldBeaten,null);assert.equal(r[0].wins,1);assert.equal(r[0].participationCount,1);assert.equal(r[1].swillAvoidance,0);
});

test('agreed weights total 100 and a fully established perfect record earns 100',()=>{
 assert.equal(Object.values(SERIES_LEADERBOARD_WEIGHTS).reduce((a,b)=>a+b,0),100);
 const editions=[2023,2024,2025].map(year=>({year,entries:[row('A',1,'winner'),row('B',2,'swill')]}));const a=rankedSeriesLeaderboard(editions).find(r=>r.personId==='A')!;assert.equal(a.rating,100);assert.equal(a.finishConfidence,1);assert.deepEqual(a.components,{wins:40,finish:35,participation:20,swill:5});
});
test('a single winning appearance gets full win credit but only one third of finish credit',()=>{
 const results=rankedSeriesLeaderboard([{year:2023,entries:[row('Veteran',1,'winner'),row('Other',2),row('Last',3,'swill')]},{year:2024,entries:[row('Other',1,'winner'),row('Third',2),row('Veteran',3,'swill')]},{year:2025,entries:[row('Newcomer',1,'winner'),row('Third',2),row('Veteran',3,'swill')]}]);
 const newcomer=results.find(r=>r.personId==='Newcomer')!,veteran=results.find(r=>r.personId==='Veteran')!;
 assert.equal(newcomer.components.wins,40);assert.equal(newcomer.finishConfidence,1/3);assert.ok(Math.abs(newcomer.components.finish-35/3)<1e-9);assert.ok(veteran.rating>newcomer.rating);assert.ok(results.indexOf(veteran)<results.indexOf(newcomer));
});
test('participation earns points even when average finishes differ, not only as a tie break',()=>{
 const editions=[2021,2022,2023,2024,2025].map((year,i)=>({year,entries:[row('Winner',1,'winner'),row(i===0?'New':'Replacement',2),row('Regular',3),row('Fourth',4),row('Last',5,'swill')]}));
 const ranks=rankedSeriesLeaderboard(editions),regular=ranks.find(r=>r.personId==='Regular')!,newcomer=ranks.find(r=>r.personId==='New')!;assert.ok(regular.averagePlace!>newcomer.averagePlace!);assert.equal(regular.components.participation,20);assert.equal(newcomer.components.participation,4);assert.ok(regular.rating>newcomer.rating);
});
test('public leaderboard retains the derived order and statistics without publishing internal scores or ranks',()=>{
 const editions=[{year:2025,entries:[row('Winner',1,'winner'),row('B',2),row('A',2),row('Last',4,'swill')]}];
 const internal=rankedSeriesLeaderboard(editions),rows=publicSeriesLeaderboard(editions);assert.deepEqual(rows.map(r=>r.personId),internal.map(r=>r.personId));assert.equal(rows[0].averagePlace,1);for(const row of rows)for(const key of ['rating','rank','components','finishConfidence','swillAvoidance'])assert.ok(!(key in row),key);
 assert.equal(internal.find(r=>r.personId==='A')!.rank,internal.find(r=>r.personId==='B')!.rank);
});
test('deleting an edition recalculates averages, participation and order; mirrored backend stays identical',async()=>{
 const editions=[{year:2024,entries:[row('A',1,'winner'),row('B',2,'swill')]},{year:2025,entries:[row('B',1,'winner'),row('A',2,'swill')]}];assert.equal(publicSeriesLeaderboard(editions.filter(e=>e.year!==2024))[0].personId,'B');assert.deepEqual(publicSeriesLeaderboard([]),[]);
 const {readFile}=await import('node:fs/promises');assert.equal(await readFile('lib/series-leaderboard.ts','utf8'),await readFile('supabase/functions/bourbon-api/series-leaderboard.ts','utf8'));
});
