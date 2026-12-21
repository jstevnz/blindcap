import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {createElement} from 'react';import {renderToStaticMarkup} from 'react-dom/server';
import AwardIcon from '../app/components/AwardIcon';import {LatestSeriesHonors,YearHonors} from '../app/components/SeriesOverview';
import {YORKTOWN_SERIES_ID,seriesAwardArtwork,singleWinnerSeries,singleAwardSeries} from '../lib/award-art';
import {recapPresentation,type RecapModel} from '../lib/post-event-recap';
test('actual Yorktown series identity selects its two artworks; other and standalone series retain defaults',()=>{
 assert.match(seriesAwardArtwork('winner',YORKTOWN_SERIES_ID)!.svg,/tumbler-icon/);assert.match(seriesAwardArtwork('swill',YORKTOWN_SERIES_ID,'detailed')!.svg,/swill-detail/);
 assert.equal(seriesAwardArtwork('winner','different-series'),null);assert.equal(seriesAwardArtwork('swill',null),null);
});
test('small and large image variants render with accessible award names',()=>{
 for(const kind of ['winner','swill'] as const)for(const variant of ['compact','detailed'] as const){const html=renderToStaticMarkup(createElement(AwardIcon,{kind,seriesId:YORKTOWN_SERIES_ID,variant}));assert.match(html,/<img/);assert.ok(html.includes(seriesAwardArtwork(kind,YORKTOWN_SERIES_ID,variant)!.svg));assert.match(html,/alt="The/);}
});
test('generic medal, generic trophy and Pepsi Miss icon are preserved',()=>{
 assert.match(renderToStaticMarkup(createElement(AwardIcon,{kind:'winner',seriesId:'other'})),/Gold trophy/);
 assert.match(renderToStaticMarkup(createElement(AwardIcon,{kind:'swill',seriesId:'other'})),/Bronze medal with ribbon/);
 assert.doesNotMatch(renderToStaticMarkup(createElement(AwardIcon,{kind:'pepsi-miss',seriesId:YORKTOWN_SERIES_ID})),/yorktown-.*-v1/);
});
test('mixed-series award totals never imply all awards belong to Yorktown',()=>{
 assert.equal(singleWinnerSeries([{seriesId:YORKTOWN_SERIES_ID,wins:2}]),YORKTOWN_SERIES_ID);
 assert.equal(singleWinnerSeries([{seriesId:YORKTOWN_SERIES_ID,wins:2},{seriesId:'other',wins:1}]),undefined);
 assert.equal(singleAwardSeries([{seriesId:YORKTOWN_SERIES_ID,wins:0,swills:1},{seriesId:'other',wins:1,swills:0}],'swill'),YORKTOWN_SERIES_ID);
});
test('SVG and PNG exports exist in both sizes and both carry the full award lettering',async()=>{
 for(const award of ['tumbler','swill'])for(const variant of ['icon','detail']){const base=`public/awards/yorktown-${award}-${variant}-v1`;const svg=await readFile(base+'.svg','utf8');assert.match(svg,/<svg/);for(const word of award==='tumbler'?['THE','YORKTOWN','TUMBLER']:['The','SWILL','Award'])assert.ok(svg.includes(`>${word}</text>`),word);const png=await readFile(base+'.png');assert.equal(png.subarray(1,4).toString(),'PNG');assert.equal(png.readUInt32BE(16),variant==='icon'?384:1600);assert.equal(png.readUInt32BE(20),variant==='icon'?448:2000);assert.equal(png[25],6);}
 assert.equal(await readFile('lib/award-art.ts','utf8'),await readFile('supabase/functions/bourbon-api/award-art.ts','utf8'));
});
test('Yorktown honor cards keep participant names but do not duplicate the award names outside the art',()=>{
 const entries=[{name:'Kevin Fisher',bottle:'Eagle Rare',place:1,award:'winner'},{name:'Matthew Poling',bottle:'Noah’s Mill',place:2,award:'swill'}];
 for(const component of [createElement(LatestSeriesHonors,{seriesId:YORKTOWN_SERIES_ID,editions:[{year:2025,revealed:true,entries}],winnerAward:'The Yorktown Tumbler',swillAward:'The Swill Award'}),createElement(YearHonors,{seriesId:YORKTOWN_SERIES_ID,entries,winnerAward:'The Yorktown Tumbler',swillAward:'The Swill Award'})]){const html=renderToStaticMarkup(component);assert.match(html,/Kevin Fisher/);assert.match(html,/Matthew Poling/);assert.match(html,/detail-v1.svg/);assert.doesNotMatch(html,/<(?:p|span)[^>]*>The (?:Yorktown Tumbler|Swill Award)<\//);}
});
test('Yorktown recap uses the full lettered PNGs and other series keep generic award graphics',()=>{
 const model:RecapModel={seriesId:YORKTOWN_SERIES_ID,title:'Yorktown',year:2026,winnerAward:'The Yorktown Tumbler',swillAward:'The Swill Award',hostName:'Kim',prior:[],anomalies:[],entries:[{name:'A',bottle:'A',place:1,award:'winner'},{name:'B',bottle:'B',place:2,award:'swill'}]};
 const custom=recapPresentation(model,'Recap','Thanks everyone.').html;assert.match(custom,/tumbler-detail-v1.png/);assert.match(custom,/swill-detail-v1.png/);assert.doesNotMatch(custom,/<strong>The (?:Yorktown Tumbler|Swill Award)<\/strong>/);
 assert.doesNotMatch(recapPresentation({...model,seriesId:'other'},'Recap','Thanks.').html,/yorktown-.*-v1.png/);
});
