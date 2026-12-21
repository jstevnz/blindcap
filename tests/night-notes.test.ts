import test from 'node:test';import assert from 'node:assert/strict';
import {emptyNightNotes,validateNightNotes,selectedNightStory,supportsNightHistory,appendNightStory} from '../lib/night-notes';
test('notes are private by default and only checked nonblank sections can be offered to a recap',()=>{
 const notes=emptyNightNotes();assert.equal(selectedNightStory(notes),'');notes.dinner.text='PRIVATE DINNER NOTE';notes.happyHour={text:'Happy Hour at the bar',include:true};notes.roulette={text:' ',include:true};const story=selectedNightStory(validateNightNotes(notes));assert.match(story,/Happy Hour at the bar/);assert.doesNotMatch(story,/PRIVATE|Roulette/);
});
test('notes reject unsupported fields, invalid booleans and excessive text; historical editions stay unchanged',()=>{
 assert.throws(()=>validateNightNotes({secret:{text:'x',include:true}}),/supported/);assert.throws(()=>validateNightNotes({other:{text:'x',include:'true'}}),/2,000/);assert.throws(()=>validateNightNotes({other:{text:'x'.repeat(2001),include:true}}),/2,000/);assert.equal(supportsNightHistory(2025,true),false);assert.equal(supportsNightHistory(2026,false),false);assert.equal(supportsNightHistory(2026,true),true);assert.equal(supportsNightHistory(2027,true),true);
});
test('backend validates and selects notes with identical rules',async()=>{const {readFile}=await import('node:fs/promises');assert.equal(await readFile('lib/night-notes.ts','utf8'),await readFile('supabase/functions/bourbon-api/night-notes-shared.ts','utf8'));});

test('selected memories become readable paragraphs only when explicitly added',()=>{assert.equal(appendNightStory('Results','Happy Hour\nWe met at the bar'),'THE NIGHT BEYOND THE POURS\n\nHappy Hour\nWe met at the bar\n\nResults');assert.equal(appendNightStory('Results',''),'Results');assert.throws(()=>appendNightStory('x'.repeat(16000),'Extra'),/Shorten/);});
