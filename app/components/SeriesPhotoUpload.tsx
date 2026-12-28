"use client";
import {useRef,useState} from 'react';
import {browser,request} from '@/lib/browser';
import {preparePhoto,type PreparedPhoto} from '@/lib/photo-upload';
type Item={id:string;name:string;photo:PreparedPhoto;year:string;capturedAt:string;source:string;caption:string;status:'ready'|'uploading'|'saved'|'error';error?:string};
export default function SeriesPhotoUpload({seriesId,years,onUploaded}:{seriesId:string;years:number[];onUploaded:()=>void}){
 const [items,setItems]=useState<Item[]>([]),[preparing,setPreparing]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const pending=useRef(new Map<string,{ticket:any;full:boolean;thumb:boolean}>());
 const choices=[...new Set(years)].sort((a,b)=>b-a);
 const patch=(id:string,change:Partial<Item>)=>setItems(old=>old.map(item=>item.id===id?{...item,...change}:item));
 async function choose(files:File[]){setPreparing(true);setError('');const prepared:Item[]=[];try{for(const file of files){try{const photo=await preparePhoto(file);const capturedYear=photo.capturedAt?.slice(0,4);prepared.push({id:crypto.randomUUID(),name:file.name,photo,year:choices.includes(Number(capturedYear))?capturedYear!:String(choices[0]??''),capturedAt:photo.capturedAt??'',source:photo.capturedAt?'metadata':'unknown',caption:'',status:'ready'});}catch(e){setError(old=>[old,`${file.name}: ${(e as Error).message}`].filter(Boolean).join(' '));}}setItems(prepared);}finally{setPreparing(false);}}
 async function upload(){setBusy(true);setError('');let saved=false;try{for(const item of items.filter(i=>i.status!=='saved')){
  if(!choices.includes(Number(item.year))){patch(item.id,{status:'error',error:'Choose an event year.'});continue;}
  patch(item.id,{status:'uploading',error:undefined});
  try{let work=pending.current.get(item.id);if(!work){const ticket=await request('/api/series',{operation:'photo-upload',seriesId});work={ticket,full:false,thumb:false};pending.current.set(item.id,work);}const {ticket}=work,bucket=browser().storage.from('bourbon-series-photos');
   for(const [kind,path,token,file] of [['full',ticket.path,ticket.token,item.photo.full],['thumb',ticket.thumbnailPath,ticket.thumbnailToken,item.photo.thumbnail]] as ['full'|'thumb',string,string,Blob][]){if(work[kind])continue;const result=await bucket.uploadToSignedUrl(path,token,file,{contentType:'image/webp'});if(result.error&&String((result.error as any).statusCode)!=='409'&&!/already exists/i.test(result.error.message))throw result.error;work[kind]=true;}
   await request('/api/series',{operation:'photo-save',seriesId,path:ticket.path,year:Number(item.year),caption:item.caption,capturedAt:item.capturedAt||null,capturedSource:item.source});pending.current.delete(item.id);patch(item.id,{status:'saved'});saved=true;
  }catch(e){patch(item.id,{status:'error',error:(e as Error).message});}

 }}finally{setBusy(false);if(saved)onUploaded();}}
 return <details className="photo-upload"><summary>Add photos</summary><p>Choose photos from your phone or computer, including iPhone HEIC photos. We convert and resize them before uploading. Check the event year and camera date so the gallery tells the night in order.</p>
 {!choices.length?<p>Create a year in this series before adding photos.</p>:<label>Choose photos<input type="file" accept="image/*,.heic,.heif" multiple disabled={busy||preparing} onChange={e=>{void choose(Array.from(e.target.files??[]));e.target.value='';}}/></label>}
 {preparing&&<p role="status">Preparing your photos… HEIC conversion and resizing happen on your device. Large photos may take a little longer.</p>}{error&&<p className="error" role="alert">{error}</p>}
 <div className="photo-upload-queue">{items.map(item=><article key={item.id} className="photo-upload-item"><img src={item.photo.preview} alt={`Preview of ${item.name}`}/><div><strong>{item.name}</strong><p className="fine">{Math.round(item.photo.originalBytes/1024)} KB → {Math.round((item.photo.full.size+item.photo.thumbnail.size)/1024)} KB including thumbnail</p>
 <label>Event year<select value={item.year} disabled={busy||item.status==='saved'} onChange={e=>patch(item.id,{year:e.target.value})}>{choices.map(year=><option key={year} value={year}>{year}</option>)}</select></label>
 <label>Photo date &amp; time<input type="datetime-local" step="1" min="1900-01-01T00:00:00" max="2200-12-31T23:59:59" value={item.capturedAt} disabled={busy||item.status==='saved'} onChange={e=>patch(item.id,{capturedAt:e.target.value,source:e.target.value?'manual':'unknown'})}/></label>
 <p className="fine">{item.source==='metadata'?'Camera timestamp found. Check it if the camera clock was wrong.':item.capturedAt?'Date and time set by you.':'No camera date found. Add one to place this photo in the night; otherwise it appears after dated photos.'} Times use the camera’s local clock; no timezone conversion.</p>
 <label>Caption (optional)<input maxLength={500} value={item.caption} disabled={busy||item.status==='saved'} onChange={e=>patch(item.id,{caption:e.target.value})}/></label>
 <p role="status">{item.status==='saved'?'✓ Uploaded':item.status==='uploading'?'Uploading…':item.status==='error'?item.error:'Ready to upload'}</p></div></article>)}</div>
 {items.some(i=>i.status!=='saved')&&<button type="button" disabled={busy||preparing} onClick={()=>void upload()}>{busy?'Uploading photos…':'Upload photos'}</button>}
 <p className="fine">Photos are private to approved members with access to this series. Only resized WebP images and thumbnails are uploaded; location metadata is removed.</p>
 </details>;
}
