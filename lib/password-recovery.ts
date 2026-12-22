// A receipt only avoids reusing a successfully consumed link in this tab. It grants no access.
type User={id:string;email?:string};
type Auth={getUser:()=>Promise<{data:{user:User|null};error:unknown}>;verifyOtp:(input:{token_hash:string;type:'recovery'})=>Promise<{data:{user:User|null};error:unknown}>};
type Store=Pick<Storage,'getItem'|'setItem'>;
export async function verifyRecoveryLink(auth:Auth,token:string,store?:Store,now=Date.now()):Promise<{user:User;reused:boolean}>{
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),b=>b.toString(16).padStart(2,'0')).join('');
 const key=`blindcap:recovery:${digest}`;
 try{const receipt=JSON.parse(store?.getItem(key)??'null');if(receipt&&now>=receipt.at&&now-receipt.at<3600000){const current=await auth.getUser();if(!current.error&&current.data.user&&current.data.user.id===receipt.userId)return {user:current.data.user,reused:true};}}catch{}
 const result=await auth.verifyOtp({token_hash:token,type:'recovery'});
 if(result.error||!result.data.user)throw new Error('This reset link was already used, replaced by a newer email, or has expired. Request a new link below.');
 const user=result.data.user;
 try{store?.setItem(key,JSON.stringify({userId:user.id,at:now}));}catch{}
 return {user,reused:false};
}
export async function saveRecoveredPassword(auth:Pick<Auth,'getUser'>&{updateUser:(input:{password:string})=>Promise<{error:unknown}>},userId:string,password:string,confirmation:string){
 if(password.length<8)throw new Error('Use at least 8 characters.');
 if(password!==confirmation)throw new Error('The passwords do not match.');
 const current=await auth.getUser();
 if(current.error||current.data.user?.id!==userId)throw new Error('The signed-in account changed in another tab. Reopen your reset email before saving.');
 const result=await auth.updateUser({password});if(result.error)throw result.error;
}
