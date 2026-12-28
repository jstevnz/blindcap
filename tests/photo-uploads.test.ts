import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {photoDate,resizedPhoto,webpDimensions} from '../lib/photo-metadata';
import {photoCaptureTime,preparePhoto} from '../lib/photo-upload';
import {photoUploadAction,photoUploadPaths,deleteSeriesPhoto} from '../supabase/functions/bourbon-api/photo-uploads';
import {seriesPhotos} from '../supabase/functions/bourbon-api/series-photos';
import {seriesAction} from '../supabase/functions/bourbon-api/series';
const series='11111111-1111-4111-8111-111111111111',actor='22222222-2222-4222-8222-222222222222';
function webp(w=1600,h=1000){const b=new Uint8Array(30),v=new DataView(b.buffer);b.set(Buffer.from('RIFF'));v.setUint32(4,22,true);b.set(Buffer.from('WEBPVP8 '),8);v.setUint32(16,10,true);b.set([0,0,0,0x9d,1,0x2a],20);v.setUint16(26,w,true);v.setUint16(28,h,true);return b;}
function fixture(){
 const rows:any[]=[],files=new Map<string,Blob>(),signed:string[]=[];
 const tables:Record<string,any[]>={bourbon_profiles:[{id:actor,status:'active',role:'member'}],bourbon_series:[{id:series,owner_id:'owner'}],bourbon_series_members:[],bourbon_member_invites:[{invitee_id:actor,event_id:'event'}],bourbon_guest_access:[],bourbon_events:[],bourbon_editions:[{id:'ed',event_id:'event',series_id:series,year:2026}],bourbon_series_photos:rows};
 class Q{filters:((r:any)=>boolean)[]=[];mode='select';value:any;orders:{k:string;a:boolean;n:boolean}[]=[];bounds?:[number,number];constructor(public table:string){}select(){return this;}eq(k:string,v:any){this.filters.push(r=>r[k]===v);return this;}in(k:string,v:any[]){this.filters.push(r=>v.includes(r[k]));return this;}contains(){return this;}order(k:string,o:any={}){this.orders.push({k,a:o.ascending!==false,n:!!o.nullsFirst});return this;}range(a:number,b:number){this.bounds=[a,b];return this;}insert(v:any){this.mode='insert';this.value=v;return this;}delete(){this.mode='delete';return this;}result(){let data=(tables[this.table]??[]).filter(r=>this.filters.every(f=>f(r)));if(this.mode==='insert'){const r={id:'33333333-3333-4333-8333-333333333333',...this.value};rows.push(r);data=[r];}if(this.mode==='delete')for(const r of data)rows.splice(rows.indexOf(r),1);data.sort((x,y)=>{for(const {k,a,n} of this.orders){if(x[k]==null&&y[k]!=null)return n?-1:1;if(x[k]!=null&&y[k]==null)return n?1:-1;if(x[k]<y[k])return a?-1:1;if(x[k]>y[k])return a?1:-1;}return 0;});if(this.bounds)data=data.slice(this.bounds[0],this.bounds[1]+1);return {data,error:null};}async maybeSingle(){const r=this.result();return {data:r.data[0]??null,error:null};}single(){return this.maybeSingle();}then(a:any,b:any){return Promise.resolve(this.result()).then(a,b);}}
 const db:any={from:(t:string)=>new Q(t),rpc:async()=>({data:true,error:null}),storage:{from:(bucket:string)=>{assert.equal(bucket,'bourbon-series-photos');return {createSignedUploadUrl:async(path:string)=>{signed.push(path);return {data:{token:'signed-token'},error:null};},download:async(path:string)=>({data:files.get(path),error:files.has(path)?null:'missing'}),remove:async(paths:string[])=>{paths.forEach(p=>files.delete(p));return {error:null};},createSignedUrls:async(paths:string[])=>({data:paths.map(p=>({signedUrl:'https://private.test/'+p})),error:null})};}}};return {db,rows,files,signed,tables};
}
test('capture dates preserve the camera wall clock, distinguish year from event album and validate real calendar dates',()=>{
 assert.equal(photoDate('2026:12:27 18:30:42'),'2026-12-27T18:30:42');assert.equal(photoDate('2027-01-01T00:20'),'2027-01-01T00:20:00');assert.equal(photoDate(null),null);
 for(const bad of ['2026-02-30T12:00','2026-12-27T24:00','2026-12-27T18:99','2026-12-27T18:30Z'])assert.throws(()=>photoDate(bad));
 assert.deepEqual(resizedPhoto(6000,4000,1600),{width:1600,height:1067});assert.deepEqual(resizedPhoto(4000,6000,400),{width:267,height:400});assert.deepEqual(resizedPhoto(100,80,400),{width:100,height:80});
});
test('original JPEG EXIF timestamp is read before conversion without file-modified fallback',async()=>{
 Object.defineProperty(globalThis,'FileReader',{configurable:true,value:class{result:any;onloadend:any;onerror:any;readAsArrayBuffer(blob:Blob){blob.arrayBuffer().then(b=>{this.result=b;this.onloadend();}).catch(e=>this.onerror(e));}}});
 const t=new Uint8Array(64),v=new DataView(t.buffer);t.set([73,73,42,0,8,0,0,0]);v.setUint16(8,1,true);v.setUint16(10,0x8769,true);v.setUint16(12,4,true);v.setUint32(14,1,true);v.setUint32(18,26,true);v.setUint16(26,1,true);v.setUint16(28,0x9003,true);v.setUint16(30,2,true);v.setUint32(32,20,true);v.setUint32(36,44,true);t.set(Buffer.from('2026:12:27 18:30:42\0'),44);
 const b=Buffer.concat([Buffer.from([255,216,255,225,0,72]),Buffer.from('Exif\0\0'),Buffer.from(t),Buffer.from([255,217])]);
 assert.equal(await photoCaptureTime(new File([b],'old-photo.jpg',{type:'image/jpeg',lastModified:Date.now()})),'2026-12-27T18:30:42');assert.equal(await photoCaptureTime(new File(['no metadata'],'unknown.jpg')),null);delete (globalThis as any).FileReader;
});
test('browser preparation orients and resizes a large image to 1600 and a separate 400 thumbnail before upload',async(t)=>{
 const calls:{w:number;h:number}[]=[],options:any[]=[];let closed=false;
 Object.defineProperty(globalThis,'createImageBitmap',{configurable:true,value:async(_file:any,o:any)=>{options.push(o);return {width:6000,height:4000,close:()=>{closed=true;}};}});
 Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>{const canvas={width:0,height:0,getContext:()=>({drawImage:()=>{calls.push({w:canvas.width,h:canvas.height});}}),toBlob:(fn:any,type:string)=>fn(new Blob(['webp'],{type}))};return canvas;}}});
 Object.defineProperty(globalThis,'FileReader',{configurable:true,value:class{result='data:image/webp;base64,d2VicA==';onload:any;readAsDataURL(){this.onload();}}});
 try{const result=await preparePhoto(new File(['source'],'large.jpg'));assert.deepEqual(calls,[{w:1600,h:1067},{w:400,h:267}]);assert.equal(options[0].imageOrientation,'from-image');assert.equal(result.full.type,'image/webp');assert.equal(result.thumbnail.type,'image/webp');assert.equal(closed,true);}finally{delete (globalThis as any).createImageBitmap;delete (globalThis as any).document;delete (globalThis as any).FileReader;}
});
test('approved series members can upload and save both private variants; year/capture metadata orders overnight photos correctly',async()=>{
 const f=fixture(),ticket:any=await seriesAction({operation:'photo-upload',seriesId:series},f.db,{id:actor,email:'member@example.test'});assert.equal(f.signed.length,2);assert.ok(ticket.path.startsWith(`${series}/${actor}/`));
 f.files.set(ticket.path,new Blob([webp(1600,1000)]));f.files.set(ticket.thumbnailPath,new Blob([webp(400,250)]));
 const saved:any=await seriesAction({operation:'photo-save',seriesId:series,path:ticket.path,year:2026,capturedAt:'2026-12-28T01:30',caption:'After midnight',capturedSource:'metadata'},f.db,{id:actor,email:'member@example.test'});assert.ok(saved.id);assert.equal(f.rows[0].year,2026);assert.equal(f.rows[0].captured_at,'2026-12-28T01:30:00');assert.equal(f.rows[0].uploaded_by,actor);
 const again=await photoUploadAction(f.db,series,actor,{operation:'photo-save',path:ticket.path,year:2026});assert.equal(again.id,saved.id);assert.equal(f.rows.length,1);
 f.rows.push({...f.rows[0],id:'early',storage_path:`${series}/early.webp`,thumbnail_path:null,captured_at:'2026-12-27T18:00:00'},{...f.rows[0],id:'unknown',storage_path:`${series}/unknown.webp`,thumbnail_path:null,captured_at:null});
 const gallery=await seriesPhotos(f.db,series,{year:2026},{actorId:actor,manage:false});assert.deepEqual(gallery.photos.map(p=>p.id),['early',saved.id,'unknown']);assert.ok(gallery.photos[1].thumbnailUrl!.includes('.thumb.webp'));assert.ok(gallery.photos[1].canDelete);
});
test('upload privacy rejects unrelated/pending accounts, cross-profile paths, unsupported years, malformed and oversized photos',async()=>{
 const f=fixture();f.tables.bourbon_member_invites=[];await assert.rejects(seriesAction({operation:'photo-upload',seriesId:series},f.db,{id:actor,email:'x'}),/not invited/);assert.equal(f.signed.length,0);
 f.tables.bourbon_member_invites=[{invitee_id:actor,event_id:'event'}];f.tables.bourbon_profiles[0].status='pending';await assert.rejects(seriesAction({operation:'photo-upload',seriesId:series},f.db,{id:actor,email:'x'}),/Approved/);f.tables.bourbon_profiles[0].status='active';
 assert.throws(()=>photoUploadPaths(series,'other',`${series}/${actor}/33333333-3333-4333-8333-333333333333.webp`));
 const ticket:any=await photoUploadAction(f.db,series,actor,{operation:'photo-upload'});await assert.rejects(photoUploadAction(f.db,series,actor,{operation:'photo-save',path:ticket.path,year:2025}),/existing year/);
 f.files.set(ticket.path,new Blob([webp(2000,1000)]));f.files.set(ticket.thumbnailPath,new Blob([webp(400,200)]));await assert.rejects(photoUploadAction(f.db,series,actor,{operation:'photo-save',path:ticket.path,year:2026}),/resized/);
 assert.throws(()=>webpDimensions(new Uint8Array([1,2,3])));assert.equal(f.rows.length,0);
 await photoUploadAction(f.db,series,actor,{operation:'photo-cancel',path:ticket.path});assert.equal(f.files.size,0);
});
test('only uploader or series administrator can remove a photo; cancellation never removes a saved photo',async()=>{
 const f=fixture(),ticket:any=await photoUploadAction(f.db,series,actor,{operation:'photo-upload'});f.files.set(ticket.path,new Blob([webp()]));f.files.set(ticket.thumbnailPath,new Blob([webp(400,250)]));const saved=await photoUploadAction(f.db,series,actor,{operation:'photo-save',path:ticket.path,year:2026});
 assert.deepEqual(await photoUploadAction(f.db,series,actor,{operation:'photo-cancel',path:ticket.path}),{saved:true});assert.equal(f.files.size,2);
 await assert.rejects(deleteSeriesPhoto(f.db,series,'other',false,saved.id),/Only the uploader/);await deleteSeriesPhoto(f.db,series,actor,false,saved.id);assert.equal(f.rows.length,0);assert.equal(f.files.size,0);
});
test('capture-order migration retains private permissions, adds thumbnail metadata and sorts late-night photos before unknown dates',async()=>{
 const db=new PGlite();try{await db.exec('create role anon;create role authenticated;create role service_role bypassrls;create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);create table bourbon_series(id uuid primary key);create table bourbon_profiles(id uuid primary key);');await db.exec(await readFile('supabase/migrations/202612220001_series_photos.sql','utf8'));await db.exec(await readFile('supabase/migrations/20261228172327_series_photo_uploads_and_capture_order.sql','utf8'));await db.query('insert into bourbon_series values($1)',[series]);for(const [caption,time] of [['late','2026-12-28 01:00'],['early','2026-12-27 18:00'],['unknown',null]])await db.query('insert into bourbon_series_photos(series_id,year,storage_path,captured_at,caption) values($1,2026,$2,$3,$4)',[series,`${series}/${caption}.webp`,time,caption]);assert.deepEqual((await db.query<{caption:string}>('select caption from bourbon_series_photos order by year desc,captured_at asc nulls last,sort_order,id')).rows.map(r=>r.caption),['early','late','unknown']);await db.exec('set role authenticated');await assert.rejects(db.query('select * from bourbon_series_photos'));await db.exec('reset role');assert.equal((await db.query<{public:boolean}>('select public from storage.buckets')).rows[0].public,false);}finally{await db.close();}
});
