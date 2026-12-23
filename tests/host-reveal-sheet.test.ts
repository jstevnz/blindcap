import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement as h} from 'react';
import {renderToStaticMarkup as render} from 'react-dom/server';
import HostRevealSheet,{announcementOrder} from '../app/components/HostRevealSheet';
import HostFinalStandings from '../app/components/HostFinalStandings';
import type {Snapshot} from '../lib/engine';
import {readFile} from 'node:fs/promises';
function fixture(n=12):Snapshot {
 const results=Array.from({length:n},(_,i)=>({bottleId:`b${i+1}`,place:i+1,score:100-i,tier:'final' as const,stages:{final:100-i},preference:100-i,enjoyment:5}));
 return {admin:true,phase:'complete',revealed:false,results,
 bottles:results.map(r=>({id:r.bottleId,number:r.place,name:`Bourbon ${r.place}`,ownerId:`p${r.place}`})),
 participants:results.map(r=>({id:`p${r.place}`,name:`Taster ${r.place}`})),
 resultPeople:Object.fromEntries(results.map(r=>[`p${r.place}`,{name:`Taster ${r.place}`,fullName:`Full Owner ${r.place}`}]))
 } as unknown as Snapshot;
}
const props=(event:Snapshot)=>({event,busy:false,onReveal:()=>{}});
test('twelve-bottle host announcements descend 11 to 4, then Swill, then winner, without announcing runners-up',()=>{
 const event=fixture();const html=render(h(HostRevealSheet,props(event)));
 assert.deepEqual([...html.matchAll(/data-place="(\d+)"/g)].map(m=>Number(m[1])),[11,10,9,8,7,6,5,4,12,1]);
 assert.match(html,/Four bottles remain unannounced/);assert.match(html,/Full Owner 12/);assert.match(html,/Full Owner 1</);
 assert.doesNotMatch(html,/Full Owner [23]</);assert.match(html,/Host only/);assert.match(html,/press the final Reveal button/);
 assert.equal((html.match(/<button/g)||[]).length,1);assert.doesNotMatch(html,/Cup \d/);
});
test('announcement order adapts across two to sixteen bottles, leaves source rankings intact and never repeats an award entry',()=>{
 for(let n=2;n<=16;n++){
  const original=fixture(n).results!;const input=[...original].reverse();const copy=structuredClone(input);
  const order=announcementOrder(input);const placements=order.placements.map(r=>r.place);
  assert.deepEqual(placements,Array.from({length:Math.max(0,n-4)},(_,i)=>n-1-i));
  assert.equal(order.swill?.place,n);assert.equal(order.winner?.place,1);assert.deepEqual(input,copy);
  const all=[...order.placements,order.swill!,order.winner!];assert.equal(new Set(all.map(r=>r.bottleId)).size,all.length);
 }
});
test('sheet is private, available only after final completion, disappears on Reveal, and respects busy state',()=>{
 const event=fixture();
 for(const changes of [{admin:false},{phase:'final' as const},{revealed:true},{results:null}])assert.equal(render(h(HostRevealSheet,props({...event,...changes}))), '');
 assert.match(render(h(HostRevealSheet,{...props(event),busy:true})),/<button disabled=""/);
});
test('both private host result entry points show the sheet, with the ordinary ranked list collapsed before Reveal',async()=>{
 const html=render(h(HostFinalStandings,{...props(fixture()),onResults:()=>{}}));
 assert.match(html,/<details class="panel host-final-standings"><summary>Full final rankings · host reference/);
 assert.equal((html.match(/reveal-sheet-heading/g)||[]).length,2);
 const page=await readFile('app/event/[id]/page.tsx','utf8');assert.match(page,/<HostRevealSheet event=\{e\}/);
 const revealed=render(h(HostFinalStandings,{...props({...fixture(),revealed:true}),onResults:()=>{}}));
 assert.doesNotMatch(revealed,/REVEAL SHEET/);assert.match(revealed,/<details class="panel host-final-standings" open="">/);
});
