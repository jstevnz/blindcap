"use client";
import {useEffect,useRef} from 'react';
import {startVisibleRefresh,type RefreshReason} from '@/lib/visible-refresh';
import {EVENT_PREPARATION_SIGNAL} from '@/lib/active-event-return';
export function useLiveRefresh(refresh:(signal:AbortSignal,reason:RefreshReason)=>Promise<void>,{enabled=true,intervalMs=60000,scope='',immediate=true}:{enabled?:boolean;intervalMs?:number;scope?:string;immediate?:boolean}={}){
 const latest=useRef(refresh);latest.current=refresh;
 useEffect(()=>{if(!enabled)return;return startVisibleRefresh({refresh:(signal,reason)=>latest.current(signal,reason),intervalMs,immediate,signals:[EVENT_PREPARATION_SIGNAL],environment:{window,document,online:()=>navigator.onLine!==false,setTimer:(fn,ms)=>window.setTimeout(fn,ms),clearTimer:id=>window.clearTimeout(id as number)}});},[enabled,intervalMs,scope,immediate]);
}
