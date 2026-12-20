"use client";
import {useEffect,useState} from 'react';
import {duration,type RoundTiming} from '@/lib/round-timing';
export default function RoundTimer({timing,running}:{timing:RoundTiming|null|undefined;running:boolean}){
 const [now,setNow]=useState(Date.now());
 useEffect(()=>{setNow(Date.now());if(!running||timing?.completedAt||!timing)return;const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[running,timing?.openedAt,timing?.completedAt]);
 if(!timing)return null;
 const elapsed=timing.completedAt?(timing.completedAt-timing.openedAt)/1000:running?(now-timing.openedAt)/1000:null;
 return <div className="round-timer" aria-label="Round timing"><span><small>{timing.completedAt?'All submitted in':'Round elapsed'}</small><strong>{duration(elapsed)}</strong></span><span><small>Average to first submit</small><strong>{duration(timing.averageSeconds)}</strong></span><small>{timing.timedCount}/{timing.expected} first submissions timed. Edits don’t restart the timer.</small></div>;
}
