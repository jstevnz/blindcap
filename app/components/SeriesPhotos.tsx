"use client";
import SeriesPhotoUpload from "./SeriesPhotoUpload";
import {useEffect,useRef,useState} from 'react';
import {request} from '@/lib/browser';
type Photo={id:string;year:number|null;caption:string;capturedAt?:string|null;thumbnailUrl?:string;canDelete?:boolean;url:string};
export default function SeriesPhotos({seriesId,title,years,canUpload=false}:{seriesId:string;title:string;years:number[];canUpload?:boolean}){
 const [opened,setOpened]=useState(false);
 const [album,setAlbum]=useState('all'),[photos,setPhotos]=useState<Photo[]>([]),[next,setNext]=useState<number|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[selected,setSelected]=useState<number|null>(null),[refreshKey,setRefreshKey]=useState(0);
 const dialog=useRef<HTMLDialogElement>(null),generation=useRef(0),swipe=useRef<number|null>(null);
 const requested=useRef(false);
 useEffect(()=>{const openFromLink=()=>{if(location.hash==='#series-photos')setOpened(true);};openFromLink();const openFromClick=(event:MouseEvent)=>{const link=event.target instanceof Element?event.target.closest('a'):null;if(link?.hash==='#series-photos'&&link.pathname===location.pathname)setOpened(true);};window.addEventListener('hashchange',openFromLink);window.addEventListener('click',openFromClick);return()=>{window.removeEventListener('hashchange',openFromLink);window.removeEventListener('click',openFromClick);};},[seriesId]);
 useEffect(()=>{if(requested.current)return;requested.current=true;const year=new URLSearchParams(location.search).get('photos');if(year&&years.includes(Number(year)))setAlbum(year);if(location.hash==='#series-photos')document.getElementById('series-photos')?.scrollIntoView({block:'start'});},[years]);
 async function load(offset:number,token:number){setBusy(true);setError('');try{const result=await request('/api/series',{operation:'photos',seriesId,year:album,offset});if(generation.current!==token)return;setPhotos(old=>offset?[...old,...result.photos]:result.photos);setNext(result.nextOffset);}catch(err){if(generation.current===token)setError((err as Error).message);}finally{if(generation.current===token)setBusy(false);}}
 useEffect(()=>{if(!opened)return;const token=++generation.current;setPhotos([]);setNext(null);setSelected(null);void load(0,token);return()=>{generation.current++;};},[seriesId,album,refreshKey,opened]);
 useEffect(()=>{if(selected!==null&&!dialog.current?.open)dialog.current?.showModal();else if(selected===null&&dialog.current?.open)dialog.current.close();},[selected]);
 function close(){dialog.current?.close();setSelected(null);}
 function move(delta:number){setSelected(index=>index===null?null:Math.max(0,Math.min(photos.length-1,index+delta)));}
 const photo=selected===null?null:photos[selected];
 return <section className="series-photos series-card" id="series-photos" aria-label={`${title} photos`}>
 <div className="series-section-heading"><div><p className="eyebrow">THE NIGHTS, IN PICTURES</p><h2>Photos</h2><p>Newest event years first; within each year, photos run from early evening to the end of the night. Photos without a date appear last.</p></div>{opened&&<label>Photo album<select value={album} onChange={e=>setAlbum(e.target.value)}><option value="all">All photos</option>{[...new Set(years)].sort((a,b)=>b-a).map(year=><option key={year} value={year}>{year}</option>)}</select></label>}</div>
 <button type="button" className="secondary" aria-expanded={opened} onClick={()=>setOpened(value=>!value)}>{opened?'Hide photos':'View photos'}</button>
 {opened&&<>
 {canUpload&&<SeriesPhotoUpload seriesId={seriesId} years={years} onUploaded={()=>setRefreshKey(n=>n+1)}/>}
 {error&&<p className="error" role="alert">{error} <button type="button" className="secondary" disabled={busy} onClick={()=>load(photos.length,generation.current)}>Try again</button></p>}
 {!busy&&!error&&!photos.length&&<div className="series-photos-empty"><h3>{album==='all'?'The photo collection starts here.':`${album} photos are coming.`}</h3><p>Once photos are added, members of this series can browse them here.</p></div>}
 <div className="series-photo-grid">{photos.map((p,index)=><button type="button" key={p.id} className="series-photo-tile" onClick={()=>setSelected(index)} aria-label={`Open ${p.caption||`${title}${p.year?` ${p.year}`:''} photo ${index+1}`}`}><img src={p.thumbnailUrl??p.url} alt={p.caption||`${title}${p.year?` · ${p.year}`:''}`} loading="lazy" decoding="async"/>{(p.caption||p.year)&&<span>{p.year&&<strong>{p.year} · </strong>}{p.caption}</span>}</button>)}</div>
 {busy&&<p role="status">Loading photos…</p>}{next!==null&&!error&&<button type="button" className="secondary" disabled={busy} onClick={()=>load(next,generation.current)}>More photos</button>}
 <dialog className="series-photo-viewer" ref={dialog} aria-label="Photo viewer" onCancel={()=>setSelected(null)} onClose={()=>setSelected(null)} onKeyDown={e=>{if(e.key==='ArrowRight'){e.preventDefault();move(1);}if(e.key==='ArrowLeft'){e.preventDefault();move(-1);}}}>
 {photo&&<><div className="series-photo-toolbar"><span>{selected!+1} / {photos.length}{photo.year?` · ${photo.year}`:''}</span><button type="button" className="secondary" onClick={close}>Close</button></div><img src={photo.url} alt={photo.caption||`${title}${photo.year?` · ${photo.year}`:''}`} onTouchStart={e=>{swipe.current=e.touches[0]?.clientX??null;}} onTouchEnd={e=>{const end=e.changedTouches[0]?.clientX;if(swipe.current!==null&&end!==undefined&&Math.abs(end-swipe.current)>50)move(end<swipe.current?1:-1);swipe.current=null;}}/><p>{photo.caption}</p>{photo.capturedAt&&<p className="fine">Camera time · {photo.capturedAt.replace("T"," ")}</p>}{photo.canDelete&&<button type="button" className="secondary" onClick={async()=>{if(!window.confirm("Remove this photo from the series?"))return;try{await request("/api/series",{operation:"photo-delete",seriesId,photoId:photo.id});close();setRefreshKey(n=>n+1);}catch(e){setError((e as Error).message);}}}>Remove photo</button>}<div className="series-photo-toolbar"><button type="button" className="secondary" disabled={selected===0} onClick={()=>move(-1)}>← Previous</button><button type="button" className="secondary" disabled={selected===photos.length-1} onClick={()=>move(1)}>Next →</button></div></>}
 </dialog></>}
 </section>;
}
