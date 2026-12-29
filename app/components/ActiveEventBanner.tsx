"use client";
import {catalogRefreshInterval} from '@/lib/refresh-policy';
import {startVisibleRefresh} from "@/lib/visible-refresh";
import {useEffect,useRef,useState} from 'react';
import {usePathname} from 'next/navigation';
import {browser,configured,request} from '@/lib/browser';
import type {EventSummary} from '@/lib/event-management';
import {eventReturn} from '@/lib/portal-events';
import {EVENT_PRESENCE_SIGNAL,EVENT_RESUME_SIGNAL,EVENT_PREPARATION_SIGNAL,eventIdFromPath,mergeEventPresence,presenceFromUnknown,selectActiveReturn,activeEventsForViewer,type EventPresence} from '@/lib/active-event-return';
import LoadingLink from './LoadingLink';
export function ActiveEventNotice({event,events,onSelect,onResume}:{event:EventSummary;events:EventSummary[];onSelect:(id:string)=>void;onResume?:(e:React.MouseEvent<HTMLAnchorElement>)=>void}){
 const resume=eventReturn(event),status=event.preparation?resume.status:event.phase==='setup'?'Active event · Getting ready':event.phase==='complete'?'Active event · Waiting for The Reveal':'Active event in progress';
 return <div className="active-event-banner-inner"><LoadingLink className="active-event-return" href={resume.href} onClick={onResume} aria-label={`${resume.action}: ${event.title}`}><span className="active-event-light" aria-hidden="true"/><span className="active-event-copy"><small>{status}</small><strong>{event.title}</strong></span><span className="active-event-action">{resume.action} <span aria-hidden="true">→</span></span></LoadingLink>{events.length>1&&<label className="active-event-choice"><span>Active events</span><select aria-label="Choose an active event" value={event.id} onChange={e=>onSelect(e.target.value)}>{events.map(e=><option key={e.id} value={e.id}>{e.title}{e.managing?' · Hosting':''}</option>)}</select></label>}</div>;
}
export default function ActiveEventBanner(){
 const pathname=usePathname(),[userId,setUserId]=useState<string|null>(null),[catalog,setCatalog]=useState<{userId:string|null;events:EventSummary[]}>({userId:null,events:[]}),[preferred,setPreferred]=useState('');
 const catalogRef=useRef<EventSummary[]>([]);catalogRef.current=catalog.events;
 const root=useRef<HTMLElement|null>(null),latest=useRef(new Map<string,EventPresence>()),presenceOwner=useRef<string|null>(null);
 useEffect(()=>{if(!configured)return;const client=browser();const {data:{subscription}}=client.auth.onAuthStateChange((_event,session)=>{setUserId(session?.user.id??null);if(!session)setCatalog({userId:null,events:[]});});return()=>subscription.unsubscribe();},[]);
 useEffect(()=>{
  if(presenceOwner.current!==userId){latest.current.clear();presenceOwner.current=userId;setPreferred('');}
  if(!userId)return;
  try{setPreferred(sessionStorage.getItem(`blindcap:active-event:${userId}`)??'');}catch{}
  let active=true,pending=false;const controller=new AbortController();
  async function refresh(signal?:AbortSignal){if(!active||pending||document.visibilityState!=='visible')return;pending=true;try{const data=await request('/api/events/catalog');if(!active||signal?.aborted||controller.signal.aborted)return;if(active&&!signal?.aborted&&Array.isArray(data.events)){const events=mergeEventPresence(data.events,latest.current);catalogRef.current=events;setCatalog({userId,events});}}catch(error){if(active&&!signal?.aborted&&/sign in|suspended|pending administrator|membership profile/i.test((error as Error).message)){catalogRef.current=[];setCatalog({userId,events:[]});latest.current.clear();}/* Retain the last verified event only during temporary connection failures. */}finally{pending=false;}}
  function updatePresence(event:Event){const presence=presenceFromUnknown((event as CustomEvent).detail);if(!presence)return;const previous=latest.current.get(presence.id);if(previous&&previous.revision>presence.revision)return;latest.current.set(presence.id,presence);setCatalog(old=>old.userId===userId?{...old,events:mergeEventPresence(old.events,latest.current)}:old);}
  const stop=startVisibleRefresh({refresh:async(signal)=>{await refresh(signal);},intervalMs:()=>catalogRefreshInterval(catalogRef.current),signals:[EVENT_PREPARATION_SIGNAL],environment:{window,document,online:()=>navigator.onLine!==false,setTimer:(fn,ms)=>window.setTimeout(fn,ms),clearTimer:id=>window.clearTimeout(id as number)}});window.addEventListener(EVENT_PRESENCE_SIGNAL,updatePresence);
  return()=>{active=false;stop();controller.abort();window.removeEventListener(EVENT_PRESENCE_SIGNAL,updatePresence);};
 },[userId,pathname]);
 const events=activeEventsForViewer(userId,catalog.userId,catalog.events);
 const currentId=eventIdFromPath(pathname),selected=selectActiveReturn(events,currentId,preferred);
 useEffect(()=>{if(!userId||!currentId||!events.some(e=>e.id===currentId)||preferred===currentId)return;setPreferred(currentId);try{sessionStorage.setItem(`blindcap:active-event:${userId}`,currentId);}catch{}},[userId,currentId,preferred,events]);
 useEffect(()=>{
  if(!selected||!root.current){document.documentElement.style.removeProperty('--active-event-banner-height');return;}
  const element=root.current,update=()=>document.documentElement.style.setProperty('--active-event-banner-height',`${Math.ceil(element.getBoundingClientRect().height)}px`);update();const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(update):null;observer?.observe(element);window.addEventListener('resize',update);
  return()=>{observer?.disconnect();window.removeEventListener('resize',update);document.documentElement.style.removeProperty('--active-event-banner-height');};
 },[selected?.id,selected?.phase,events.length]);
 if(!selected)return null;
 function choose(id:string){const event=events.find(e=>e.id===id);if(!event)return;setPreferred(id);try{sessionStorage.setItem(`blindcap:active-event:${userId}`,id);}catch{}window.location.assign(eventReturn(event).href);}
 return <aside ref={root} className="active-event-banner" aria-label="Active event return"><ActiveEventNotice event={selected} events={events} onSelect={choose} onResume={event=>{if(!selected.hostInvitationPending&&!selected.preparation&&pathname===`/event/${selected.id}`){event.preventDefault();const handled=!window.dispatchEvent(new CustomEvent(EVENT_RESUME_SIGNAL,{cancelable:true,detail:{id:selected.id}}));if(!handled)window.location.assign(eventReturn(selected).href);}}}/></aside>;
}
