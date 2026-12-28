import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {distilleries,distilleryLabel,isKnownDistillery} from '../lib/distilleries';
import {seriesInsights} from '../lib/series-insights';import {tasteProfile,type TasteHistory} from '../lib/taste-profile';
import {createEvent,applyCommand,snapshot,results} from '../lib/engine';import {bottleDetails} from '../supabase/functions/bourbon-api/series-shared';
import {createElement as h} from 'react';import {renderToStaticMarkup as render} from 'react-dom/server';import DistilleryPicker from '../app/components/DistilleryPicker';
const owner={id:'owner',email:'owner@example.test'};
test('agreed aliases, punctuation and case share standard labels; Daryl Proof and unrelated sourced brands stay separate',()=>{
 for(const [input,expected] of [['Woodford','Woodford Reserve'],['woodford reserve','Woodford Reserve'],['James B. Beam Distilling Co.','James B. Beam'],['Louisville Distilling Co','Angel’s Envy'],['Angels Envy','Angel’s Envy'],['Old Van Winkle Distillery','Buffalo Trace'],['Van Winkle','Buffalo Trace'],['Daryl Proof','Daryl Proof']]){assert.equal(distilleryLabel(input),expected);assert.ok(isKnownDistillery(input));}
 assert.equal(distilleryLabel('  New Small Producer  '),'New Small Producer');assert.equal(isKnownDistillery('New Small Producer'),false);assert.notEqual(distilleryLabel('Old Forester'),distilleryLabel('Woodford'));assert.notEqual(distilleryLabel('Penelope Bourbon / MGP'),distilleryLabel('Nashville Barrel Company / MGP'));
 assert.equal(distilleryLabel('constructor'),'constructor');assert.equal(isKnownDistillery('constructor'),false);
 assert.equal(new Set(distilleries).size,distilleries.length);
});
test('existing reports and taste profiles merge old labels without rewriting records, scores or proof',()=>{
 const e:TasteHistory={id:'e',participating:true,results:[{bottleId:'a',bottleName:'A',distillery:'Woodford',proof:100,place:1},{bottleId:'b',bottleName:'B',distillery:'Woodford Reserve',proof:90,place:2},{bottleId:'c',bottleName:'C',distillery:'Old Van Winkle Distillery',proof:100,place:3},{bottleId:'d',bottleName:'D',distillery:'Buffalo Trace',proof:90,place:4},{bottleId:'e',bottleName:'E',distillery:'Daryl Proof',proof:100,place:5}],ballots:[{stage:'final',entries:['a','b','c','d','e'].map((bottleId,i)=>({bottleId,rank:i+1}))}]};const before=structuredClone(e),p=tasteProfile([e]);assert.equal(p.producers.find(r=>r.name==='Woodford Reserve')!.appearances,2);assert.equal(p.producers.find(r=>r.name==='Buffalo Trace')!.appearances,2);assert.equal(p.producers.find(r=>r.name==='Daryl Proof')!.appearances,1);assert.deepEqual(e,before);
 const stats=seriesInsights([{year:2026,revealed:true,entries:e.results.map(r=>({name:'Taster',bottle:r.bottleName,distillery:r.distillery,proof:r.proof,place:r.place}))}]);assert.equal(stats.distilleries.find(r=>r.name==='Buffalo Trace')!.count,2);assert.equal(stats.distilleries.find(r=>r.name==='Woodford Reserve')!.count,2);assert.equal(stats.bottles,5);
});
test('bottle submission standardizes the saved label, retains entered text, and does not clear drop-off for an equivalent name',()=>{
 let e=createEvent(owner.id,'Canonical bottle',2);e.workflowVersion=2;e.participants=[{id:'a',name:'A',email:'a@example.test'},{id:'b',name:'B',email:'b@example.test'}];
 e=applyCommand(e,owner,{type:'bottle-entry',participantId:'a',name:'Bottle A',distillery:'Woodford',proof:100});assert.equal(e.bottles[0].distillery,'Woodford Reserve');assert.equal(e.bottles[0].distilleryEntered,'Woodford');
 e.participants[0].bottleDroppedOffAt='2026-12-27T00:00:00Z';const id=e.bottles[0].id;
 e=applyCommand(e,owner,{type:'bottle-entry',participantId:'a',name:'Bottle A',distillery:'Woodford Reserve',proof:100});assert.equal(e.bottles[0].id,id);assert.equal(e.participants[0].bottleDroppedOffAt,'2026-12-27T00:00:00Z');assert.equal(e.bottles[0].distilleryEntered,'Woodford');
 e.bottles[0].distillery='Old Van Winkle Distillery';const raw=structuredClone(e);const view=snapshot(e,owner);assert.equal((view.bottles[0] as any).distillery,'Buffalo Trace');assert.deepEqual(e,raw);
 assert.equal(bottleDetails({distillery:'Louisville Distilling Co',proof:100}).distillery,'Angel’s Envy');
});
test('picker offers standard options and an explicit new-producer path, with consistent browser and backend mappings',async()=>{
 const html=render(h(DistilleryPicker,{value:'Woodford',onChange:()=>{}}));assert.match(html,/<datalist/);assert.match(html,/Woodford Reserve/);assert.match(html,/Not listed/);assert.match(html,/Saved as/);
 const custom=render(h(DistilleryPicker,{value:'New Small Producer',onChange:()=>{}}));assert.match(custom,/Your host can review/);
 assert.equal(await readFile('lib/distilleries.ts','utf8'),await readFile('supabase/functions/bourbon-api/distilleries.ts','utf8'));
});
