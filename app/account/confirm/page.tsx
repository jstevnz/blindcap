"use client";
import {useEffect,useState,useRef} from 'react';
import VerificationEmailForm from '@/app/components/VerificationEmailForm';
import {browser,request} from '@/lib/browser';
import {verifyRecoveryLink} from '@/lib/password-recovery';
export default function Confirm(){
 const [error,setError]=useState(''),[recovery,setRecovery]=useState(false),[busy,setBusy]=useState(false),[email,setEmail]=useState(''),[notice,setNotice]=useState(''),[currentEmail,setCurrentEmail]=useState('');
 const token=useRef(''),started=useRef(false),working=useRef(false);
 useEffect(()=>{
  if(started.current)return;started.current=true;
  const hash=new URLSearchParams(location.hash.slice(1)),type=hash.get('type')==='recovery'?'recovery':'email';token.current=hash.get('token_hash')??'';setRecovery(type==='recovery');
  history.replaceState(null,'','/account/confirm');
  if(!token.current){setError('Open the full verification link from your email.');return;}
  if(type==='recovery'){void browser().auth.getUser().then(({data})=>setCurrentEmail(data.user?.email??'')).catch(()=>{});return;}
  void browser().auth.verifyOtp({token_hash:token.current,type:'email'}).then(({error})=>{if(error)setError('That email link was used or expired.');else location.replace('/');}).catch(()=>setError('Unable to verify this link. Please try again.'));
 },[]);
 async function continueReset(){if(working.current)return;working.current=true;setBusy(true);setError('');try{let store:Storage|undefined;try{store=sessionStorage;}catch{}await verifyRecoveryLink(browser().auth,token.current,store);location.replace('/account/reset');}catch(err){setError((err as Error).message);working.current=false;setBusy(false);}}
 async function resend(e:React.FormEvent){e.preventDefault();if(busy)return;setBusy(true);setNotice('');try{await request('/api/community',{operation:'recover',email});setNotice('If this email has a BlindCap account, a new reset link is on its way. Use the newest email only.');}catch(err){setError((err as Error).message);}finally{setBusy(false);}}
 return <main className="narrow"><p className="eyebrow">YOUR BLINDCAP ACCOUNT</p><h1>{recovery?'Reset your password.':'Verifying your email.'}</h1>
 {recovery?<section className="panel">{!error?<><p>Continue to choose a new password for the account that received this email. Your password stays unchanged until you save a new one.</p>{currentEmail&&<p className="fine">This browser is currently signed in as {currentEmail}. Continuing will use the account addressed by the reset email.</p>}<button disabled={busy} onClick={continueReset}>{busy?'Opening reset…':'Continue to reset password'}</button></>:<><p className="error" role="alert">{error}</p><form onSubmit={resend}><label>Account email<input type="email" required autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/></label><button disabled={busy}>Send a new reset link</button></form>{currentEmail&&<p>Already completed verification? You are signed in as {currentEmail}. <a href="/account/reset">Review this account and change its password →</a></p>}</>}{notice&&<p role="status">{notice}</p>}<p><a href="/">Back to BlindCap</a></p></section>:error?<section className="panel"><p className="error" role="alert">{error}</p><p>Enter your signup email to receive a new verification link.</p><VerificationEmailForm/><p><a href="/#sign-in">Return to sign in</a></p></section>:<p>Please wait while BlindCap confirms your account…</p>}
 </main>;
}
