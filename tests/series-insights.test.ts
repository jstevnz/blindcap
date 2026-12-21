import test from 'node:test';import assert from 'node:assert/strict';import {seriesInsights,distilleryLabel} from '../lib/series-insights';
test('series insights exclude blind years, normalize field sizes and preserve missing-proof denominators',()=>{
 const stats=seriesInsights([{year:2021,revealed:true,entries:[{name:'A',bottle:'A',proof:110,place:1,distillery:'Wilett'},{name:'B',bottle:'B',proof:90,place:2,distillery:'Willett'}]},{year:2022,revealed:true,entries:[{name:'A',bottle:'C',proof:100,place:2,distillery:'Willett'},{name:'C',bottle:'D',place:1},{name:'D',bottle:'E',proof:80,place:3}]},{year:2023,revealed:false,entries:[{name:'Secret',bottle:'Secret',proof:200,place:1}]}]);
 assert.equal(stats.bottles,5);assert.equal(stats.years,2);assert.equal(stats.winnerProof,110);assert.equal(stats.winnerProofCount,1);assert.equal(stats.overallProof,95);assert.equal(stats.distilleries[0].count,3);assert.equal(stats.distilleries[0].finish,50);assert.equal(stats.distilleries[0].averageRank,5/3);assert.equal(stats.consistent,null);assert.equal(stats.mostSuccessful?.name,'Willett');
});
test('producer aliases merge naming variants without merging separate MGP sourced brands',()=>{
 assert.equal(distilleryLabel('Wilett'),'Willett');assert.equal(distilleryLabel('Louisville Distilling Company'),'Angel’s Envy');assert.notEqual(distilleryLabel('Penelope Bourbon / MGP'),distilleryLabel('Nashville Barrel Company / MGP'));
 const stats=seriesInsights([{year:2025,revealed:true,entries:[{name:'A',bottle:'x',place:1,distillery:'Small Producer'},{name:'B',bottle:'y',place:2,distillery:'Other'}]}]);assert.equal(stats.mostSuccessful,null);
});
test('empty, incomplete and unranked results do not produce invented proof or standings',()=>{
 const stats=seriesInsights([{year:2021,revealed:true,entries:[{name:'A',bottle:'x',proof:'',place:''},{name:'B',bottle:'y',proof:0,place:9}]}]);assert.equal(stats.proofCount,0);assert.equal(stats.ranked,0);assert.equal(stats.winnerProof,null);assert.equal(stats.overallProof,null);assert.equal(seriesInsights([]).bottles,0);
});
test('adding and deleting a revealed edition recalculates all derived totals without retained test records',()=>{
 const history=[{year:2025,revealed:true,entries:[{name:'A',bottle:'Real',proof:100,place:1,distillery:'Real Distiller'},{name:'B',bottle:'Real Two',proof:90,place:2,distillery:'Real Distiller'}]}];
 const before=seriesInsights(history);
 const withTest=seriesInsights([...history,{year:2026,revealed:true,entries:[{name:'Test',bottle:'Test Winner',proof:190,place:1,distillery:'Test Distiller'},{name:'Test2',bottle:'Test Last',proof:180,place:2,distillery:'Test Distiller'}]}]);
 assert.equal(withTest.bottles,4);assert.equal(withTest.winnerProof,145);
 assert.deepEqual(seriesInsights(history),before);
 assert.equal(seriesInsights(history).overallProof,95);
 assert.deepEqual(seriesInsights([]).distilleries,[]);
});

test('distiller average rank includes all recorded events, excluding missing ranks but counting every submission',()=>{
 const stats=seriesInsights([{year:2024,revealed:true,entries:[{name:'A',bottle:'Repeat',place:1,distillery:'Trace'},{name:'B',bottle:'Other',place:2,distillery:'Other'}]},{year:2025,revealed:true,entries:[{name:'A',bottle:'Repeat',place:3,distillery:'Trace'},{name:'B',bottle:'Third',place:2,distillery:'Trace'},{name:'C',bottle:'Unknown',distillery:'Trace'}]}]);
 assert.equal(stats.mostSuccessful?.count,4);assert.equal(stats.mostSuccessful?.ranked,3);assert.equal(stats.mostSuccessful?.averageRank,2);
});
