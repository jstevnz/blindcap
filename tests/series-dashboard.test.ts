import test from 'node:test';import assert from 'node:assert/strict';import {createElement} from 'react';import {renderToStaticMarkup} from 'react-dom/server';
import SeriesPage from '../app/components/SeriesDetail';
import {seriesOverview} from '../app/components/SeriesOverview';
const entries=[{personId:'a',profileId:'a',name:'Winning Participant',bottle:'Winning Bourbon',proof:110,place:1,award:'winner'},{personId:'b',profileId:'b',name:'Last Participant',bottle:'Last Bourbon',proof:90,place:2,award:'swill'}];
function fixture(admin:boolean):NonNullable<NonNullable<Parameters<typeof SeriesPage>[0]>["initialDetail"]>{return {id:'series',title:'Yorktown Bourbon Night',logoUrl:null,winnerAward:'The Yorktown Tumbler',swillAward:'The Swill Award',canManage:admin,people:[],leaderboard:[{personId:'a',name:'Winning Participant',wins:1,swills:0,years:[2025],averagePlace:2.75,averageFieldBeaten:76.34,rankedYears:1}],editions:[{id:'active',year:2026,revision:0,source:'Blindcap',eventId:'active-event',eventRevision:0,eventTitle:'Yorktown Bourbon Night 2026',canDelete:admin,canOpen:true,host:admin,phase:'setup',revealed:false,entries:null,canManageNotes:admin,canRecap:false},{id:'history',year:2025,revision:0,source:'Historical entry',eventId:null,eventRevision:null,eventTitle:'Yorktown Bourbon Night 2025',canDelete:admin,canOpen:false,phase:'complete',revealed:true,entries,canRecap:admin}]};}
test('series overview excludes unfinished years and honors the latest revealed edition',()=>{
 const view=seriesOverview(fixture(false).editions);assert.equal(view.stats.bottles,2);assert.equal(view.stats.years,1);assert.equal(view.people,2);assert.equal(view.latest?.year,2025);assert.equal(view.winner?.name,'Winning Participant');assert.equal(view.swill?.name,'Last Participant');
});
test('participant series home keeps active return links and stats while omitting all editing controls',()=>{
 const html=renderToStaticMarkup(createElement(SeriesPage,{initialDetail:fixture(false)}));
 for(const text of ['Latest honors','The running leaderboard','Historical Yorktown Bourbon Night Stats','Through the years','/event/active-event?resume=current','Return to event','Final standings · 2 bottles','Winning Bourbon','Last Bourbon'])assert.ok(html.includes(text),text);
 for(const text of ['Admin &amp; editing','Delete 2025 event','Save award names','Create annual edition','Private notes','Post-event recap'])assert.ok(!html.includes(text),text);
 assert.match(html,/<details class="series-year-results">/);
});
test('admin functions remain available together after public history, with each year managed explicitly',()=>{
 const html=renderToStaticMarkup(createElement(SeriesPage,{initialDetail:fixture(true)}));
 assert.ok(html.indexOf('id="series-admin"')>html.indexOf('id="series-years"'));
 for(const text of ['Manage a year','Choose year','Beyond the bottles','Create an annual edition','Add an existing event to this series','Add or edit historical results','Series logo','Award names','Delete series','Resume hosting'])assert.ok(html.includes(text),text);
 assert.match(html,/<details class="series-admin" id="series-admin">/);
 assert.match(html,/id="series-history-editor"/);
});
test('new series has useful empty states without imaginary awards or results',()=>{
 const detail={...fixture(false),editions:[],leaderboard:[]};const html=renderToStaticMarkup(createElement(SeriesPage,{initialDetail:detail}));assert.match(html,/Your first revealed results/);assert.match(html,/No annual editions yet/);assert.doesNotMatch(html,/Winning Participant|Last Bourbon/);
});

test('leaderboard shows average finish and participation without a rank number or composite rating',()=>{const html=renderToStaticMarkup(createElement(SeriesPage,{initialDetail:fixture(false)}));const section=html.split('id="series-leaderboard"')[1].split('id="series-insights"')[0];assert.match(section,/2.75/);assert.match(section,/1 year/);assert.doesNotMatch(section,/Series rating|<th>Rank<|<th>Rating<|How the series rating/);});

test('series origin history uses the existing navigation and a readable shared card; editor stays admin-only',()=>{
 const participant={...fixture(false),originStory:'Wine before bourbon.\n\nDo you like it? <script>bad()</script>'};
 const html=renderToStaticMarkup(createElement(SeriesPage,{initialDetail:participant}));
 assert.match(html,/<a href="#series-event-history">Event history<\/a>/);assert.match(html,/id="series-event-history"/);assert.match(html,/How it all started/);assert.match(html,/Wine before bourbon\.<\/p><p>/);assert.doesNotMatch(html,/<script>|Save event history/);assert.match(html,/&lt;script&gt;/);
 const admin=renderToStaticMarkup(createElement(SeriesPage,{initialDetail:{...participant,canManage:true}}));assert.match(admin,/Save event history/);assert.match(admin,/maxlength="4000"/i);
 const empty=renderToStaticMarkup(createElement(SeriesPage,{initialDetail:fixture(false)}));assert.doesNotMatch(empty,/href="#series-event-history"|id="series-event-history"/);
});
