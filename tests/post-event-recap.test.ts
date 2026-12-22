import test from 'node:test';
import assert from 'node:assert/strict';
import {recapDraft,recapRecipients,recapPresentation,recapStandings,type RecapModel} from '../lib/post-event-recap';
const model:RecapModel={seriesId:'series',title:'Yorktown Bourbon Night',year:2026,winnerAward:'The Yorktown Tumbler',swillAward:'The Swill Award',hostName:'Kim',entries:[{name:'Last',profileId:'last',bottle:'Bottom',proof:90,place:2,award:'swill',email:'last@example.com'},{name:'Winner',profileId:'winner',bottle:'Top',distillery:'Buffalo Trace',proof:110,place:1,award:'winner',email:'winner@example.com'}],prior:[{year:2025,revealed:true,entries:[{name:'Winner',profileId:'winner',bottle:'Previous',proof:100,place:1},{name:'Other',bottle:'Other',proof:80,place:2}]},{year:2024,revealed:false,entries:[{name:'Secret',bottle:'Secret',proof:200,place:1}]}],anomalies:['Top split the table: one first and one last.']};
test('recap uses recorded results, pouring host, prior revealed years and supported anomalies',()=>{
 const draft=recapDraft(model);assert.equal(draft.subject,'Yorktown Bourbon Night 2026 — Results & Recap');assert.match(draft.message,/A huge thank you to Kim/);assert.doesNotMatch(draft.message,/thank-you/);assert.match(draft.message,/100.0 proof/);assert.match(draft.message,/90.0 proof/);assert.match(draft.message,/after winning in 2025/);assert.match(draft.message,/Swill/);assert.match(draft.message,/split the table/);assert.doesNotMatch(draft.message,/Secret/);assert.equal(recapStandings(model)[0].name,'Winner');assert.equal(model.entries[0].name,'Last');
});
test('recipient list deduplicates addresses and flags missing or invalid details',()=>{
 const r=recapRecipients([...model.entries,{name:'Duplicate',bottle:'x',email:'WINNER@example.com'},{name:'Missing',bottle:'x'},{name:'Invalid',bottle:'x',email:'not-an-email'}]);assert.equal(r.recipients.length,2);assert.deepEqual(r.missing,['Missing','Invalid']);
});
test('edited copy is escaped; email retains branding, readable stats, final order and plain text',()=>{
 const mail=recapPresentation(model,'Edited subject','Thanks <script>alert(1)</script>',{title:model.title,logo:{filename:'logo.png',content:'aGVsbG8=',content_type:'image/png',content_id:'logo'}});
 assert.match(mail.html,/cid:logo/);assert.equal(mail.attachments?.length,1);assert.match(mail.html,/&lt;script&gt;/);assert.doesNotMatch(mail.html,/<script>/);assert.match(mail.html,/Average proof/);assert.match(mail.text,/1. Winner — Top/);assert.match(mail.text,/Edited subject/);assert.match(mail.text,/series=series/);
});
test('historical recap with no ballots, proof or host invents neither preferences nor comparisons',()=>{
 const draft=recapDraft({...model,hostName:'',prior:[],anomalies:[],entries:[{name:'A',bottle:'A',place:1},{name:'B',bottle:'B',place:2}]});assert.match(draft.message,/our host/);assert.doesNotMatch(draft.message,/proof|split the table|Earlier editions/);
});
test('backend and frontend produce identical recap content',async()=>{
 const {readFile}=await import('node:fs/promises');const client=await readFile('lib/post-event-recap.ts','utf8'),edge=await readFile('supabase/functions/bourbon-api/post-event-recap-shared.ts','utf8');assert.equal(edge.replaceAll('./award-art.ts','./award-art').replaceAll('./series-insights.ts','./series-insights').replaceAll('./email-presentation.ts','./email-presentation'),client);
});
