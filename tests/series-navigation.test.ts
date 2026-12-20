import test from 'node:test';
import assert from 'node:assert/strict';
import {activeSeriesEditions,seriesEventReturn,type SeriesEditionNavigation} from '../lib/series-navigation';
const edition:SeriesEditionNavigation={eventId:'event',eventTitle:'Yorktown 2026',year:2026,phase:'setup',revealed:false,canOpen:true,host:false};
test('series highlights setup, live tasting and awaiting-reveal editions but excludes completed or inaccessible events',()=>{
 const rows=[edition,{...edition,eventId:'live',phase:'opening'},{...edition,eventId:'waiting',phase:'complete'},{...edition,eventId:'finished',phase:'complete',revealed:true},{...edition,eventId:'private',canOpen:false},{...edition,eventId:null}];
 assert.deepEqual(activeSeriesEditions(rows).map(e=>e.eventId),['event','live','waiting']);
});
test('series return links resume current event and distinguish hosting from participating',()=>{
 assert.deepEqual(seriesEventReturn(edition),{href:'/event/event?resume=current',action:'Return to event',status:'Getting ready'});
 assert.equal(seriesEventReturn({...edition,host:true,phase:'final'}).action,'Resume hosting');
 assert.equal(seriesEventReturn({...edition,phase:'complete'}).status,'Waiting for The Reveal');
});
test('newest active year comes first and filtering does not reorder original data',()=>{
 const rows=[{...edition,year:2025},{...edition,year:2027}];
 assert.deepEqual(activeSeriesEditions(rows).map(e=>e.year),[2027,2025]);assert.equal(rows[0].year,2025);
});
test('series branding links logo and name together, including series without a logo',async()=>{
 const {createElement}=await import('react');const {renderToStaticMarkup}=await import('react-dom/server');
 const {default:EventBrand}=await import('../app/components/EventBrand');
 const linked=renderToStaticMarkup(createElement(EventBrand,{logoUrl:'/logo.png',title:'Annual Night',seriesId:'series'}));
 assert.match(linked,/<a[^>]+href="\/events\?series=series"/);assert.match(linked,/<img/);assert.match(linked,/Annual Night/);
 const noLogo=renderToStaticMarkup(createElement(EventBrand,{title:'Annual Night',seriesId:'series'}));assert.match(noLogo,/href="\/events\?series=series"/);
 const standalone=renderToStaticMarkup(createElement(EventBrand,{title:'Standalone',logoUrl:'/logo.png'}));assert.doesNotMatch(standalone,/<a[ >]/);
});
