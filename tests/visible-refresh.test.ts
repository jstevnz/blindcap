import test from 'node:test';
import assert from 'node:assert/strict';
import {startVisibleRefresh,type RefreshEnvironment} from '../lib/visible-refresh';
import {mergePreparationProgress} from '../lib/preparation-sync';
function device(){const win=new EventTarget(),doc=Object.assign(new EventTarget(),{visibilityState:'visible'});let online=true,id=0;const timers=new Map<number,()=>void>();const environment:RefreshEnvironment={window:win,document:doc,online:()=>online,setTimer:fn=>{timers.set(++id,fn);return id;},clearTimer:key=>{timers.delete(key as number);}};return {win,doc,environment,tick(){const entries=[...timers.values()];timers.clear();entries.forEach(fn=>fn());},hide(){doc.visibilityState='hidden';doc.dispatchEvent(new Event('visibilitychange'));},show(){doc.visibilityState='visible';doc.dispatchEvent(new Event('visibilitychange'));},offline(){online=false;win.dispatchEvent(new Event('offline'));},online(){online=true;win.dispatchEvent(new Event('online'));},timerCount:()=>timers.size};}
const settle=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
test('several viewers automatically receive acceptance, submission and drop-off changes without page reload',async()=>{
 let shared={accepted:false,submitted:false,droppedOff:false};const devices=Array.from({length:3},device),seen:typeof shared[]=[shared,shared,shared];const stop=devices.map((d,i)=>startVisibleRefresh({environment:d.environment,refresh:async signal=>{await Promise.resolve();if(!signal.aborted)seen[i]={...shared};}}));await settle();
 for(const next of [{accepted:true,submitted:false,droppedOff:false},{accepted:true,submitted:true,droppedOff:false},{accepted:true,submitted:true,droppedOff:true}]){shared=next;devices.forEach(d=>d.tick());await settle();assert.deepEqual(seen,[next,next,next]);}stop.forEach(fn=>fn());
});
test('mobile hidden screens stop polling and refresh immediately on visibility, pageshow, focus or reconnection',async()=>{
 const d=device();let calls=0;const stop=startVisibleRefresh({environment:d.environment,refresh:async()=>{calls++;}});await settle();assert.equal(calls,1);d.hide();assert.equal(d.timerCount(),0);d.tick();await settle();assert.equal(calls,1);d.show();await settle();assert.equal(calls,2);
 for(const name of ['pageshow','focus']){d.win.dispatchEvent(new Event(name));await settle();}assert.equal(calls,4);d.offline();assert.equal(d.timerCount(),0);d.tick();await settle();assert.equal(calls,4);d.online();await settle();assert.equal(calls,5);stop();
});
test('slow requests never overlap; wake-up events coalesce into one subsequent refresh',async()=>{
 const d=device();let inFlight=0,max=0,calls=0,release:()=>void=()=>{};const stop=startVisibleRefresh({environment:d.environment,refresh:async()=>{calls++;inFlight++;max=Math.max(max,inFlight);await new Promise<void>(resolve=>release=resolve);inFlight--;}});
 d.win.dispatchEvent(new Event('focus'));d.win.dispatchEvent(new Event('pageshow'));d.show();assert.equal(calls,1);release();await settle();assert.equal(calls,2);assert.equal(max,1);release();await settle();assert.equal(d.timerCount(),1);stop();
});
test('cleanup cancels in-flight work and removes timers/listeners; transient errors retry',async()=>{
 const d=device();let calls=0,signal:AbortSignal|undefined;const stop=startVisibleRefresh({environment:d.environment,refresh:async s=>{calls++;signal=s;if(calls===1)throw Error('temporary');}});await settle();assert.equal(d.timerCount(),1);d.tick();await settle();assert.equal(calls,2);stop();assert.equal(signal?.aborted,true);assert.equal(d.timerCount(),0);d.win.dispatchEvent(new Event('focus'));d.show();await settle();assert.equal(calls,2);
});
test('local changes trigger an immediate refresh and lightweight status merges preserve existing photos',async()=>{
 const d=device();let calls=0;const stop=startVisibleRefresh({environment:d.environment,signals:['saved'],refresh:async()=>{calls++;}});await settle();d.win.dispatchEvent(new Event('saved'));await settle();assert.equal(calls,2);stop();
 const base={rows:[{participantId:'p',name:'Full Name',avatarUrl:'https://example.test/photo.jpg',invited:true,accepted:false,bottleSubmitted:false,droppedOff:false}],expected:1,accepted:0,submitted:0,droppedOff:0,ready:false};
 const next={...base,accepted:1,rows:[{...base.rows[0],avatarUrl:null,accepted:true}]};const merged=mergePreparationProgress(base,next);assert.equal(merged.rows[0].accepted,true);assert.equal(merged.rows[0].avatarUrl,base.rows[0].avatarUrl);assert.equal(base.rows[0].accepted,false);
});
test('a hung mobile request is aborted and the next automatic check can retry',async()=>{
 const d=device();let calls=0,aborted=0;const stop=startVisibleRefresh({environment:d.environment,refresh:async signal=>{calls++;await new Promise<void>((_,reject)=>signal.addEventListener('abort',()=>{aborted++;reject(Error('cancelled'));},{once:true}));}});d.tick();await settle();assert.equal(aborted,1);assert.equal(d.timerCount(),1);d.tick();assert.equal(calls,2);stop();await settle();assert.equal(aborted,2);
});

test('off-season has no interval traffic but resumes discovery on focus and switches to live polling after detection',async()=>{
 const d=device();let calls=0,delay=0;
 const stop=startVisibleRefresh({environment:d.environment,intervalMs:()=>delay,signals:['saved'],refresh:async()=>{calls++;}});
 await settle();assert.equal(calls,1);assert.equal(d.timerCount(),0);
 for(let i=0;i<5;i++){d.tick();await settle();}assert.equal(calls,1);
 d.win.dispatchEvent(new Event('focus'));await settle();assert.equal(calls,2);assert.equal(d.timerCount(),0);
 delay=5000;d.win.dispatchEvent(new Event('saved'));await settle();assert.equal(calls,3);assert.equal(d.timerCount(),1);
 d.tick();await settle();assert.equal(calls,4);
 delay=0;d.tick();await settle();assert.equal(calls,5);assert.equal(d.timerCount(),0);
 d.hide();d.show();await settle();assert.equal(calls,6);assert.equal(d.timerCount(),0);stop();
});

test('initial discovery of a new event immediately schedules its pre-event checks, then live updates and stops at reveal',async()=>{
 const d=device();let delay=0,calls=0;const stop=startVisibleRefresh({environment:d.environment,intervalMs:()=>delay,refresh:async()=>{calls++;delay=calls===1?60000:calls===2?5000:0;}});
 await settle();assert.equal(d.timerCount(),1);assert.equal(calls,1);d.tick();await settle();assert.equal(calls,2);assert.equal(d.timerCount(),1);d.tick();await settle();assert.equal(calls,3);assert.equal(d.timerCount(),0);stop();
});
