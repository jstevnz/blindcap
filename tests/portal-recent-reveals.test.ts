import test from 'node:test';
import assert from 'node:assert/strict';
import {portalRecentReveals,portalHistoryAccessKey,type AnnualRecap} from '../lib/portal-recent-reveals';
import {portalHistoryStats} from '../lib/portal-history-stats';
const year=(n:number,extra:Partial<AnnualRecap>={}):AnnualRecap=>({seriesId:'yorktown',title:'Yorktown Bourbon Night',year:n,eventId:null,logoUrl:'/logo.png',own:null,participating:false,...extra});
test('a new series participant sees recent historical years with logo/name/year and no personal result',()=>{
 const history=[year(2023),year(2025),year(2024)],rows=portalRecentReveals([],history,[]);assert.deepEqual(rows.slice(0,2).map(r=>r.year),[2025,2024]);
 for(const r of rows){assert.equal(r.seriesHistory,true);assert.equal(r.logoUrl,'/logo.png');assert.equal(r.title,'Yorktown Bourbon Night');assert.equal(r.bottle,undefined);assert.equal(r.place,undefined);assert.equal(r.score,undefined);assert.equal(r.href,`/events?series=yorktown&year=${r.year}`);}
 assert.deepEqual(portalHistoryStats([],history),{tasted:0,hosted:0,averagePlace:null,bestFinish:null});
});
test('a linked completed series year the viewer did not attend uses the series page without assuming event-room access',()=>{
 const rows=portalRecentReveals([],[year(2026,{eventId:'other-year',canOpen:false})],[]);assert.equal(rows.length,1);assert.equal(rows[0].href,'/events?series=yorktown&year=2026');assert.equal(rows[0].seriesHistory,true);
});
test('personal and hosted reveals remain intact, deduplicated from annual records, while standalone strangers are excluded',()=>{
 const live=[{id:'own',title:'Year',host:false,participating:true,bottle:{name:'My bourbon',result:{place:2,score:90}}},{id:'host',title:'Hosted',host:true,participating:false,bottle:null},{id:'stranger',title:'Unrelated standalone',host:false,participating:false,bottle:null}];
 const annual=[year(2026,{eventId:'own',participating:true,own:{bottle:'My bourbon',place:2}}),year(2025,{eventId:'host',host:true}),year(2024)];const rows=portalRecentReveals(live,annual,[]);assert.equal(rows.length,3);assert.equal(rows.find(r=>r.id==='own')?.score,90);assert.equal(rows.find(r=>r.id==='own')?.bottle,'My bourbon');assert.equal(rows.find(r=>r.id==='host')?.host,true);assert.equal(rows.find(r=>r.id==='host')?.bottle,undefined);assert.ok(!rows.some(r=>r.id==='stranger'));
});
test('unrevealed results are excluded and a nonparticipant never gets a personal placement from stale own data',()=>{
 const rows=portalRecentReveals([],[year(2026,{revealed:false}),year(2025,{own:{bottle:'Do not show as mine',place:1},participating:false})],[]);assert.equal(rows.length,1);assert.equal(rows[0].bottle,undefined);assert.equal(rows[0].place,undefined);assert.equal(rows[0].seriesHistory,true);
});

test('acceptance and reveal changes refresh series summaries while ordinary ballot revisions do not',()=>{
 const e={id:'event',phase:'setup',revealed:false,participating:false,managing:false,canOpen:false,revision:0};
 assert.notEqual(portalHistoryAccessKey([e]),portalHistoryAccessKey([{...e,participating:true,canOpen:true}]));
 const revised={...e,revision:99};assert.equal(portalHistoryAccessKey([e]),portalHistoryAccessKey([revised]));
 assert.notEqual(portalHistoryAccessKey([e]),portalHistoryAccessKey([{...e,phase:'complete',revealed:true}]));
});
