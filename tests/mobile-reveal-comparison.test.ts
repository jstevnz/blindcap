import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement as h} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import ComparisonTable from '../app/components/ComparisonTable';
import RevealedBottle from '../app/components/RevealedBottle';
import TasterRankCell from '../app/components/TasterRankCell';
import {readFile} from 'node:fs/promises';

test('shared reveal comparison preserves full bottle/owner and all twelve highlighted taster ranks in fixed columns',()=>{
 const entry={score:96,rank:1};
 const html=renderToStaticMarkup(h(ComparisonTable,{tasters:12,children:h('tbody',null,h('tr',null,
 h('td',null,'1'),h('th',{scope:'row'},h(RevealedBottle,{bottle:"Russell’s Reserve Single Barrel",person:{name:'Jeff',fullName:'Jeff Stevens'}})),h('td',null,'98.00'),
 ...Array.from({length:12},(_,i)=>h(TasterRankCell,{key:i,entry,entries:{1:entry},decisions:false}))))}));
 assert.equal((html.match(/comparison-taster-col/g)||[]).length,12);
 assert.equal((html.match(/taster-first-choice/g)||[]).length,12);
 assert.match(html,/Jeff Stevens/);assert.match(html,/Russell’s Reserve Single Barrel/);
 assert.match(html,/tabindex="0"/);assert.match(html,/scroll horizontally/);assert.match(html,/--taster-count:12/);
});
test('final and round reports share the compact table while score controls cannot force the mobile identity column wider',async()=>{
 const [css,page,rounds]=await Promise.all([readFile('app/globals.css','utf8'),readFile('app/event/[id]/page.tsx','utf8'),readFile('app/components/FlightRecap.tsx','utf8')]);
 assert.match(page,/<ComparisonTable tasters=/);assert.match(rounds,/<ComparisonTable tasters=/);
 assert.match(css,/--bottle-width: 140px/);assert.match(css,/--taster-width: 96px/);
 assert.match(css,/\.compact-comparison \.final-score-details \{ min-width: 0;/);
 assert.match(css,/\.compact-comparison \.revealed-bottle \{ min-width: 0; max-width: 100%;/);
});
