type RemovedPour={id:string;name:string;cup?:number};
export default function WithdrawnPours({removed,preview=false}:{removed:RemovedPour[];preview?:boolean}){
 const pours=removed.filter((row):row is RemovedPour&{cup:number}=>row.cup!==undefined).sort((a,b)=>a.cup-b.cup||a.name.localeCompare(b.name));
 if(!pours.length)return null;
 return <aside className="notice withdrawn-pours" aria-label={preview?'Cups to set aside after confirmation':'Withdrawn bourbon pours'}><h3>{preview?'After confirming, set aside these pours':'Set aside these original bourbon pours'}</h3><ul>{pours.map((row,i)=><li key={`${row.id}:${i}`}><strong>Cup {row.cup}</strong><span>{row.name}</span></li>)}</ul><p>Remove these original bourbon pours from <strong>every prepared tasting set</strong>. Keep all remaining Cup #s unchanged.</p><p className="fine">If a Cup # is reused for a replacement, empty its original pour and refill it using the current pour sheet. Ice Breaker cups are unchanged.</p></aside>;
}
