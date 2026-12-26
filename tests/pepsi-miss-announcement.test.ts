import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement as h} from 'react';
import {renderToStaticMarkup as render} from 'react-dom/server';
import IcebreakerPanel from '../app/components/IcebreakerPanel';
import type {Snapshot} from '../lib/engine';
function fixture(admin=false):Snapshot{
 return {id:'event',admin,phase:'opening',participants:[{id:'steve',name:'Steve B.'}],resultPeople:{steve:{name:'Steve B.',fullName:'Steve Barth'}},groups:[],tasterCount:1,
 icebreaker:{status:'revealed',results:[{participantId:'steve',place:1,correct:1,picks:[{cup:1,actual:'Pepsi',selected:'Coca-Cola',correct:false},{cup:2,actual:'Coca-Cola',selected:'Pepsi',correct:false},{cup:3,actual:'RC Cola',selected:'RC Cola',correct:true}]}]}
 } as unknown as Snapshot;
}
const html=(event:Snapshot)=>render(h(IcebreakerPanel,{event,busy:false,send:async()=>{},refresh:async()=>{}}));
test('all viewers see a prominent Pepsi Miss award before instructions and results, only after host reveal',()=>{
 for(const admin of [false,true]){const e=fixture(admin),output=html(e);assert.match(output,/Steve Barth missed Pepsi!/);assert.match(output,/Pepsi worked undercover/);assert.match(output,/Pepsi can crossed out with a red circle and slash/);assert.match(output,/role="status" aria-live="polite"/);assert.ok(output.indexOf('pepsi-miss-announcement')<output.indexOf('ICE BREAKER REVEAL'));assert.match(output,/Steve called the Pepsi cup <strong>Coca-Cola/);}
 for(const status of ['waiting','open'] as const){const e=fixture();e.icebreaker!.status=status;assert.doesNotMatch(html(e),/pepsi-miss-announcement/);}
});
test('correct Pepsi gets congratulations only in reveal; no announcement without Steve or a complete Pepsi result',()=>{
 let e=fixture();e.icebreaker!.results![0].picks[0]={cup:1,actual:'Pepsi',selected:'Pepsi',correct:true};assert.match(html(e),/Congrats, Steve—you can keep your job!/);assert.match(html(e),/Pepsi identified correctly/);assert.doesNotMatch(html(e),/THE “PEPSI MISS” AWARD|Pepsi can crossed out/);
 for(const status of ['open','waiting'] as const){e.icebreaker!.status=status;assert.doesNotMatch(html(e),/keep your job|pepsi-miss-announcement/);}
 e=fixture();e.resultPeople.steve={name:'Someone Else',avatarUrl:null};assert.doesNotMatch(html(e),/pepsi-miss-announcement/);
 e=fixture();e.icebreaker!.results=[];assert.doesNotMatch(html(e),/pepsi-miss-announcement/);
 e=fixture();e.icebreaker!.results![0].picks=e.icebreaker!.results![0].picks.filter(p=>p.actual!=='Pepsi');assert.doesNotMatch(html(e),/pepsi-miss-announcement/);
});
