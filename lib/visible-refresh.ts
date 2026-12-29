export type RefreshReason='initial'|'interval'|'resume'|'change';
export type RefreshEnvironment={window:Pick<EventTarget,'addEventListener'|'removeEventListener'>;document:Pick<EventTarget,'addEventListener'|'removeEventListener'>&{visibilityState:string};online:()=>boolean;setTimer:(callback:()=>void,ms:number)=>unknown;clearTimer:(id:unknown)=>void};
export function startVisibleRefresh({refresh,environment:env,intervalMs=5000,immediate=true,signals=[]}:{refresh:(signal:AbortSignal,reason:RefreshReason)=>Promise<void>;environment:RefreshEnvironment;intervalMs?:number|(()=>number);immediate?:boolean;signals?:string[]}){
 let stopped=false,pending=false,queued=false,timer:unknown,requestTimer:unknown,controller:AbortController|undefined;
 const available=()=>!stopped&&env.document.visibilityState==='visible'&&env.online();
 const clear=()=>{if(timer!==undefined){env.clearTimer(timer);timer=undefined;}};
 const schedule=()=>{clear();const delay=typeof intervalMs==='function'?intervalMs():intervalMs;if(available()&&delay>0&&Number.isFinite(delay))timer=env.setTimer(()=>{timer=undefined;void run('interval');},delay);};
 async function run(reason:RefreshReason){clear();if(!available())return;if(pending){queued=true;return;}pending=true;const current=new AbortController();controller=current;requestTimer=env.setTimer(()=>current.abort(),20000);try{await refresh(current.signal,reason);}catch{/* Retry after transient failures; retain the last verified view. */}finally{if(requestTimer!==undefined){env.clearTimer(requestTimer);requestTimer=undefined;}pending=false;if(available()){if(queued){queued=false;void run('resume');}else schedule();}}}
 const resume=()=>{if(available())void run('resume');else{clear();controller?.abort();}};
 const changed=()=>{void run('change');};
 for(const name of ['focus','pageshow','online','offline'])env.window.addEventListener(name,resume);
 env.document.addEventListener('visibilitychange',resume);for(const name of signals)env.window.addEventListener(name,changed);
 if(immediate)void run('initial');else schedule();
 return()=>{stopped=true;queued=false;clear();if(requestTimer!==undefined)env.clearTimer(requestTimer);controller?.abort();for(const name of ['focus','pageshow','online','offline'])env.window.removeEventListener(name,resume);env.document.removeEventListener('visibilitychange',resume);for(const name of signals)env.window.removeEventListener(name,changed);};
}
