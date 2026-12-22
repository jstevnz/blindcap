"use client";
import {useEffect,useState} from 'react';
import {eventElapsedSeconds,type EventTiming} from '@/lib/event-timing';
import {duration} from '@/lib/round-timing';
export default function EventTimer({timing}:{timing:EventTiming|null|undefined}){
 const [now,setNow]=useState(timing?.observedAt??0);
 useEffect(()=>{
  if(!timing)return;
  const anchor=performance.now(),observedAt=timing.observedAt;
  const update=()=>setNow(observedAt+Math.max(0,performance.now()-anchor));
  update();if(timing.endedAt!==null)return;
  const timer=setInterval(update,1000);
  const wake=()=>{if(document.visibilityState==='visible')update();};
  document.addEventListener('visibilitychange',wake);window.addEventListener('pageshow',wake);
  return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',wake);window.removeEventListener('pageshow',wake);};
 },[timing?.startedAt,timing?.endedAt,timing?.observedAt]);
 if(!timing)return null;
 const stopped=timing.endedAt!==null;
 return <div className={`event-total-timer${stopped?' is-complete':''}`} aria-label="Overall event timing"><span className="event-timer-state"><span aria-hidden="true">{stopped?'✓':'●'}</span> {stopped?'Total event time':'Event elapsed'}</span><output role="timer" aria-live="off">{duration(eventElapsedSeconds(timing,now))}</output><small>Start → Reveal{!stopped?' · Live':''}</small></div>;
}
