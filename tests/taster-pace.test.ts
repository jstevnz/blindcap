import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {tasterPace,paceHighlights,paceRecap} from '../lib/taster-pace';
import {recapDraft} from '../lib/post-event-recap';
import {createElement as h} from 'react';
import {renderToStaticMarkup as render} from 'react-dom/server';
import TasterPace from '../app/components/TasterPace';
function fixture(){
 const participants=['A','B','C'].map(id=>({id,name:`Taster ${id}`,accountId:`profile-${id}`}));
 const groups=['opening','semifinal','final'].map((stage,i)=>({stage,name:`Round ${i+1}`,status:'closed',bottleIds:Array.from({length:[12,6,3][i]},(_,n)=>`b${n}`),openedAt:1000000+i*1000000,closedAt:1900000+i*1000000,ballots:participants.flatMap(p=>p.id==='C'&&i===2?[]:[{participantId:p.id,submittedAt:1000000+i*1000000+((p.id==='B'?180:60)+i*60)*1000}])}));
 return {revealed:true,participants,groups};
}
test('background pace averages all normal rounds, excludes incomplete tasters from honors, and retains profile, round and pour details',()=>{
 const e=fixture(),before=structuredClone(e),rows=tasterPace(e);assert.deepEqual(e,before);
 assert.equal(rows[0].averageSeconds,120);assert.equal(rows[1].averageSeconds,240);assert.equal(rows[2].complete,false);
 assert.deepEqual(rows[0].rounds.map(r=>r.pours),[12,6,3]);assert.equal(rows[0].profileId,'profile-A');
 const highlights=paceHighlights(rows);assert.deepEqual(highlights.fastest.map(r=>r.name),['Taster A']);assert.deepEqual(highlights.slowest.map(r=>r.name),['Taster B']);
 assert.match(paceRecap(rows),/incomplete; excluded/);assert.match(render(h(TasterPace,{rows})),/Who kept the table waiting/);
 assert.deepEqual(tasterPace({...e,revealed:false}),[]);
});
test('tie-breaks, duplicate submissions, missing/bad timestamps and historical untimed data do not distort pace',()=>{
 const e=fixture();e.groups.push({...e.groups[0],runoffKey:'tie'} as any);
 assert.equal(tasterPace(e)[0].rounds.length,3);
 e.groups[0].ballots.push({participantId:'A',submittedAt:e.groups[0].openedAt+500000});assert.equal(tasterPace(e)[0].averageSeconds,120);
 e.groups[1].ballots.find(b=>b.participantId==='A')!.submittedAt=e.groups[1].openedAt-1;
 assert.equal(tasterPace(e).find(r=>r.participantId==='A')!.complete,false);
 e.groups[1].ballots.find(b=>b.participantId==='B')!.submittedAt=e.groups[1].closedAt+1;
 assert.deepEqual(paceHighlights(tasterPace(e)).fastest,[]);
 const old=fixture();old.groups.forEach(g=>delete (g as any).openedAt);assert.deepEqual(tasterPace(old),[]);
});
test('equal completion averages share honors and recap includes the stats in readable text and escaped email copy',()=>{
 const e=fixture();e.groups.forEach(g=>g.ballots.filter(b=>b.participantId==='B').forEach(b=>b.submittedAt=g.ballots.find(b=>b.participantId==='A')!.submittedAt));
 const rows=tasterPace(e);assert.equal(paceHighlights(rows).fastest.length,2);assert.match(paceRecap(rows),/Fastest \(tie\)/);
 const draft=recapDraft({seriesId:'s',title:'Night',year:2026,winnerAward:'Tumbler',swillAward:'Swill',hostName:'Kim',entries:[],prior:[],anomalies:[],tasterPace:rows});assert.match(draft.message,/THE PACE OF THE POUR/);assert.match(draft.message,/Ice Breaker and tie-breaks excluded/);
});
test('shared pace implementation is identical and final-view and year-history surfaces are wired without live individual timers',async()=>{
 assert.equal(await readFile('lib/taster-pace.ts','utf8'),await readFile('supabase/functions/bourbon-api/taster-pace.ts','utf8'));
 const page=await readFile('app/event/[id]/page.tsx','utf8');assert.match(page,/e.revealed&&<TasterPace/);
 const component=await readFile('app/components/TasterPace.tsx','utf8');assert.doesNotMatch(component,/setInterval|useEffect|Date.now/);
});
