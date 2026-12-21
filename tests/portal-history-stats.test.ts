import test from 'node:test';
import assert from 'node:assert/strict';
import {portalHistoryStats} from '../lib/portal-history-stats';
test('historical years count toward tastings, average place and personal best',()=>{
 const annual=[2,6,2,10,4].map((place,i)=>({seriesId:'yorktown',year:2021+i,eventId:null,own:{place}}));
 assert.deepEqual(portalHistoryStats([],annual),{tasted:5,hosted:0,averagePlace:4.8,bestFinish:2});
});
test('linked live and historical records count once and host-only results never affect bottle averages',()=>{
 const annual=[{seriesId:'s',year:2026,eventId:'live',own:{place:3}},{seriesId:'s',year:2025,eventId:null,own:null,host:true},{seriesId:'s',year:2024,eventId:null,own:null}];
 const live=[{id:'live',participating:true,host:true,bottle:{result:{place:2}}},{id:'hosted',participating:false,host:true,bottle:null}];
 assert.deepEqual(portalHistoryStats(live,annual),{tasted:1,hosted:3,averagePlace:2,bestFinish:2});
});
test('missing placements do not become zero or distort the average',()=>{
 assert.deepEqual(portalHistoryStats([],[{seriesId:'s',year:2025,eventId:null,own:{}}]),{tasted:1,hosted:0,averagePlace:null,bestFinish:null});
 assert.deepEqual(portalHistoryStats([],[]),{tasted:0,hosted:0,averagePlace:null,bestFinish:null});
});
