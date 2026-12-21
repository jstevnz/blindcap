import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {emailPresentation,emailBody} from '../lib/email-presentation';
import {recapDraft,recapPresentation,type RecapModel} from '../lib/post-event-recap';
import {send} from '../supabase/functions/bourbon-api/community';
const brand={title:'Yorktown Bourbon Night 2026',logo:{filename:'logo.png',content:'test-only',content_type:'image/png' as const,content_id:'event-logo'}};
test('email formatting gives sections, event facts, bullets and invitation links distinct readable structure',()=>{
 const text='Hi Jeff,\n\nYOUR SCOUTING REPORT\n- Winning proof: 103.2\n- Most-submitted distiller: Willett\n\nWhen: Sunday, December 27, 2026\nWhere: 4405 Yorktown Dr., McDonald, PA 15057\nBottle drop-off: before Christmas Eve.\nBourbon only for this event. No rye.\n\nYOUR NEXT STEPS\n1. Accept your invitation.\n2. Submit your bottle.\n\nhttps://blindcap.net/event/example/welcome';
 const {html,attachments}=emailPresentation(text,brand);
 for(const label of ['YOUR SCOUTING REPORT','When:','Where:','Bottle drop-off:','Bourbon only for this event.'])assert.ok(html.includes(`<strong>${label}</strong>`),label);
 assert.match(html,/<ul[^>]*>.*<li/s);assert.match(html,/<ol[^>]*>.*Accept your invitation/s);assert.match(html,/Open your event invitation/);assert.match(html,/href="https:\/\/blindcap.net\/event\/example\/welcome"/);assert.match(html,/src="cid:event-logo"/);assert.equal(attachments?.length,1);
 assert.match(html,/font-size:16px/);assert.match(html,/name="viewport"/);
});
test('untrusted email text stays escaped while intentional emphasis and approved links work',()=>{
 const html=emailBody('TABLE TALK\n- **A standout**\n- <script>alert(1)</script>\n\nWhere: <img src=x onerror=alert(1)>\n\njavascript:alert(1)\nhttps://evil.test/path');
 assert.match(html,/<strong>A standout<\/strong>/);assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>|<img src=x|href="javascript:|href="https:\/\/evil/);
});
test('closing recap retains awards, stats and ordered results with clear section headings and bullet comparisons',()=>{
 const model:RecapModel={seriesId:'simulation',title:'Yorktown',year:2026,winnerAward:'Tumbler',swillAward:'Swill',hostName:'Kim',entries:[{name:'A',bottle:'Winner',proof:110,distillery:'Willett',place:1},{name:'B',bottle:'Last',proof:90,place:2}],prior:[],anomalies:['One taster ranked the last-place bottle first.']};
 const draft=recapDraft(model),mail=recapPresentation(model,draft.subject,draft.message,brand);
 assert.match(mail.html,/<strong>THE NIGHT IN NUMBERS<\/strong>/);assert.match(mail.html,/<strong>TABLE TALK<\/strong>/);assert.match(mail.html,/<ul/);assert.match(mail.html,/Final standings/);assert.match(mail.html,/Kim/);assert.match(mail.html,/src="cid:event-logo"/);assert.match(mail.text,/THE NIGHT IN NUMBERS\n- /);assert.match(mail.text,/1. A — Winner/);
});
test('app-generated messages without a specialized template receive the shared HTML formatting and preserve plain text',async()=>{
 const original=globalThis.fetch;let captured:any;
 globalThis.fetch=async(_url,options)=>{captured=JSON.parse(String(options?.body));return new Response('{}',{status:200});};
 try{const text='YOUR ACCOUNT\n- Verify your email\n- Await approval';await send({rpc:async()=>({data:true,error:null})} as any,new Request('https://blindcap.net',{headers:{'x-blindcap-email-key':'test-only'}}),'test@example.test','Welcome',text,'test-formatting');assert.equal(captured.text,text);assert.match(captured.html,/<strong>YOUR ACCOUNT<\/strong>/);assert.match(captured.html,/<ul/);}finally{globalThis.fetch=original;}
});
test('shared email renderer and drop-off checklist match the backend',async()=>{
 for(const name of ['email-presentation','bottle-drop-off'])assert.equal(await readFile(`lib/${name}.ts`,'utf8'),await readFile(`supabase/functions/bourbon-api/${name}.ts`,'utf8'));
});
